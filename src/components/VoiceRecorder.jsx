import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import VoiceNotePlayer from './VoiceNotePlayer'
import { computePeaks } from '../lib/audioPeaks'

const PREFERRED_TYPES = [
  'audio/mp4',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
]

function isRecordingSupported() {
  if (typeof window === 'undefined') return false
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false
  if (typeof MediaRecorder === 'undefined') return false
  return true
}

function pickMimeType() {
  if (!MediaRecorder.isTypeSupported) return ''
  return PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || ''
}

export default function VoiceRecorder({ onSend, externalFile = null, onExternalFileHandled, onPhaseChange }) {
  const [phase, setPhase] = useState('idle') // idle | recording | preview
  const [duration, setDuration] = useState(0)
  const [blob, setBlob] = useState(null)
  const [error, setError] = useState(null)
  const [supported] = useState(() => isRecordingSupported())

  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const durationRef = useRef(0)
  const canvasRef = useRef(null)
  const consumedFileRef = useRef(null)
  const externalActiveRef = useRef(false)
  const peaksRef = useRef(null)

  const previewUrl = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])

  // Decode the waveform as soon as we have audio — the peaks travel with the
  // message so neither side ever has to re-download the file to draw it.
  useEffect(() => {
    peaksRef.current = null
    if (!blob) return
    computePeaks(blob).then((r) => {
      if (!r) return
      peaksRef.current = r.peaks
      if (!durationRef.current && Number.isFinite(r.duration)) {
        durationRef.current = Math.round(r.duration)
      }
    })
  }, [blob])

  useEffect(() => {
    onPhaseChange?.(phase)
  }, [phase, onPhaseChange])

  // A file picked from the composer "+" button arrives here and goes straight
  // into preview, same as a fresh recording.
  useEffect(() => {
    if (!externalFile || consumedFileRef.current === externalFile) return
    consumedFileRef.current = externalFile
    externalActiveRef.current = true
    setBlob(externalFile)
    durationRef.current = 0
    setDuration(0)
    setError(null)
    setPhase('preview')
  }, [externalFile])

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [])

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    stopStream()
    mediaRecorderRef.current = null
  }, [stopStream])

  const finishExternal = useCallback(() => {
    if (externalActiveRef.current) {
      externalActiveRef.current = false
      onExternalFileHandled?.()
    }
  }, [onExternalFileHandled])

  const reset = useCallback(() => {
    cleanup()
    setBlob(null)
    setDuration(0)
    durationRef.current = 0
    setError(null)
    setPhase('idle')
    finishExternal()
  }, [cleanup, finishExternal])

  const startRecording = useCallback(async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const mime = pickMimeType()
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
      mediaRecorderRef.current = recorder
      chunksRef.current = []
      durationRef.current = 0
      setDuration(0)
      setBlob(null)

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = () => {
        const finalType = recorder.mimeType || mime || 'audio/webm'
        const finalBlob = new Blob(chunksRef.current, { type: finalType })
        if (finalBlob.size === 0) {
          setError('No audio captured. The microphone may be muted or blocked.')
          reset()
          return
        }
        setBlob(finalBlob)
        setPhase('preview')
        cleanup()
      }

      recorder.onerror = (e) => {
        console.error('MediaRecorder error', e)
        setError('Recording failed. Try again.')
        reset()
      }

      recorder.start()
      setPhase('recording')

      timerRef.current = setInterval(() => {
        durationRef.current += 1
        setDuration((d) => d + 1)
      }, 1000)
    } catch (err) {
      console.error('Voice recording error', err)
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Microphone access is blocked. Check the browser/system permissions.')
      } else if (err.name === 'NotFoundError') {
        setError('No microphone found on this device.')
      } else {
        setError(err.message || 'Could not start recording.')
      }
      setPhase('idle')
    }
  }, [cleanup, reset])

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const confirmSend = useCallback(() => {
    if (!blob) return
    onSend({ blob, transcript: null, durationSeconds: durationRef.current, peaks: peaksRef.current })
    reset()
  }, [blob, onSend, reset])

  // Live waveform while recording — a real level meter off the mic stream.
  useEffect(() => {
    if (phase !== 'recording') return
    const stream = streamRef.current
    const canvas = canvasRef.current
    if (!stream || !canvas) return
    const AC = window.AudioContext || window.webkitAudioContext
    const audioCtx = new AC()
    const source = audioCtx.createMediaStreamSource(stream)
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 256
    source.connect(analyser)
    const data = new Uint8Array(analyser.frequencyBinCount)
    let raf = 0
    const draw = () => {
      analyser.getByteFrequencyData(data)
      const dpr = window.devicePixelRatio || 1
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w > 0 && h > 0) {
        if (canvas.width !== Math.round(w * dpr)) {
          canvas.width = Math.round(w * dpr)
          canvas.height = Math.round(h * dpr)
        }
        const c = canvas.getContext('2d')
        c.setTransform(dpr, 0, 0, dpr, 0, 0)
        c.clearRect(0, 0, w, h)
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a78bfa'
        c.fillStyle = accent
        const bars = 48
        const step = Math.max(1, Math.floor(data.length / bars))
        const bw = w / bars
        for (let i = 0; i < bars; i++) {
          const v = data[i * step] / 255
          const bh = Math.max(2, v * h)
          const x = i * bw + bw * 0.25
          const y = (h - bh) / 2
          c.beginPath()
          if (c.roundRect) c.roundRect(x, y, bw * 0.5, bh, bw * 0.25)
          else c.rect(x, y, bw * 0.5, bh)
          c.fill()
        }
      }
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
      source.disconnect()
      audioCtx.close?.()
    }
  }, [phase])

  useEffect(() => {
    return () => {
      cleanup()
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [cleanup, previewUrl])

  const formatDuration = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0')
    const s = (seconds % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  if (phase === 'preview' && previewUrl) {
    return (
      <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-full app-surface-elevated border border-[var(--border)] app-shadow-sm float-up min-w-0">
        <div className="flex-1 min-w-0 app-text-primary">
          <VoiceNotePlayer
            src={previewUrl}
            onDuration={(d) => {
              if (!durationRef.current && Number.isFinite(d)) durationRef.current = Math.round(d)
            }}
          />
        </div>
        <button
          onClick={confirmSend}
          className="w-9 h-9 rounded-full app-accent-bg flex items-center justify-center app-shadow-sm press-scale flex-shrink-0"
          title="Send voice note"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 2L11 13"/><path d="M22 2L15 22 11 13 2 9l20-7z"/>
          </svg>
        </button>
        <button
          onClick={reset}
          className="w-9 h-9 rounded-full app-surface-secondary app-text-secondary hover:app-text-primary flex items-center justify-center press-scale flex-shrink-0"
          title="Discard"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18"/><path d="M6 6l12 12"/>
          </svg>
        </button>
      </div>
    )
  }

  if (phase === 'recording') {
    return (
      <div className="flex-1 flex items-center gap-2.5 px-3 py-1.5 rounded-full app-surface-elevated border border-[var(--border)] app-shadow-sm float-up min-w-0">
        <span className="relative flex h-3 w-3 flex-shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
        </span>
        <span className="text-[13px] font-medium app-text-primary tabular-nums flex-shrink-0">{formatDuration(duration)}</span>
        <canvas ref={canvasRef} className="flex-1 h-8 min-w-0" />
        <button
          onClick={stopRecording}
          className="w-9 h-9 rounded-full bg-red-600 text-white flex items-center justify-center app-shadow-sm press-scale flex-shrink-0"
          title="Stop recording"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none">
            <rect x="7" y="7" width="10" height="10" rx="2"/>
          </svg>
        </button>
      </div>
    )
  }

  if (!supported) return null

  return (
    <div className="flex items-center flex-shrink-0">
      <button
        onClick={startRecording}
        className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all press-scale ${
          error
            ? 'app-danger-bg text-rose-600 border border-rose-200'
            : 'app-surface-elevated border border-[var(--border)] app-text-secondary hover:app-text-primary app-shadow-sm'
        }`}
        title={error || 'Record voice note'}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
          <line x1="12" y1="19" x2="12" y2="22"/>
        </svg>
        {error && <span className="sr-only">{error}</span>}
      </button>
      {error && (
        <div className="ml-2 text-[11px] text-rose-600 max-w-[180px] leading-tight">
          {error}
        </div>
      )}
    </div>
  )
}
