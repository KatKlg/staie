import { create } from 'zustand'

// Call lifecycle state for the WebRTC engine in lib/calls.js.
// phase: 'idle' | 'outgoing' | 'incoming' | 'active' | 'ended'
// Streams are MediaStream objects — kept out of any persisted state.
export const useCallStore = create((set) => ({
  phase: 'idle',
  callType: null, // 'voice' | 'video'
  callId: null,
  remoteUid: null,
  remoteName: null,
  localStream: null,
  remoteStream: null,
  muted: false,
  cameraOff: false,
  speakerOn: true,
  startedAt: null,
  endReason: null, // 'ended' | 'declined' | 'missed' | 'cancelled' | 'error'
  error: null,
  missedCalls: [], // recent missed calls addressed to me, for the activity feed
  facingMode: 'user', // 'user' | 'environment' — which mobile camera is live
  cameraDeviceId: null, // desktop picker selections
  micDeviceId: null,
  remoteVolume: 1, // partner's playback volume, Discord-style (survives calls)
  remoteMuted: false,
  connectionQuality: null, // null | 'good' | 'ok' | 'poor'
  callRole: null, // 'caller' | 'callee' — activities use it for turn order
  reactions: [], // floating emoji bursts, self-expiring
  game: null, // in-call tic-tac-toe state (see lib/callActivities.js)
  cameraFilter: null, // null | key of CAMERA_FILTERS (canvas pipeline active when set)
  screenSharing: false,
  minimized: false, // call collapsed to a floating pill; app stays navigable
  pipMode: false, // Android picture-in-picture window is showing the call

  setCall: (patch) => set(patch),

  resetCall: () => set({
    phase: 'idle',
    callType: null,
    callId: null,
    remoteUid: null,
    remoteName: null,
    localStream: null,
    remoteStream: null,
    muted: false,
    cameraOff: false,
    speakerOn: true,
    startedAt: null,
    endReason: null,
    error: null,
    facingMode: 'user',
    connectionQuality: null,
    callRole: null,
    reactions: [],
    game: null,
    cameraFilter: null,
    screenSharing: false,
    minimized: false,
    pipMode: false,
    // Deliberately kept across calls: remoteVolume, remoteMuted,
    // cameraDeviceId, micDeviceId, missedCalls.
  }),
}))
