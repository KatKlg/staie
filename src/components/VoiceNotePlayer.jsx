import { useState, useRef, useEffect, useCallback } from 'react'
import { computePeaks, fallbackPeaks, BAR_COUNT } from '../lib/audioPeaks'

const peaksCache = new Map()

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function VoiceNotePlayer({ src, peaks: storedPeaks, durationSeconds, onDuration, className = '' }) {
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(durationSeconds || 0)
  const [peaks, setPeaks] = useState(storedPeaks || null)
  const [error, setError] = useState(null)

  // Peaks come from the turn itself when the sender computed them; only old
  // notes without stored peaks need a local decode (works for blob: URLs,
  // remote URLs fall back to a neutral shape).
  useEffect(() => {
    if (storedPeaks) {
      setPeaks(storedPeaks)
      return
    }
    let cancelled = false
    setPeaks(null)
    if (peaksCache.has(src)) {
      setPeaks(peaksCache.get(src))
      return
    }
    fetch(src)
      .then((res) => {
        if (!res.ok) throw new Error(`audio fetch ${res.status}`)
        return res.blob()
      })
      .then((blob) => computePeaks(blob))
      .then((result) => {
        if (cancelled) return
        if (result) {
          peaksCache.set(src, result.peaks)
          setPeaks(result.peaks)
          if (result.duration) {
            setDuration(result.duration)
            onDuration?.(result.duration)
          }
        } else {
          setPeaks(fallbackPeaks(src))
        }
      })
      .catch(() => {
        if (!cancelled) setPeaks(fallbackPeaks(src))
      })
    return () => { cancelled = true }
  }, [src, storedPeaks]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback((e) => {
    e.stopPropagation()
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
    } else {
      setError(null)
      audio.play().catch((err) => {
        console.error('Voice note playback failed:', err, audio.error)
        setError('Could not play this recording')
      })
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
        onError={(e) => {
          console.error('Voice note audio error:', e.currentTarget.error)
          setError('Could not load this recording')
        }}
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
        className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 border border-current press-scale ${error ? 'opacity-40' : 'opacity-90 hover:opacity-100'}`}
        title={error || (playing ? 'Pause' : 'Play')}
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
        {error ? '⚠' : formatTime(playing || currentTime > 0 ? currentTime : duration)}
      </span>
    </div>
  )
}
