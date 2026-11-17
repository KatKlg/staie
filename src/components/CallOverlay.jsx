import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useCallStore } from '../stores/useCallStore'
import {
  CAMERA_FILTERS,
  captureTogetherPhoto,
  endCall,
  flipCamera,
  listMediaDevices,
  setCameraFilter,
  setRemoteVolume,
  switchCamera,
  switchMic,
  toggleCamera,
  toggleMute,
  toggleRemoteMuted,
  toggleScreenShare,
  toggleSpeaker,
} from '../lib/calls'
import { closeGame, playCell, rematch, sendReaction, startGame } from '../lib/callActivities'
import OrbField from './OrbField'

function formatTimer(startedAt, now) {
  if (!startedAt) return '00:00'
  const total = Math.max(0, Math.floor((now - startedAt) / 1000))
  const m = Math.floor(total / 60).toString().padStart(2, '0')
  const s = (total % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

const ENDED_LABELS = {
  ended: 'Call ended',
  cancelled: 'Call cancelled',
  declined: 'Call declined',
  missed: 'No answer',
  error: 'Call failed',
}

// Attaches a MediaStream to a media element; speaker preference is applied
// through setSinkId where the platform supports output selection. `volume`
// (0..1) drives the partner's playback level, Discord-style.
function MediaEl({ stream, speakerOn, video, className, muted = false, volume, dataCallRemote = false, dataCallLocal = false }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || !stream) return
    el.srcObject = stream
    el.play?.().catch(() => {})
  }, [stream])

  useEffect(() => {
    const el = ref.current
    if (!el || typeof el.setSinkId !== 'function') return
    el.setSinkId(speakerOn ? '' : '').catch(() => {})
  }, [speakerOn])

  useEffect(() => {
    const el = ref.current
    if (el && volume != null) el.volume = volume
  }, [volume])

  if (video) {
    return (
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={muted}
        className={className}
        {...(dataCallRemote ? { 'data-call-remote': 'true' } : {})}
        {...(dataCallLocal ? { 'data-call-local': 'true' } : {})}
      />
    )
  }
  return <audio ref={ref} autoPlay muted={muted} className="hidden" />
}

function ControlButton({ onClick, title, active, danger, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-14 h-14 rounded-full flex items-center justify-center transition-all press-scale ${
        danger
          ? 'app-danger-glass app-danger-glass-hover'
          : active
            ? 'app-accent-bg app-accent-hover-bg'
            : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
      }`}
    >
      {children}
    </button>
  )
}

// Smaller secondary control for the top-left cluster (volume, devices).
function MiniButton({ onClick, title, active, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-10 h-10 rounded-full flex items-center justify-center transition-all press-scale ${
        active
          ? 'app-accent-bg'
          : 'glass-card app-text-primary hover:ring-1 hover:ring-[var(--border-strong)]'
      }`}
    >
      {children}
    </button>
  )
}

// Three signal bars from the connection-quality poller in calls.js.
function QualityBars({ quality, light }) {
  const filled = quality === 'good' ? 3 : quality === 'ok' ? 2 : quality === 'poor' ? 1 : 0
  const color = quality === 'poor' ? 'text-rose-500' : light ? 'text-white/80' : 'app-text-meta'
  if (!quality) return null
  return (
    <span className={`inline-flex items-end gap-[2px] ml-1.5 ${color}`} title={`Connection: ${quality}`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-[3px] rounded-sm bg-current"
          style={{ height: `${6 + i * 4}px`, opacity: i < filled ? 1 : 0.25 }}
        />
      ))}
    </span>
  )
}

// Partner playback volume + mute-for-me (Discord-style), in a popover.
function VolumeControl() {
  const remoteVolume = useCallStore((s) => s.remoteVolume)
  const remoteMuted = useCallStore((s) => s.remoteMuted)
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <MiniButton
        onClick={() => setOpen((v) => !v)}
        title={remoteMuted ? 'Partner muted for you' : 'Partner volume'}
        active={remoteMuted || open}
      >
        {remoteMuted || remoteVolume === 0 ? (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
            <line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>
          </svg>
        ) : (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
          </svg>
        )}
      </MiniButton>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-2 z-50 glass-card rounded-[var(--radius)] p-3 w-48 app-shadow-xl float-up">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium app-text-primary">Partner volume</span>
              <button
                onClick={toggleRemoteMuted}
                className={`text-[10px] px-2 py-0.5 rounded-full transition-all press-scale ${remoteMuted ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'}`}
              >
                {remoteMuted ? 'Muted' : 'Mute'}
              </button>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={remoteMuted ? 0 : Math.round(remoteVolume * 100)}
              onChange={(e) => setRemoteVolume(Number(e.target.value) / 100)}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </>
      )}
    </div>
  )
}

// Desktop camera/mic pickers. Mobile switches cameras with the flip button
// instead, so this renders only off native platforms.
function DeviceSettings() {
  const cameraDeviceId = useCallStore((s) => s.cameraDeviceId)
  const micDeviceId = useCallStore((s) => s.micDeviceId)
  const callType = useCallStore((s) => s.callType)
  const [open, setOpen] = useState(false)
  const [devices, setDevices] = useState({ mics: [], cameras: [] })

  useEffect(() => {
    if (!open) return
    listMediaDevices().then(setDevices)
  }, [open])

  if (Capacitor.isNativePlatform()) return null

  return (
    <div className="relative">
      <MiniButton onClick={() => setOpen((v) => !v)} title="Camera & microphone" active={open}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3"/>
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
        </svg>
      </MiniButton>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-2 z-50 glass-card rounded-[var(--radius)] p-3 w-60 app-shadow-xl float-up flex flex-col gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider app-text-meta">Microphone</span>
              <select
                value={micDeviceId || ''}
                onChange={(e) => switchMic(e.target.value)}
                className="app-surface-secondary rounded-[var(--radius-sm)] px-2 py-1.5 text-[12px] app-text-primary"
              >
                <option value="">Default</option>
                {devices.mics.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label}</option>
                ))}
              </select>
            </label>
            {callType === 'video' && (
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider app-text-meta">Camera</span>
                <select
                  value={cameraDeviceId || ''}
                  onChange={(e) => switchCamera(e.target.value)}
                  className="app-surface-secondary rounded-[var(--radius-sm)] px-2 py-1.5 text-[12px] app-text-primary"
                >
                  <option value="">Default</option>
                  {devices.cameras.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>{d.label}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// Floating emoji bursts over the call — local sends render immediately and
// ride the data channel to the partner's screen.
const REACTIONS = ['❤️', '😂', '😮', '👏', '🥰', '🎉']

function FloatingReactions() {
  const reactions = useCallStore((s) => s.reactions)
  if (reactions.length === 0) return null
  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
      {reactions.map((r) => (
        <span
          key={r.id}
          className="absolute bottom-24 text-4xl reaction-rise"
          style={{ left: `${r.x}%` }}
        >
          {r.emoji}
        </span>
      ))}
    </div>
  )
}

// Always-visible row of reactions above the call buttons — one tap sends,
// no popover to open first.
function ReactionRow() {
  return (
    <div className="flex items-center gap-1.5 glass-card rounded-full px-2.5 py-1.5">
      {REACTIONS.map((emoji) => (
        <button
          key={emoji}
          onClick={() => sendReaction(emoji)}
          className="w-9 h-9 text-xl rounded-full hover:scale-125 transition-transform press-scale"
        >
          {emoji}
        </button>
      ))}
    </div>
  )
}

function FilterButton() {
  const cameraFilter = useCallStore((s) => s.cameraFilter)
  const [open, setOpen] = useState(false)

  const pick = (key) => {
    setCameraFilter(key)
    setOpen(false)
  }

  return (
    <div className="relative">
      <MiniButton onClick={() => setOpen((v) => !v)} title="Camera filters" active={!!cameraFilter || open}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>
          <path d="M19 15l.9 2.1L22 16l-2.1.9L19 19l-.9-2.1L16 16l2.1-.9z"/>
        </svg>
      </MiniButton>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-2 z-50 glass-card rounded-full px-2 py-1.5 app-shadow-xl float-up flex gap-1">
            <button
              onClick={() => pick(null)}
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-all press-scale ${!cameraFilter ? 'app-accent-bg' : 'app-text-secondary'}`}
            >
              Original
            </button>
            {Object.entries(CAMERA_FILTERS).map(([key, f]) => (
              <button
                key={key}
                onClick={() => pick(key)}
                className={`px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-all press-scale ${cameraFilter === key ? 'app-accent-bg' : 'app-text-secondary'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function TogetherPhotoButton({ onStart }) {
  return (
    <MiniButton onClick={onStart} title="Take a photo together">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
        <circle cx="12" cy="13" r="4"/>
      </svg>
    </MiniButton>
  )
}

// Countdown preview mirrors the final layout: portrait screens (phones)
// stack partner-over-self, landscape screens (desktop) go side by side.
function TogetherPhotoView({ count, remoteStream, localStream, speakerOn, remoteMuted, remoteVolume }) {
  const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  return (
    <div className={`absolute inset-0 z-[25] flex ${portrait ? 'flex-col' : 'flex-row'} bg-black`}>
      <div className={`${portrait ? 'h-1/2 w-full' : 'h-full w-1/2'} overflow-hidden`}>
        {remoteStream && (
          <MediaEl
            stream={remoteStream}
            speakerOn={speakerOn}
            video
            muted={remoteMuted}
            volume={remoteVolume}
            className="w-full h-full object-cover"
          />
        )}
      </div>
      <div className={`${portrait ? 'h-1/2 w-full border-t' : 'h-full w-1/2 border-l'} border-white/20 overflow-hidden`}>
        {localStream && (
          <MediaEl
            stream={localStream}
            speakerOn={speakerOn}
            video
            muted
            className="w-full h-full object-cover -scale-x-100"
          />
        )}
      </div>
      {count > 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/20">
          <span className="text-8xl font-display text-white drop-shadow-lg">{count}</span>
        </div>
      )}
    </div>
  )
}

function ScreenShareButton() {
  const screenSharing = useCallStore((s) => s.screenSharing)
  if (typeof navigator.mediaDevices?.getDisplayMedia !== 'function') return null
  return (
    <MiniButton
      onClick={toggleScreenShare}
      title={screenSharing ? 'Stop sharing' : 'Share screen'}
      active={screenSharing}
    >
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="3" width="20" height="14" rx="2"/>
        <line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
      </svg>
    </MiniButton>
  )
}

// Tic-tac-toe over the data channel. The board lives in the call store and
// syncs both ways; the panel opens for both sides whoever starts the game.
function GamePanel() {
  const game = useCallStore((s) => s.game)
  const callRole = useCallStore((s) => s.callRole)
  const remoteName = useCallStore((s) => s.remoteName)
  if (!game) return null

  const myMark = callRole === 'caller' ? 'X' : 'O'
  const status = game.winner
    ? game.winner === 'draw'
      ? "It's a draw"
      : game.winner === myMark
        ? 'You won 🎉'
        : `${remoteName || 'Your person'} won`
    : game.turn === myMark
      ? `Your turn (${myMark})`
      : `${remoteName || 'Your person'}'s turn`

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/40 px-4" onClick={closeGame}>
      <div
        className="glass-card rounded-[var(--radius-lg)] p-5 app-shadow-xl panel-scale w-full max-w-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center text-[13px] font-medium app-text-primary mb-3">{status}</div>
        <div className="grid grid-cols-3 gap-1.5">
          {game.board.map((cell, i) => (
            <button
              key={i}
              onClick={() => playCell(i)}
              disabled={!!cell || !!game.winner}
              className="aspect-square rounded-[var(--radius-sm)] app-surface-secondary flex items-center justify-center text-2xl font-display app-text-primary press-scale disabled:opacity-80"
            >
              {cell === 'X' ? '✕' : cell === 'O' ? '◯' : ''}
            </button>
          ))}
        </div>
        <div className="flex justify-center gap-2 mt-4">
          {game.winner && (
            <button
              onClick={rematch}
              className="px-4 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale"
            >
              Rematch
            </button>
          )}
          <button
            onClick={closeGame}
            className="px-4 py-1.5 rounded-full text-[12px] font-medium app-surface-tertiary app-text-secondary press-scale"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

function ActivitiesButton() {
  const game = useCallStore((s) => s.game)
  return (
    <div className="relative">
      <MiniButton onClick={() => { if (!game) startGame() }} title="Play tic-tac-toe" active={!!game}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="6" y1="3" x2="6" y2="21"/><line x1="18" y1="3" x2="18" y2="21"/>
          <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
      </MiniButton>
      {game && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full app-accent-bg" />}
    </div>
  )
}

export default function CallOverlay() {
  const {
    phase, callType, remoteName, localStream, remoteStream,
    muted, cameraOff, speakerOn, startedAt, endReason, error,
    remoteVolume, remoteMuted, connectionQuality, minimized, pipMode,
  } = useCallStore()

  const [now, setNow] = useState(Date.now())
  const [savedChip, setSavedChip] = useState(false)
  const [chromeVisible, setChromeVisible] = useState(true)
  const [photoCount, setPhotoCount] = useState(null) // 3,2,1 countdown → shoot

  // Countdown ticks, then the composite capture fires.
  useEffect(() => {
    if (photoCount == null) return
    if (photoCount === 0) {
      setPhotoCount(null)
      captureTogetherPhoto()
        .then((ok) => {
          if (ok) {
            setSavedChip(true)
            setTimeout(() => setSavedChip(false), 2200)
          }
        })
        .catch(() => {})
      return
    }
    const timer = setTimeout(() => setPhotoCount((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [photoCount])

  const isVideo = callType === 'video'

  // Chrome fades after a few idle seconds over video (like every video app);
  // tapping the empty space brings it back.
  useEffect(() => {
    if (!chromeVisible || !isVideo || phase !== 'active') return
    const timer = setTimeout(() => setChromeVisible(false), 4500)
    return () => clearTimeout(timer)
  }, [chromeVisible, isVideo, phase, now])

  useEffect(() => {
    if (phase !== 'active') setChromeVisible(true)
  }, [phase])

  const chromeClass = `transition-opacity duration-300 ${
    !isVideo || phase !== 'active' || chromeVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
  }`

  // mm:ss ticker while the call is live.
  useEffect(() => {
    if (phase !== 'active') return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [phase])

  // Brief "call ended" beat, then back to idle.
  useEffect(() => {
    if (phase !== 'ended') return
    const timer = setTimeout(() => useCallStore.getState().resetCall(), 2200)
    return () => clearTimeout(timer)
  }, [phase])

  if (phase === 'idle' || phase === 'incoming') return null

  const initial = (remoteName || '?').charAt(0).toUpperCase()
  // PiP: same tree, chrome hidden — the remote video element must not remount.
  const pipMinimal = pipMode && isVideo && phase === 'active'

  // PiP handled inline below: the same tree renders with chrome hidden so
  // the remote video element is never remounted (remounting it mid-call
  // blanks the frame in the PiP window).

  // Minimized: a floating bubble keeps the call alive while the user
  // navigates the app. Voice calls get a compact pill; video calls get the
  // partner's live frame. The audio element must stay mounted either way.
  if (minimized && (phase === 'active' || phase === 'outgoing') && isVideo && remoteStream) {
    return (
      <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] right-4 z-[90] float-up">
        <div className="relative w-32 sm:w-36 aspect-[3/4] rounded-[var(--radius)] overflow-hidden glass-card app-shadow-xl">
          <MediaEl
            stream={remoteStream}
            speakerOn={speakerOn}
            video
            muted={remoteMuted}
            volume={remoteVolume}
            className="w-full h-full object-cover"
          />
          <button
            onClick={() => useCallStore.getState().setCall({ minimized: false })}
            title="Back to the call"
            className="absolute inset-0"
          />
          <div className="absolute bottom-1.5 inset-x-0 flex justify-center gap-1.5">
            <button
              onClick={() => useCallStore.getState().setCall({ minimized: false })}
              title="Back to the call"
              className="w-8 h-8 rounded-full glass-card flex items-center justify-center press-scale"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-text-primary">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
            </button>
            <button
              onClick={endCall}
              title="Hang up"
              className="w-8 h-8 rounded-full app-danger-glass flex items-center justify-center press-scale"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: 'rotate(135deg)' }}>
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (minimized && (phase === 'active' || phase === 'outgoing')) {
    return (
      <>
        {remoteStream && (
          <MediaEl stream={remoteStream} speakerOn={speakerOn} video={false} muted={remoteMuted} volume={remoteVolume} />
        )}
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] right-4 z-[90] float-up">
          <div className="glass-card rounded-full app-shadow-xl flex items-center gap-2.5 pl-1.5 pr-1.5 py-1.5">
            <button
              onClick={() => useCallStore.getState().setCall({ minimized: false })}
              className="flex items-center gap-2.5 press-scale"
              title="Back to the call"
            >
              <span className="w-9 h-9 rounded-full app-accent-bg flex items-center justify-center text-sm font-semibold">
                {initial}
              </span>
              <span className="text-[12px] font-medium app-text-primary tabular-nums">
                {phase === 'outgoing' ? 'Calling…' : formatTimer(startedAt, now)}
              </span>
            </button>
            <button
              onClick={endCall}
              title="Hang up"
              className="w-9 h-9 rounded-full app-danger-glass flex items-center justify-center press-scale"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: 'rotate(135deg)' }}>
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
            </button>
          </div>
        </div>
      </>
    )
  }

  if (phase === 'ended') {
    return (
      <div className="fixed inset-0 z-[90] flex items-center justify-center px-4">
        <div className="absolute inset-0 aurora-bg" aria-hidden="true" />
        <OrbField />
        <div className="flex flex-col items-center text-center panel-scale">
          <div className="w-20 h-20 rounded-full glass-card flex items-center justify-center text-3xl font-display app-text-primary mb-4">
            {initial}
          </div>
          <div className="font-display text-xl app-text-primary">
            {ENDED_LABELS[endReason] || 'Call ended'}
          </div>
          {error && <p className="mt-2 max-w-xs text-[13px] text-rose-500">{error}</p>}
          {endReason === 'error' && !error && (
            <p className="mt-2 text-[13px] app-text-secondary">Something went wrong. Try again.</p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-[90] overflow-hidden">
      {/* The aurora backdrop needs its own layer: .aurora-bg is position:relative
          and would otherwise override `fixed` and collapse this overlay into
          the page flow (the bottom-strip video bug). */}
      <div className="absolute inset-0 aurora-bg" aria-hidden="true" />
      {/* Video active: remote fills the screen; aurora stays behind voice UI */}
      {isVideo && phase === 'active' && remoteStream ? (
        <MediaEl
          stream={remoteStream}
          speakerOn={speakerOn}
          video
          muted={remoteMuted}
          volume={remoteVolume}
          dataCallRemote
          className="absolute inset-0 w-full h-full object-cover bg-black/60"
        />
      ) : (
        <OrbField />
      )}
      {remoteStream && (!isVideo || phase !== 'active') && (
        <MediaEl stream={remoteStream} speakerOn={speakerOn} video={false} muted={remoteMuted} volume={remoteVolume} />
      )}

      {/* Tap anywhere empty to toggle the controls (video calls) */}
      {isVideo && phase === 'active' && !pipMinimal && (
        <div
          className="absolute inset-0 z-[5]"
          onClick={() => setChromeVisible((v) => !v)}
        />
      )}

      {/* Readability scrim over video */}
      {isVideo && phase === 'active' && !pipMinimal && (
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/45 to-transparent pointer-events-none" />
      )}
      {isVideo && phase === 'active' && !pipMinimal && (
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />
      )}

      {/* Local PiP during video calls */}
      {isVideo && localStream && !pipMinimal && (
        <div className="absolute top-[calc(env(safe-area-inset-top)+1rem)] right-4 w-28 sm:w-36 aspect-[3/4] rounded-[var(--radius)] overflow-hidden glass-card app-shadow-lg">
          <MediaEl stream={localStream} speakerOn={speakerOn} video muted dataCallLocal className="w-full h-full object-cover" />
          {cameraOff && (
            <div className="absolute inset-0 flex items-center justify-center app-surface-glass-strong">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-text-secondary">
                <path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
              </svg>
            </div>
          )}
        </div>
      )}

      {/* Top-left cluster: minimize always; the rest once the call is live */}
      {!pipMinimal && (phase === 'active' || phase === 'outgoing') && (
        <div className={`absolute top-[calc(env(safe-area-inset-top)+1rem)] left-4 z-30 flex flex-wrap items-center gap-2 max-w-[60vw] ${chromeClass}`}>
          <MiniButton
            onClick={() => useCallStore.getState().setCall({ minimized: true })}
            title="Minimize"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </MiniButton>
          {phase === 'active' && (
            <>
              <VolumeControl />
              <DeviceSettings />
              {isVideo && <FilterButton />}
              {isVideo && <TogetherPhotoButton onStart={() => setPhotoCount(3)} />}
              {isVideo && <ScreenShareButton />}
              <ActivitiesButton />
            </>
          )}
        </div>
      )}

      {/* "Saved to Photos" confirmation chip */}
      {savedChip && !pipMinimal && (
        <div className="absolute top-[calc(env(safe-area-inset-top)+3.5rem)] left-1/2 -translate-x-1/2 z-30 glass-card rounded-full px-4 py-2 text-[12px] font-medium app-text-primary app-shadow-lg float-up">
          Saved to Photos 💜
        </div>
      )}

      {/* Photo-together split view with countdown */}
      {photoCount != null && isVideo && phase === 'active' && (
        <TogetherPhotoView
          count={photoCount}
          remoteStream={remoteStream}
          localStream={localStream}
          speakerOn={speakerOn}
          remoteMuted={remoteMuted}
          remoteVolume={remoteVolume}
        />
      )}

      <FloatingReactions />
      {!pipMinimal && <GamePanel />}

      {!pipMinimal && (
      <div className={`relative z-10 h-full flex flex-col items-center justify-between pt-[calc(env(safe-area-inset-top)+2.5rem)] pb-[calc(env(safe-area-inset-bottom)+2.5rem)] sm:py-14 px-6 ${chromeClass}`}>
        {/* Name + status */}
        <div className="flex flex-col items-center text-center mt-8 sm:mt-12">
          {!(isVideo && phase === 'active') && (
            <div className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full glass-card flex items-center justify-center text-4xl font-display app-text-primary mb-5 ${phase === 'outgoing' ? 'pulse-glow' : ''}`}>
              {initial}
            </div>
          )}
          <div className={`font-display text-2xl sm:text-3xl ${isVideo && phase === 'active' ? 'text-white' : 'app-text-primary'}`}>
            {remoteName}
          </div>
          <div className={`mt-1 text-[12px] tabular-nums flex items-center ${isVideo && phase === 'active' ? 'text-white/80' : 'app-text-meta'}`}>
            {phase === 'outgoing'
              ? `Ringing · staie ${callType} call…`
              : formatTimer(startedAt, now)}
            {phase === 'active' && <QualityBars quality={connectionQuality} light={isVideo} />}
          </div>
        </div>

        {/* Reactions, always one tap away */}
        {phase === 'active' && <ReactionRow />}

        {/* Controls */}
        <div className="flex items-center gap-4 sm:gap-5 mt-3">
          {phase === 'active' && (
            <ControlButton onClick={toggleMute} title={muted ? 'Unmute' : 'Mute'} active={muted}>
              {muted ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="1" y1="1" x2="23" y2="23"/>
                  <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V5a3 3 0 0 0-5.94-.6"/>
                  <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/>
                  <line x1="12" y1="19" x2="12" y2="22"/>
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" y1="19" x2="12" y2="22"/>
                </svg>
              )}
            </ControlButton>
          )}

          {phase === 'active' && !isVideo && (
            <ControlButton onClick={toggleSpeaker} title={speakerOn ? 'Speaker on' : 'Speaker off'} active={!speakerOn}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
              </svg>
            </ControlButton>
          )}

          {phase === 'active' && isVideo && (
            <ControlButton onClick={toggleCamera} title={cameraOff ? 'Camera on' : 'Camera off'} active={cameraOff}>
              {cameraOff ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/>
                  <line x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M23 7l-7 5 7 5V7z"/>
                  <rect x="1" y="5" width="15" height="14" rx="2"/>
                </svg>
              )}
            </ControlButton>
          )}

          {/* Front/back camera swap — mobile only; desktop uses the picker */}
          {phase === 'active' && isVideo && Capacitor.isNativePlatform() && !cameraOff && (
            <ControlButton onClick={flipCamera} title="Flip camera">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/>
                <path d="M12 9a3 3 0 1 0 3 3"/>
                <path d="M15 9v3h-3"/>
              </svg>
            </ControlButton>
          )}

          <ControlButton
            onClick={endCall}
            title={phase === 'outgoing' ? 'Cancel call' : 'Hang up'}
            danger
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: 'rotate(135deg)' }}>
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
            </svg>
          </ControlButton>
        </div>
      </div>
      )}
    </div>
  )
}
