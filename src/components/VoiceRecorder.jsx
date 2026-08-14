import { useState, useRef, useCallback, useEffect, useMemo } from 'react'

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

export default function VoiceRecorder({ onSend }) {
  const [phase, setPhase] = useState('idle') // idle | recording | preview
  const [duration, setDuration] = useState(0)
  const [blob, setBlob] = useState(null)
  const [error, setError] = useState(null)
  const [supported] = useState(() => isRecordingSupported())
  const [showHelp, setShowHelp] = useState(false)

  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const durationRef = useRef(0)
  const fileInputRef = useRef(null)

  const previewUrl = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])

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

  const reset = useCallback(() => {
    cleanup()
    setBlob(null)
    setDuration(0)
    durationRef.current = 0
    setError(null)
    setPhase('idle')
  }, [cleanup])

  const startRecording = useCallback(async () => {
    setError(null)
    setShowHelp(false)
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
        setError('Recording failed. Try uploading an audio file instead.')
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
        setError('Microphone access is blocked. Tap the microphone icon for help, or upload an audio file.')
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
    // TODO: replace with real speech-to-text before AI integration is live.
    // For now the transcript is a placeholder so the message is searchable and the AI knows it's a voice note.
    const durationText = durationRef.current > 0 ? ` (${durationRef.current}s)` : ''
    onSend({ blob, transcript: `[Voice note${durationText}]`, durationSeconds: durationRef.current })
    reset()
  }, [blob, onSend, reset])

  const handleFileSelect = useCallback((e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('audio/') && !file.type.startsWith('video/')) return
    setBlob(file)
    setPhase('preview')
    durationRef.current = 0
  }, [])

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

  const renderHelp = () => {
    if (!showHelp) return null
    return (
      <div className="ml-2 text-[11px] app-text-secondary max-w-[220px] leading-snug float-up">
        Voice recording in browsers needs microphone permission and a secure connection (HTTPS or localhost). For reliable recording on every device, Bridge needs to be wrapped as a native app.
      </div>
    )
  }

  if (phase === 'preview' && previewUrl) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl app-surface-elevated border border-[var(--border)] app-shadow-sm float-up">
        <audio src={previewUrl} controls className="h-8 w-36 sm:w-44" />
        <button
          onClick={confirmSend}
          className="w-8 h-8 rounded-full app-accent-bg text-white flex items-center justify-center app-shadow-sm press-scale"
          title="Send voice note"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 2L11 13"/><path d="M22 2L15 22 11 13 2 9l20-7z"/>
          </svg>
        </button>
        <button
          onClick={reset}
          className="w-8 h-8 rounded-full app-surface-secondary app-text-secondary hover:app-text-primary flex items-center justify-center press-scale"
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
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl app-surface-elevated border border-[var(--border)] app-shadow-sm float-up">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
        </span>
        <span className="text-[13px] font-medium app-text-primary tabular-nums">{formatDuration(duration)}</span>
        <button
          onClick={stopRecording}
          className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center app-shadow-sm press-scale"
          title="Stop recording"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="6" y="6" width="12" height="12" rx="2"/>
          </svg>
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center">
      <div className="flex items-center">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center flex-shrink-0 transition-all press-scale app-surface-elevated border border-[var(--border)] app-text-secondary hover:app-text-primary app-shadow-sm"
          title="Upload audio or video"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="22"/>
          </svg>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,video/*"
          className="hidden"
          onChange={handleFileSelect}
        />
      </div>

      {supported && (
        <button
          onClick={startRecording}
          onContextMenu={(e) => { e.preventDefault(); setShowHelp(!showHelp) }}
          className={`ml-2 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center flex-shrink-0 transition-all press-scale ${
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
      )}

      {!supported && (
        <button
          onClick={() => setShowHelp(!showHelp)}
          className="ml-2 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center flex-shrink-0 transition-all press-scale app-surface-elevated border border-[var(--border)] app-text-secondary hover:app-text-primary app-shadow-sm"
          title="Why recording is not available"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
          </svg>
        </button>
      )}

      {error && (
        <div className="ml-2 text-[11px] text-rose-600 max-w-[180px] leading-tight">
          {error}{' '}
          <button onClick={() => setShowHelp(!showHelp)} className="underline app-text-secondary hover:app-text-primary">
            Why?
          </button>
        </div>
      )}

      {renderHelp()}
    </div>
  )
}
