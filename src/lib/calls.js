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
let activeCallId = null
let finishing = false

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
    if (pc?.iceConnectionState === 'failed' || pc?.iceConnectionState === 'disconnected') {
      if (activeCallId) markCallState(activeCallId, 'ended')
      finish('ended')
    }
  }

  // Watch the other side's candidates.
  const otherSub = role === 'caller' ? 'calleeCandidates' : 'callerCandidates'
  candidateUnsub = onSnapshot(
    collection(db, 'calls', callId, otherSub),
    (snap) => {
      for (const change of snap.docChanges()) {
        if (change.type !== 'added') continue
        const data = change.doc.data()
        pc?.addIceCandidate(new RTCIceCandidate(data)).catch(() => {})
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
        } catch (err) {
          console.error('[calls] setRemoteDescription failed', err)
        }
      }

      if (data.state === 'active' && !wasActive) {
        wasActive = true
        stopTones()
        if (ringTimer) { clearTimeout(ringTimer); ringTimer = null }
        useCallStore.getState().setCall({ phase: 'active', startedAt: Date.now() })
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

export async function startCall(type) {
  const { user, profile } = useAuthStore.getState()
  const store = useCallStore.getState()
  if (!user?.uid || store.phase !== 'idle') return
  if (!profile?.partnerUid) {
    store.setCall({ error: 'Link your partner first.', phase: 'ended', endReason: 'error' })
    return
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
            const state = change.type === 'removed' ? 'ended' : data.state
            if (state !== 'ringing') {
              finish(state === 'missed' ? 'missed' : state === 'declined' ? 'declined' : 'ended')
            }
          }
        }
      }
    },
    (err) => console.error('[calls] incoming listener error', err)
  )
}
