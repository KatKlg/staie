import { useState, useRef, useEffect, useCallback } from 'react'

const BAR_COUNT = 40
const peaksCache = new Map()

function fallbackPeaks(src) {
  let hash = 0
  for (let i = 0; i < src.length; i++) hash = (hash * 31 + src.charCodeAt(i)) | 0
  return Array.from({ length: BAR_COUNT }, (_, i) =>
    Math.max(0.15, 0.35 + 0.55 * Math.abs(Math.sin(i * 1.7 + hash)))
  )
}

async function decodePeaks(src) {
  if (peaksCache.has(src)) return peaksCache.get(src)
  const res = await fetch(src)
  const arr = await res.arrayBuffer()
  const AC = window.AudioContext || window.webkitAudioContext
  const ctx = new AC()
  let duration = 0
  try {
    const buf = await ctx.decodeAudioData(arr)
    duration = buf.duration
    const data = buf.getChannelData(0)
    const block = Math.max(1, Math.floor(data.length / BAR_COUNT))
    const peaks = []
    for (let i = 0; i < BAR_COUNT; i++) {
      let max = 0
      const start = i * block
      for (let j = 0; j < block; j += 64) {
        const v = Math.abs(data[start + j] || 0)
        if (v > max) max = v
      }
      peaks.push(max)
    }
    const maxPeak = Math.max(...peaks, 0.01)
    const norm = peaks.map((p) => Math.max(0.12, p / maxPeak))
    peaksCache.set(src, norm)
    return { peaks: norm, duration }
  } finally {
    ctx.close?.()
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function VoiceNotePlayer({ src, durationSeconds, onDuration, className = '' }) {
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(durationSeconds || 0)
  const [peaks, setPeaks] = useState(null)

  useEffect(() => {
    let cancelled = false
    setPeaks(null)
    decodePeaks(src)
      .then((result) => {
        if (cancelled || !result) return
        setPeaks(result.peaks)
        if (result.duration) {
          setDuration(result.duration)
          onDuration?.(result.duration)
        }
      })
      .catch(() => {
        if (!cancelled) setPeaks(fallbackPeaks(src))
      })
    return () => { cancelled = true }
  }, [src]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback((e) => {
    e.stopPropagation()
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
    } else {
      audio.play().catch(() => {})
    }
  }, [playing])

  const seek = useCallback((e) => {
    e.stopPropagation()
    const audio = audioRef.current
    if (!audio || !duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    const fraction = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    audio.currentTime = fraction * duration
    setCurrentTime(fraction * duration)
  }, [duration])

  const progress = duration > 0 ? currentTime / duration : 0
  const bars = peaks || fallbackPeaks(src)
  const playedBars = Math.round(progress * BAR_COUNT)

  return (
    <div className={`flex items-center gap-2.5 ${className}`} onClick={(e) => e.stopPropagation()}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setCurrentTime(0) }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          if (Number.isFinite(d) && d > 0) {
            setDuration(d)
            onDuration?.(d)
          }
        }}
      />
      <button
        onClick={toggle}
        className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 border border-current opacity-90 hover:opacity-100 press-scale"
        title={playing ? 'Pause' : 'Play'}
      >
        {playing ? (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="5" width="4" height="14" rx="1.2" />
            <rect x="14" y="5" width="4" height="14" rx="1.2" />
          </svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5.5v13a1 1 0 0 0 1.52.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z" />
          </svg>
        )}
      </button>
      <div
        className="flex items-center gap-[2px] h-8 flex-1 min-w-[120px] cursor-pointer"
        onClick={seek}
      >
        {bars.map((p, i) => (
          <div
            key={i}
            className="flex-1 rounded-full bg-current transition-opacity"
            style={{ height: `${Math.round(p * 100)}%`, opacity: i < playedBars ? 0.95 : 0.3 }}
          />
        ))}
      </div>
      <span className="text-[11px] opacity-70 tabular-nums flex-shrink-0">
        {formatTime(playing || currentTime > 0 ? currentTime : duration)}
      </span>
    </div>
  )
}
