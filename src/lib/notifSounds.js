// In-app notification sounds — small Web Audio synth tones, no assets.
// Preferences live in the bridge store (notifPrefs) and sync via meta/notifications.

let audioCtx = null

function getCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    audioCtx = new AC()
  }
  if (audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

// Browsers unlock audio only after a user gesture; resume on the first tap.
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => {
    if (audioCtx?.state === 'suspended') audioCtx.resume()
  }, { capture: true })
}

function tone(ctx, { freq, at = 0, dur = 0.18, type = 'sine', gain = 0.16 }) {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  const t0 = ctx.currentTime + at
  osc.type = type
  osc.frequency.value = freq
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

const TONES = {
  soft: [{ freq: 659.25, dur: 0.24, gain: 0.1 }],
  chime: [{ freq: 880, dur: 0.16 }, { freq: 1174.66, at: 0.11, dur: 0.3, gain: 0.12 }],
  pop: [
    { freq: 440, dur: 0.08, type: 'triangle', gain: 0.18 },
    { freq: 660, at: 0.05, dur: 0.11, type: 'triangle', gain: 0.14 },
  ],
}

export function playNotifSound(name) {
  if (!name || name === 'off') return
  try {
    const ctx = getCtx()
    if (!ctx) return
    for (const t of TONES[name] || TONES.soft) tone(ctx, t)
  } catch {
    // Audio is best-effort; never break sync over a sound.
  }
}

export const NOTIF_SOUND_OPTIONS = [
  { id: 'off', label: 'Off' },
  { id: 'soft', label: 'Soft' },
  { id: 'chime', label: 'Chime' },
  { id: 'pop', label: 'Pop' },
]
