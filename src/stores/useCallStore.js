import { create } from 'zustand'

// Call lifecycle state for the WebRTC engine in lib/calls.js.
// phase: 'idle' | 'outgoing' | 'incoming' | 'active' | 'ended'
// Streams are MediaStream objects — kept out of any persisted state.
export const useCallStore = create((set) => ({
  phase: 'idle',
  callType: null, // 'voice' | 'video'
  callId: null,
  remoteName: null,
  localStream: null,
  remoteStream: null,
  muted: false,
  cameraOff: false,
  speakerOn: true,
  startedAt: null,
  endReason: null, // 'ended' | 'declined' | 'missed' | 'cancelled' | 'error'
  error: null,

  setCall: (patch) => set(patch),

  resetCall: () => set({
    phase: 'idle',
    callType: null,
    callId: null,
    remoteName: null,
    localStream: null,
    remoteStream: null,
    muted: false,
    cameraOff: false,
    speakerOn: true,
    startedAt: null,
    endReason: null,
    error: null,
  }),
}))

// Dev-only handle for automated tests and debugging.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.__useCallStore = useCallStore
}
