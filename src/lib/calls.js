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
  activeCallId = null
  pendingRemoteCandidates = []
}

function flushPendingCandidates() {
  if (!pc?.remoteDescription || pendingRemoteCandidates.length === 0) return
  const queued = pendingRemoteCandidates
  pendingRemoteCandidates = []
  for (const cand of queued) {
    pc.addIceCandidate(cand).catch(() => {})
  }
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
  return profile?.partnerName || profile?.partnerUsername || 'Partner'
}

async function startPreviewCall(type, demoMode, profile) {
  const store = useCallStore.getState()
  store.setCall({
    phase: 'outgoing',
    callType: type,
    callId: null,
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
  if (demoMode || !user?.uid || !profile?.partnerUid) {
    return startPreviewCall(type, demoMode, profile)
  }

  store.setCall({
    phase: 'outgoing',
    callType: type,
    callId: null,
    remoteName: profile.partnerName || profile.partnerUsername || 'Partner',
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
  useCallStore.getState().setCall({ localStream: stream })

  try {
    const callRef = await addDoc(collection(db, 'calls'), {
      callerUid: user.uid,
      callerName: profile.displayName || profile.username || 'Me',
      calleeUid: profile.partnerUid,
      calleeName: profile.partnerName || profile.partnerUsername || 'Partner',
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
    useCallStore.getState().setCall({ phase: 'active', startedAt: Date.now() })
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
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } })
  } catch {
    return // device has no second camera, or it refused
  }
  await replaceLocalTrack('video', stream.getVideoTracks()[0])
  useCallStore.getState().setCall({ facingMode: next })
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
    await replaceLocalTrack('video', stream.getVideoTracks()[0])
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
// when there is no connection yet) without renegotiating.
async function replaceLocalTrack(kind, newTrack) {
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
  stream.removeTrack(oldTrack)
  oldTrack?.stop()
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
            remoteName: data.callerName || 'Partner',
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

// ---- Ongoing "call in progress" notification (local, no server) ----
// Posted while a call is active on its own silent low-priority channel, so
// the user can pull down and return to the call; cancelled when it ends.

const ONGOING_CALL_NOTIFICATION_ID = 42001
const ONGOING_CALL_CHANNEL = 'staie_call_ongoing'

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
  if (state.phase === 'active') postOngoingCallNotification(state.remoteName, state.callType)
  if (prev.phase === 'active') clearOngoingCallNotification()
  if (prev.phase === 'incoming' || prev.phase === 'outgoing') clearDeliveredCallPushes()
})
