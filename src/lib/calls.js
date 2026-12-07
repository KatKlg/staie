// WebRTC 1:1 calls with Firestore signaling. STUN-only for now; a TURN relay
// can be dropped into TURN_SERVERS later (STUN alone covers most networks).
//
//   calls/{callId}                        { callerUid, callerName, calleeUid, calleeName,
//                                           type: 'voice'|'video',
//                                           state: 'ringing'|'active'|'ended'|'declined'|'missed',
//                                           offer: {sdp,type}, answer: {sdp,type}|null,
//                                           createdAt, endedAt }
//   calls/{callId}/callerCandidates/{id}  { candidate, sdpMid, sdpMLineIndex }
//   calls/{callId}/calleeCandidates/{id}  { candidate, sdpMid, sdpMLineIndex }

import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from './firebase'
import { uploadChatMedia } from './mediaUpload'
import { activeContactOf, profileDisplayName } from './usernames'
import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useCallStore } from '../stores/useCallStore'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
]

// Relay stub — add { urls, username, credential } entries here when a TURN
// provider is provisioned.
export const TURN_SERVERS = []

const RING_TIMEOUT_MS = 45_000

// ---- Small WebAudio ring tones (no assets) ----

let toneCtx = null
let toneTimer = null
let toneNodes = []

function getToneCtx() {
  if (!toneCtx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    toneCtx = new AC()
  }
  if (toneCtx.state === 'suspended') toneCtx.resume()
  return toneCtx
}

function playToneBurst(freqs, dur = 0.9, gain = 0.08) {
  const ctx = getToneCtx()
  if (!ctx) return
  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    const t0 = ctx.currentTime + i * 0.02
    osc.type = 'sine'
    osc.frequency.value = freq
    g.gain.setValueAtTime(0, t0)
    g.gain.linearRampToValueAtTime(gain, t0 + 0.03)
    g.gain.setValueAtTime(gain, t0 + dur - 0.15)
    g.gain.linearRampToValueAtTime(0, t0 + dur)
    osc.connect(g).connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + dur + 0.05)
    toneNodes.push(osc)
  })
}

// Outgoing ringback: soft low two-tone every 2s.
function startRingback() {
  stopTones()
  playToneBurst([440, 480], 1.0, 0.06)
  toneTimer = setInterval(() => playToneBurst([440, 480], 1.0, 0.06), 2000)
}

// Incoming ringer: brighter rising pair every 1.6s.
function startRinger() {
  stopTones()
  playToneBurst([659.25, 880], 0.7, 0.09)
  toneTimer = setInterval(() => playToneBurst([659.25, 880], 0.7, 0.09), 1600)
}

function stopTones() {
  if (toneTimer) {
    clearInterval(toneTimer)
    toneTimer = null
  }
  for (const osc of toneNodes) {
    try { osc.stop() } catch { /* already stopped */ }
  }
  toneNodes = []
}

// ---- Engine state (module-local; UI reads the zustand store) ----

let pc = null
let callUnsub = null
let candidateUnsub = null
let ringTimer = null
let iceDisconnectTimer = null
let qualityTimer = null
let dc = null // RTCDataChannel 'staie': reactions, game state — no server hop
let dataHandler = null

// Reactions and in-call activities live on the data channel. Feature modules
// (callActivities.js) register a handler; messages are small JSON envelopes.
export function sendCallData(msg) {
  if (dc?.readyState !== 'open') return false
  try {
    dc.send(JSON.stringify(msg))
    return true
  } catch {
    return false
  }
}

export function setCallDataHandler(fn) {
  dataHandler = fn
}

function wireDataChannel(channel) {
  dc = channel
  channel.onmessage = (event) => {
    let msg
    try { msg = JSON.parse(event.data) } catch { return }
    dataHandler?.(msg)
  }
}
let activeCallId = null
let finishing = false
// Candidates that arrive before the remote description is set must be queued;
// addIceCandidate rejects (silently, via .catch) without one, losing them.
let pendingRemoteCandidates = []

function callDocRef(callId) {
  return doc(db, 'calls', callId)
}

function stopLocalMedia() {
  const stream = useCallStore.getState().localStream
  if (stream) stream.getTracks().forEach((t) => t.stop())
}

function teardownPeer() {
  if (candidateUnsub) { candidateUnsub(); candidateUnsub = null }
  if (callUnsub) { callUnsub(); callUnsub = null }
  if (ringTimer) { clearTimeout(ringTimer); ringTimer = null }
  if (iceDisconnectTimer) { clearTimeout(iceDisconnectTimer); iceDisconnectTimer = null }
  stopQualityStats()
  stopTones()
  if (pc) {
    pc.onicecandidate = null
    pc.ontrack = null
    pc.oniceconnectionstatechange = null
    try { pc.close() } catch { /* already closed */ }
    pc = null
  }
  stopLocalMedia()
  stopEnhancePipeline()
  if (screenShareTrack) { try { screenShareTrack.stop() } catch { /* already stopped */ } screenShareTrack = null }
  activeCallId = null
  pendingRemoteCandidates = []
  dc = null
}

function flushPendingCandidates() {
  if (!pc?.remoteDescription || pendingRemoteCandidates.length === 0) return
  const queued = pendingRemoteCandidates
  pendingRemoteCandidates = []
  for (const cand of queued) {
    pc.addIceCandidate(cand).catch(() => {})
  }
}

// Data saver on mobile networks: cap the outgoing video so calls stay cheap.
async function applyDataSaverIfNeeded(stream) {
  try {
    const { shouldSaveData } = await import('./mediaPrefs')
    if (!(await shouldSaveData())) return
    for (const track of stream.getVideoTracks()) {
      await track.applyConstraints({ width: 480, height: 640, frameRate: 15 }).catch(() => {})
    }
  } catch { /* constraints are best-effort */ }
}

// Every exit path lands here: detach everything, then show the brief
// "call ended" state. The overlay resets to idle after displaying it.
function finish(reason, error = null) {
  if (finishing) return
  finishing = true
  teardownPeer()
  const phase = useCallStore.getState().phase
  useCallStore.getState().setCall({
    phase: phase === 'idle' ? 'idle' : 'ended',
    endReason: reason,
    error,
    localStream: null,
    remoteStream: null,
    muted: false,
    cameraOff: false,
    facingMode: 'user',
    connectionQuality: null,
    callRole: null,
    reactions: [],
    game: null,
    cameraFilter: null,
    screenSharing: false,
    minimized: false,
    pipMode: false,
  })
  finishing = false
}

async function markCallState(callId, state) {
  try {
    await updateDoc(callDocRef(callId), { state, endedAt: serverTimestamp() })
  } catch (err) {
    console.error('[calls] state update failed', err)
  }
}

function mediaErrorMessage(err, type) {
  const device = type === 'video' ? 'Camera or microphone' : 'Microphone'
  if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
    return `${device} access is blocked. Allow it in your browser or system settings, then retry.`
  }
  if (err?.name === 'NotFoundError') return `No ${type === 'video' ? 'camera or microphone' : 'microphone'} found on this device.`
  return err?.message || 'Could not start the call.'
}

function setupPeer(callId, role) {
  pc = new RTCPeerConnection({ iceServers: [...ICE_SERVERS, ...TURN_SERVERS] })

  // The caller opens the data channel; the callee receives it. Either way it
  // ends up wired into the same handler.
  if (role === 'caller') {
    wireDataChannel(pc.createDataChannel('staie'))
  } else {
    pc.ondatachannel = (event) => wireDataChannel(event.channel)
  }

  const remoteStream = new MediaStream()
  useCallStore.getState().setCall({ remoteStream })

  pc.ontrack = (event) => {
    event.streams[0]?.getTracks().forEach((track) => remoteStream.addTrack(track))
    useCallStore.getState().setCall({ remoteStream })
  }

  pc.onicecandidate = (event) => {
    if (!event.candidate) return
    const sub = role === 'caller' ? 'callerCandidates' : 'calleeCandidates'
    addDoc(collection(db, 'calls', callId, sub), event.candidate.toJSON()).catch(() => {})
  }

  pc.oniceconnectionstatechange = () => {
    // 'disconnected' is often a transient network flap — give it a grace
    // window to recover; 'failed' is terminal.
    if (pc?.iceConnectionState === 'failed') {
      if (activeCallId) markCallState(activeCallId, 'ended')
      finish('ended')
      return
    }
    if (pc?.iceConnectionState === 'disconnected') {
      if (iceDisconnectTimer) clearTimeout(iceDisconnectTimer)
      iceDisconnectTimer = setTimeout(() => {
        if (pc?.iceConnectionState === 'disconnected' || pc?.iceConnectionState === 'failed') {
          if (activeCallId) markCallState(activeCallId, 'ended')
          finish('ended')
        }
      }, 5000)
      return
    }
    if (iceDisconnectTimer) {
      clearTimeout(iceDisconnectTimer)
      iceDisconnectTimer = null
    }
  }

  // Watch the other side's candidates.
  const otherSub = role === 'caller' ? 'calleeCandidates' : 'callerCandidates'
  pendingRemoteCandidates = []
  candidateUnsub = onSnapshot(
    collection(db, 'calls', callId, otherSub),
    (snap) => {
      for (const change of snap.docChanges()) {
        if (change.type !== 'added') continue
        const cand = new RTCIceCandidate(change.doc.data())
        if (pc?.remoteDescription) {
          pc.addIceCandidate(cand).catch(() => {})
        } else {
          pendingRemoteCandidates.push(cand)
        }
      }
    },
    (err) => console.error('[calls] candidate listener error', err)
  )
}

// Watch the call doc for state/answer transitions. `onActive` fires once.
function watchCall(callId, role, { onAnswer } = {}) {
  let wasActive = false
  callUnsub = onSnapshot(
    callDocRef(callId),
    async (snap) => {
      if (!snap.exists()) return finish('ended')
      const data = snap.data()

      if (role === 'caller' && data.answer && pc && !pc.currentRemoteDescription) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(data.answer))
          flushPendingCandidates()
        } catch (err) {
          console.error('[calls] setRemoteDescription failed', err)
        }
      }

      if (data.state === 'active' && !wasActive) {
        wasActive = true
        stopTones()
        if (ringTimer) { clearTimeout(ringTimer); ringTimer = null }
        useCallStore.getState().setCall({ phase: 'active', startedAt: Date.now() })
        startQualityStats()
        onAnswer?.()
        return
      }

      if (data.state === 'ended') return finish('ended')
      if (data.state === 'declined') return finish('declined')
      if (data.state === 'missed') return finish('missed')
    },
    (err) => console.error('[calls] call listener error', err)
  )
}

// ---- Public API ----

// Demo accounts (kat/alex) stay unlinked on purpose, so no real call can be
// placed. Show the outgoing-call UI as a visual preview instead: no Firestore
// call doc, no peer connection — just the ringing screen until cancelled.
function previewPartnerName(demoMode, profile) {
  if (demoMode) {
    const s = useBridgeStore.getState()
    const other = s.participants?.find((p) => p.id !== s.currentUserId)
    if (other?.name) return other.name
  }
  const contact = activeContactOf(profile)
  return contactName(contact?.uid, contact?.name || 'Partner')
}

function contactName(uid, recordedName) {
  return useAuthStore.getState().contactIdentities[uid]?.name || recordedName
}

async function startPreviewCall(type, demoMode, profile) {
  const store = useCallStore.getState()
  store.setCall({
    phase: 'outgoing',
    callType: type,
    callId: null,
    remoteUid: null,
    remoteName: previewPartnerName(demoMode, profile),
    error: null,
    endReason: null,
  })
  startRingback()
  // Real local camera makes the video preview's PiP honest; the preview
  // still works (avatar only) if permission is denied.
  if (type === 'video') {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true })
      if (useCallStore.getState().phase === 'outgoing' && !useCallStore.getState().callId) {
        useCallStore.getState().setCall({ localStream: stream })
      } else {
        stream.getTracks().forEach((t) => t.stop())
      }
    } catch { /* preview without camera */ }
  }
}

export async function startCall(type) {
  const { user, profile, demoMode } = useAuthStore.getState()
  const store = useCallStore.getState()
  if (store.phase !== 'idle') return
  const contact = activeContactOf(profile)
  if (demoMode || !user?.uid || !contact) {
    return startPreviewCall(type, demoMode, profile)
  }
  const remoteName = contactName(contact.uid, contact.name || 'Partner')

  store.setCall({
    phase: 'outgoing',
    callType: type,
    callId: null,
    callRole: 'caller',
    remoteUid: contact.uid,
    remoteName,
    error: null,
    endReason: null,
  })

  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === 'video',
    })
  } catch (err) {
    return finish('error', mediaErrorMessage(err, type))
  }
  await applyDataSaverIfNeeded(stream)
  useCallStore.getState().setCall({ localStream: stream })

  try {
    const callRef = await addDoc(collection(db, 'calls'), {
      callerUid: user.uid,
      callerName: profileDisplayName(useAuthStore.getState().profile, 'Me'),
      calleeUid: contact.uid,
      calleeName: contactName(contact.uid, remoteName),
      type,
      state: 'ringing',
      offer: null,
      answer: null,
      createdAt: serverTimestamp(),
      endedAt: null,
    })
    activeCallId = callRef.id
    useCallStore.getState().setCall({ callId: callRef.id })

    setupPeer(callRef.id, 'caller')
    stream.getTracks().forEach((track) => pc.addTrack(track, stream))

    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    await updateDoc(callRef, { offer: { sdp: offer.sdp, type: offer.type } })

    watchCall(callRef.id, 'caller')
    startRingback()

    // 45s without an answer → missed, auto-cleanup on both sides.
    ringTimer = setTimeout(() => {
      if (useCallStore.getState().phase === 'outgoing') {
        markCallState(callRef.id, 'missed')
        finish('missed')
      }
    }, RING_TIMEOUT_MS)
  } catch (err) {
    console.error('[calls] startCall failed', err)
    finish('error', err?.message || 'Could not start the call.')
  }
}

export async function acceptCall() {
  const store = useCallStore.getState()
  const callId = store.callId
  if (store.phase !== 'incoming' || !callId) return

  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: store.callType === 'video',
    })
  } catch (err) {
    markCallState(callId, 'ended')
    return finish('error', mediaErrorMessage(err, store.callType))
  }
  await applyDataSaverIfNeeded(stream)
  useCallStore.getState().setCall({ localStream: stream })
  activeCallId = callId

  try {
    // Release the incoming-phase watcher before the callee watch takes over.
    if (callUnsub) { callUnsub(); callUnsub = null }
    setupPeer(callId, 'callee')
    stream.getTracks().forEach((track) => pc.addTrack(track, stream))

    const snap = await getDoc(callDocRef(callId))
    const data = snap.data()
    if (!data?.offer) throw new Error('Call offer is missing.')

    await pc.setRemoteDescription(new RTCSessionDescription(data.offer))
    flushPendingCandidates()
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    await updateDoc(callDocRef(callId), {
      answer: { sdp: answer.sdp, type: answer.type },
      state: 'active',
    })

    stopTones()
    watchCall(callId, 'callee')
    useCallStore.getState().setCall({ phase: 'active', startedAt: Date.now(), callRole: 'callee' })
  } catch (err) {
    console.error('[calls] acceptCall failed', err)
    markCallState(callId, 'ended')
    finish('error', err?.message || 'Could not answer the call.')
  }
}

export async function declineCall() {
  const { callId, phase } = useCallStore.getState()
  if (phase !== 'incoming' || !callId) return
  await markCallState(callId, 'declined')
  finish('declined')
}

export async function endCall() {
  const { callId, phase } = useCallStore.getState()
  if (callId && (phase === 'outgoing' || phase === 'active')) {
    await markCallState(callId, 'ended')
  }
  finish(phase === 'outgoing' ? 'cancelled' : 'ended')
}

export function toggleMute() {
  const store = useCallStore.getState()
  const next = !store.muted
  store.localStream?.getAudioTracks().forEach((t) => { t.enabled = !next })
  store.setCall({ muted: next })
}

export function toggleCamera() {
  const store = useCallStore.getState()
  const next = !store.cameraOff
  store.localStream?.getVideoTracks().forEach((t) => { t.enabled = !next })
  store.setCall({ cameraOff: next })
}

export function toggleSpeaker() {
  const store = useCallStore.getState()
  store.setCall({ speakerOn: !store.speakerOn })
}

// ---- Camera/mic devices, partner volume, connection quality ----

// Mobile cameras don't enumerate with labels worth showing — front/back is
// the model there. Desktop (web/Electron) gets a real device picker.
export async function flipCamera() {
  const store = useCallStore.getState()
  if (store.callType !== 'video' || !store.localStream) return
  const next = store.facingMode === 'user' ? 'environment' : 'user'

  // Some Android WebViews reject a bare facingMode constraint even though
  // the device has both cameras — try progressively looser ways of asking.
  let stream = null
  const attempts = [
    { video: { facingMode: { exact: next } } },
    { video: { facingMode: next } },
    { video: { facingMode: { ideal: next } } },
  ]
  for (const constraints of attempts) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints)
      break
    } catch (err) {
      console.warn('[calls] flip attempt failed', constraints, err?.name)
    }
  }
  // Last resort: enumerate and pick the other physical camera by id.
  if (!stream) {
    try {
      const devices = (await navigator.mediaDevices.enumerateDevices())
        .filter((d) => d.kind === 'videoinput')
      const currentTrack = store.localStream.getVideoTracks()[0]
      const currentId = currentTrack?.getSettings?.().deviceId
      const other = devices.find((d) => d.deviceId && d.deviceId !== currentId)
      if (other) {
        stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: other.deviceId } } })
      }
    } catch (err) {
      console.warn('[calls] flip fallback failed', err?.name)
    }
  }
  if (!stream) return

  await swapCameraSource(stream.getVideoTracks()[0])
  useCallStore.getState().setCall({ facingMode: next })
}

// A new camera track arrives from flip or the desktop picker. With the
// enhance pipeline running, the outgoing "video track" is the canvas — so
// the raw source swaps inside the pipeline instead of into localStream.
async function swapCameraSource(newRawTrack) {
  if (!newRawTrack) return
  if (enhancer) {
    const old = enhancer.sourceStream.getVideoTracks()[0]
    if (old) { enhancer.sourceStream.removeTrack(old); old.stop() }
    enhancer.sourceStream.addTrack(newRawTrack)
    newRawTrack.enabled = true // the pipeline draws regardless of cameraOff
    return
  }
  await replaceLocalTrack('video', newRawTrack)
}

// Labels are only populated after a permission grant — during a call they
// always are.
export async function listMediaDevices() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const named = (kind) =>
      devices
        .filter((d) => d.kind === kind)
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || (kind === 'audioinput' ? `Microphone ${i + 1}` : `Camera ${i + 1}`),
        }))
    return { mics: named('audioinput'), cameras: named('videoinput') }
  } catch {
    return { mics: [], cameras: [] }
  }
}

export async function switchCamera(deviceId) {
  const store = useCallStore.getState()
  if (store.callType !== 'video') return
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: deviceId } } })
    await swapCameraSource(stream.getVideoTracks()[0])
    useCallStore.getState().setCall({ cameraDeviceId: deviceId })
  } catch (err) {
    console.warn('[calls] camera switch failed', err)
  }
}

export async function switchMic(deviceId) {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId } } })
    await replaceLocalTrack('audio', stream.getAudioTracks()[0])
    useCallStore.getState().setCall({ micDeviceId: deviceId })
  } catch (err) {
    console.warn('[calls] mic switch failed', err)
  }
}

// Swap a track into the live peer connection (or just the preview stream
// when there is no connection yet) without renegotiating. `keepOld` spares
// the outgoing track — the camera-enhance pipeline keeps drawing from it.
async function replaceLocalTrack(kind, newTrack, { keepOld = false } = {}) {
  if (!newTrack) return
  const store = useCallStore.getState()
  const stream = store.localStream
  const oldTrack = kind === 'video' ? stream?.getVideoTracks()[0] : stream?.getAudioTracks()[0]
  if (!stream) return
  // Preserve the user's mute/camera-off state across the swap.
  if (kind === 'audio') newTrack.enabled = !store.muted
  if (kind === 'video') newTrack.enabled = !store.cameraOff
  const sender = pc?.getSenders().find((s) => s.track?.kind === kind)
  try { await sender?.replaceTrack(newTrack) } catch { /* preview call: no sender */ }
  if (oldTrack) {
    stream.removeTrack(oldTrack)
    if (!keepOld) oldTrack.stop()
  }
  stream.addTrack(newTrack)
  // Same object identity — nudge subscribers with a fresh reference.
  store.setCall({ localStream: stream })
}

export function setRemoteVolume(volume) {
  useCallStore.getState().setCall({ remoteVolume: Math.min(1, Math.max(0, volume)) })
}

export function toggleRemoteMuted() {
  const s = useCallStore.getState()
  s.setCall({ remoteMuted: !s.remoteMuted })
}

// Poll candidate-pair RTT + audio packet loss into a three-level quality
// signal. 2s cadence is plenty for a UI indicator and cheap on mobile.
function startQualityStats() {
  stopQualityStats()
  qualityTimer = setInterval(async () => {
    if (!pc) return
    let rtt = null
    let fractionLost = null
    try {
      const stats = await pc.getStats()
      stats.forEach((report) => {
        if (report.type === 'candidate-pair' && report.state === 'succeeded'
            && report.nominated && report.currentRoundTripTime != null) {
          rtt = report.currentRoundTripTime
        }
        if (report.type === 'remote-inbound-rtp' && report.kind === 'audio'
            && report.fractionLost != null) {
          fractionLost = report.fractionLost
        }
      })
    } catch {
      return
    }
    let quality = null
    if (rtt != null) {
      const loss = fractionLost ?? 0
      quality = rtt < 0.15 && loss < 0.02 ? 'good' : rtt < 0.4 && loss < 0.08 ? 'ok' : 'poor'
    }
    if (quality !== useCallStore.getState().connectionQuality) {
      useCallStore.getState().setCall({ connectionQuality: quality })
    }
  }, 2000)
}

function stopQualityStats() {
  if (qualityTimer) { clearInterval(qualityTimer); qualityTimer = null }
}

// ---- Camera filters ----
// The raw camera track draws through a canvas filter and the canvas stream
// is what the peer receives; the raw track stays alive inside the pipeline
// so disable/flip can restore or re-source it. Filters are CSS filter
// strings applied per frame, so switching presets is instant mid-call.

let enhancer = null // { sourceStream, canvasTrack, stop() }
let activeFilterCss = null

export const CAMERA_FILTERS = {
  soft: { label: 'Soft', filter: 'brightness(1.12) saturate(1.22) contrast(1.06) blur(0.8px)' },
  warm: { label: 'Warm', filter: 'brightness(1.1) saturate(1.3) sepia(0.28) contrast(1.02)' },
  cool: { label: 'Cool', filter: 'brightness(1.06) saturate(1.08) hue-rotate(-18deg) contrast(1.05)' },
  vivid: { label: 'Vivid', filter: 'saturate(1.65) contrast(1.16) brightness(1.04)' },
  mono: { label: 'Mono', filter: 'grayscale(1) contrast(1.14) brightness(1.05)' },
}

export async function setCameraFilter(key) {
  const store = useCallStore.getState()
  if (store.callType !== 'video' || !store.localStream) return
  const css = key ? CAMERA_FILTERS[key]?.filter ?? null : null
  activeFilterCss = css
  if (css && !enhancer) {
    const ok = await enableEnhance()
    if (!ok) {
      activeFilterCss = null
      useCallStore.getState().setCall({ cameraFilter: null })
      return
    }
  } else if (!css && enhancer) {
    await disableEnhance()
  }
  useCallStore.getState().setCall({ cameraFilter: css ? key : null })
}

async function enableEnhance() {
  const store = useCallStore.getState()
  const raw = store.localStream?.getVideoTracks()[0]
  if (!raw || enhancer) return false

  const sourceStream = new MediaStream([raw])
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = sourceStream
  try { await video.play() } catch { return false }

  const settings = raw.getSettings?.() || {}
  const canvas = document.createElement('canvas')
  canvas.width = settings.width || 1280
  canvas.height = settings.height || 720
  const ctx = canvas.getContext('2d')
  if (!ctx || typeof ctx.filter !== 'string') return false // no filter support

  let running = true
  const draw = () => {
    if (!running) return
    ctx.filter = activeFilterCss || 'none'
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)

  const canvasTrack = canvas.captureStream(15).getVideoTracks()[0]
  enhancer = {
    sourceStream,
    canvasTrack,
    // stopRaw=false when the raw track is being restored into localStream.
    stop(stopRaw = true) {
      running = false
      video.srcObject = null
      if (stopRaw) sourceStream.getTracks().forEach((t) => t.stop())
    },
  }
  // keepOld: the raw track belongs to the pipeline now — don't stop it.
  await replaceLocalTrack('video', canvasTrack, { keepOld: true })
  return true
}

async function disableEnhance() {
  if (!enhancer) return
  const pipeline = enhancer
  const raw = pipeline.sourceStream.getVideoTracks()[0] || null
  enhancer = null
  if (raw) {
    await replaceLocalTrack('video', raw) // restores raw, stops the canvas track
    pipeline.stop(false)
  } else {
    pipeline.stop(true)
  }
  useCallStore.getState().setCall({ cameraFilter: null })
}

function stopEnhancePipeline() {
  if (!enhancer) return
  enhancer.stop()
  enhancer = null
}

// ---- Screen share (desktop/web — Android WebView can't capture the screen) ----

let screenShareTrack = null
let screenSharePrevTrack = null

export async function toggleScreenShare() {
  const store = useCallStore.getState()
  if (store.screenSharing) {
    await stopScreenShare()
    return
  }
  if (typeof navigator.mediaDevices?.getDisplayMedia !== 'function') return
  if (!pc || store.callType !== 'video') return

  let display
  try {
    display = await navigator.mediaDevices.getDisplayMedia({ video: true })
  } catch {
    return // picker cancelled
  }
  const track = display.getVideoTracks()[0]
  const sender = pc.getSenders().find((s) => s.track?.kind === 'video')
  if (!sender) {
    display.getTracks().forEach((t) => t.stop())
    return
  }
  screenSharePrevTrack = store.localStream?.getVideoTracks()[0] || null
  try {
    await sender.replaceTrack(track)
  } catch {
    display.getTracks().forEach((t) => t.stop())
    return
  }
  // "Stop sharing" in the browser's own UI ends the track.
  track.onended = () => stopScreenShare()
  screenShareTrack = track
  useCallStore.getState().setCall({ screenSharing: true })
}

async function stopScreenShare() {
  if (!screenShareTrack) return
  const track = screenShareTrack
  screenShareTrack = null
  track.onended = null
  try { track.stop() } catch { /* already stopped */ }
  const sender = pc?.getSenders().find((s) => s.track?.kind === 'video')
  if (sender && screenSharePrevTrack) {
    try { await sender.replaceTrack(screenSharePrevTrack) } catch { /* call may be over */ }
  }
  screenSharePrevTrack = null
  useCallStore.getState().setCall({ screenSharing: false })
}

// ---- Take a photo together ----
// Composites the partner's frame and my frame into ONE picture (mine
// mirrored, selfie-style) and saves it to the shared Photos space. Layout
// follows the cameras: two portrait frames (phones) stack vertically, any
// landscape frame (desktop) puts them side by side.
export async function captureTogetherPhoto() {
  const store = useCallStore.getState()
  if (store.phase !== 'active' || store.callType !== 'video') return false
  const remote = document.querySelector('video[data-call-remote]')
  const local = document.querySelector('video[data-call-local]')
  if (!remote?.videoWidth || !local?.videoWidth) return false

  const bothPortrait = remote.videoHeight > remote.videoWidth && local.videoHeight > local.videoWidth

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  if (bothPortrait) {
    // Phones: partner on top, me below (mirrored), one tall picture.
    const w = Math.max(remote.videoWidth, local.videoWidth)
    const rh = Math.round(remote.videoHeight * (w / remote.videoWidth))
    const lh = Math.round(local.videoHeight * (w / local.videoWidth))
    canvas.width = w
    canvas.height = rh + lh
    ctx.drawImage(remote, 0, 0, w, rh)
    ctx.save()
    ctx.translate(w, rh)
    ctx.scale(-1, 1)
    ctx.drawImage(local, 0, 0, w, lh)
    ctx.restore()
  } else {
    // Desktop (or mixed): side by side, heights normalized.
    const h = Math.max(remote.videoHeight, local.videoHeight)
    const rw = Math.round(remote.videoWidth * (h / remote.videoHeight))
    const lw = Math.round(local.videoWidth * (h / local.videoHeight))
    canvas.width = rw + lw
    canvas.height = h
    ctx.drawImage(remote, 0, 0, rw, h)
    ctx.save()
    ctx.translate(rw + lw, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(local, rw, 0, lw, h)
    ctx.restore()
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
  if (!blob) return false

  const file = new File([blob], `us-${Date.now()}.jpg`, { type: 'image/jpeg' })
  const bridge = useBridgeStore.getState()
  const { user, status } = useAuthStore.getState()

  let mediaUrl
  let storagePath = null
  if (status === 'signed-in' && user?.uid) {
    const uploaded = await uploadChatMedia(file, user.uid)
    mediaUrl = uploaded.url
    storagePath = uploaded.storagePath
  } else {
    mediaUrl = URL.createObjectURL(blob) // demo: local-only, like other demo media
  }

  bridge.addTurn({
    user: bridge.currentUserId,
    spaceId: 'photos',
    threadId: null,
    kind: 'image',
    text: '',
    mediaUrl,
    filename: file.name,
    mediaType: 'image/jpeg',
    storagePath,
    fromCallPhoto: true, // quest marker: "take a photo together"
  })
  return true
}

// Rings on incoming calls addressed to me. Ignores stale ringing docs older
// than the ring window (e.g. caller went offline before the 45s cleanup ran).
export function listenIncomingCalls(uid) {
  const q = query(
    collection(db, 'calls'),
    where('calleeUid', '==', uid),
    where('state', '==', 'ringing'),
    limit(5)
  )
  return onSnapshot(
    q,
    (snap) => {
      const store = useCallStore.getState()
      for (const change of snap.docChanges()) {
        const data = change.doc.data()
        if (change.type === 'added') {
          const createdMs = data.createdAt?.toMillis?.() ?? Date.now()
          if (Date.now() - createdMs > RING_TIMEOUT_MS + 15_000) continue
          if (store.phase !== 'idle') continue
          store.setCall({
            phase: 'incoming',
            callType: data.type,
            callId: change.doc.id,
            remoteUid: data.callerUid,
            remoteName: contactName(data.callerUid, data.callerName || 'Partner'),
            error: null,
            endReason: null,
          })
          startRinger()
          // Callee-side ring timeout: if nobody answers and the caller's
          // client died before its own cleanup (force-close, crash), the doc
          // stays 'ringing' forever and so would the ringer. Give up locally
          // and mark the call missed for both sides.
          const ringCallId = change.doc.id
          setTimeout(() => {
            const current = useCallStore.getState()
            if (current.phase === 'incoming' && current.callId === ringCallId) {
              markCallState(ringCallId, 'missed')
              finish('missed')
            }
          }, RING_TIMEOUT_MS + 15_000)
          // Watch for cancel/miss so the incoming overlay dismisses itself.
          callUnsub = onSnapshot(callDocRef(change.doc.id), (s) => {
            if (!s.exists()) return
            const state = s.data().state
            const current = useCallStore.getState()
            if (current.phase === 'incoming' && state !== 'ringing' && state !== 'active') {
              finish(state === 'declined' ? 'declined' : state === 'missed' ? 'missed' : 'ended')
            }
          })
        }
        if (change.type === 'modified' || change.type === 'removed') {
          const current = useCallStore.getState()
          if (current.phase === 'incoming' && current.callId === change.doc.id) {
            // 'removed' here only means the doc left the `ringing` query —
            // which is exactly what answering it ourselves does. Read the
            // actual state; only terminal states dismiss the overlay.
            const state = data.state
            if (state !== 'ringing' && state !== 'active') {
              finish(state === 'missed' ? 'missed' : state === 'declined' ? 'declined' : 'ended')
            }
          }
        }
      }
    },
    (err) => console.error('[calls] incoming listener error', err)
  )
}

// Recent missed calls addressed to me, for the in-app activity feed.
// Equality-only filters so no composite index is needed; the time window is
// applied client-side (docs carry serverTimestamp createdAt/endedAt).
const MISSED_CALL_WINDOW_MS = 7 * 86400000

export function listenMissedCalls(uid) {
  const q = query(
    collection(db, 'calls'),
    where('calleeUid', '==', uid),
    where('state', '==', 'missed'),
    limit(10)
  )
  return onSnapshot(
    q,
    (snap) => {
      const cutoff = Date.now() - MISSED_CALL_WINDOW_MS
      const missedCalls = snap.docs
        .map((d) => {
          const data = d.data()
          const atMs = data.endedAt?.toMillis?.() ?? data.createdAt?.toMillis?.() ?? 0
          return {
            id: d.id,
            callerUid: data.callerUid,
            callerName: data.callerName,
            type: data.type,
            at: atMs ? new Date(atMs).toISOString() : null,
          }
        })
        .filter((c) => c.at && new Date(c.at).getTime() >= cutoff)
        .sort((a, b) => new Date(b.at) - new Date(a.at))
      useCallStore.getState().setCall({ missedCalls })
    },
    (err) => console.error('[calls] missed listener error', err)
  )
}

// ---- Ongoing "call in progress" (foreground service on Android) ----
// The service is what actually keeps mic/camera capture alive in background;
// its persistent notification doubles as "tap to return to the call". The
// JS local notification below stays as a fallback where the plugin is absent.

const ONGOING_CALL_NOTIFICATION_ID = 42001
const ONGOING_CALL_CHANNEL = 'staie_call_ongoing'

async function startOngoingCallUi(remoteName, callType) {
  const { Capacitor } = await import('@capacitor/core')
  if (Capacitor.getPlatform() === 'android') {
    try {
      const { registerPlugin } = Capacitor
      const CallService = registerPlugin('CallService')
      await CallService.start({ name: remoteName || 'your person', video: callType === 'video' })
      return
    } catch (err) {
      console.warn('[calls] call service start failed, falling back to local notification', err)
    }
  }
  postOngoingCallNotification(remoteName, callType)
}

async function stopOngoingCallUi() {
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core')
    if (Capacitor.getPlatform() === 'android') {
      await registerPlugin('CallService').stop()
    }
  } catch { /* not running */ }
  clearOngoingCallNotification()
}

async function ensureOngoingCallChannel() {
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  await LocalNotifications.createChannel({
    id: ONGOING_CALL_CHANNEL,
    name: 'Call in progress',
    description: 'Shown while a call is active',
    importance: 2, // IMPORTANCE_LOW: no sound, no heads-up
    vibration: false,
    lights: false,
  })
}

async function postOngoingCallNotification(remoteName, callType) {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await ensureOngoingCallChannel()
    await LocalNotifications.schedule({
      notifications: [{
        id: ONGOING_CALL_NOTIFICATION_ID,
        channelId: ONGOING_CALL_CHANNEL,
        title: `${callType === 'video' ? 'Video' : 'Voice'} call with ${remoteName || 'your person'}`,
        body: 'Tap to return to the call',
        ongoing: true,
        autoCancel: false,
      }],
    })
  } catch (err) {
    console.warn('[calls] ongoing notification failed', err)
  }
}

async function clearOngoingCallNotification() {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.cancel({ notifications: [{ id: ONGOING_CALL_NOTIFICATION_ID }] })
  } catch { /* nothing to cancel */ }
}

// The incoming-call push is ongoing until handled; when the call resolves in
// app (answered, declined, timed out), sweep any delivered call banners so
// the tray never shows a dead "incoming call" next to a live call.
async function clearDeliveredCallPushes() {
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications')
    const delivered = await PushNotifications.getDeliveredNotifications()
    const ids = (delivered.notifications || [])
      .filter((n) => n.data?.kind === 'call')
      .map((n) => n.id)
    if (ids.length) await PushNotifications.removeDeliveredNotifications({ ids })
  } catch { /* best-effort cleanup */ }
}

// Answer/Decline tapped on the system notification. The app may have been
// cold-started by the tap, so the incoming-call Firestore listener might not
// have surfaced the call yet — wait (briefly) until the store shows this
// exact call ringing, then act. If the call is gone by then, the tap is
// stale and nothing happens.
const CALL_ACTION_TIMEOUT_MS = 30_000

export function queueCallAction(callId, action) {
  if (!callId) return
  const tryNow = () => {
    const s = useCallStore.getState()
    return s.phase === 'incoming' && s.callId === callId
  }
  const run = () => (action === 'answer' ? acceptCall() : declineCall())
  if (tryNow()) { run(); return }
  const unsub = useCallStore.subscribe((state) => {
    if (state.phase === 'incoming' && state.callId === callId) {
      unsub()
      clearTimeout(timer)
      run()
    }
  })
  const timer = setTimeout(unsub, CALL_ACTION_TIMEOUT_MS)
}

useCallStore.subscribe(async (state, prev) => {
  if (prev.phase === state.phase) return
  const { Capacitor } = await import('@capacitor/core')
  if (!Capacitor.isNativePlatform()) return
  if (state.phase === 'active') startOngoingCallUi(state.remoteName, state.callType)
  if (prev.phase === 'active') stopOngoingCallUi()
  if (prev.phase === 'incoming' || prev.phase === 'outgoing') clearDeliveredCallPushes()
})

useAuthStore.subscribe((state, prev) => {
  if (state.contactIdentities === prev.contactIdentities) return
  const { remoteUid, remoteName, setCall } = useCallStore.getState()
  const name = state.contactIdentities[remoteUid]?.name
  if (name && name !== remoteName) setCall({ remoteName: name })
})

// PiP transitions swap the overlay to a partner-only view (see CallOverlay).
;(async () => {
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core')
    if (Capacitor.getPlatform() !== 'android') return
    registerPlugin('CallService').addListener('pipMode', ({ active }) => {
      useCallStore.getState().setCall({ pipMode: !!active })
    })
  } catch { /* plugin absent */ }
})()
