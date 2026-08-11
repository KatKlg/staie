import { useState, useMemo, useEffect } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

export default function MediaSpace() {
  const { turns, threads, spaces, selectedSpaceId, participants } = useBridgeStore()
  const [lightbox, setLightbox] = useState(null)
  const currentSpace = spaces.find((s) => s.id === selectedSpaceId)

  const threadIdsInSpace = useMemo(
    () => new Set(threads.filter((t) => t.spaceId === selectedSpaceId).map((t) => t.id)),
    [threads, selectedSpaceId]
  )

  const mediaItems = useMemo(() => {
    return turns
      .filter((turn) => threadIdsInSpace.has(turn.threadId) && turn.mediaUrl)
      .sort((a, b) => b.id - a.id)
      .map((turn) => ({
        id: turn.id,
        kind: turn.kind,
        url: turn.mediaUrl,
        text: turn.text,
        time: turn.time,
        user: participants.find((p) => p.id === turn.user) || { name: 'Unknown', initial: '?' },
        thread: threads.find((t) => t.id === turn.threadId),
        durationSeconds: turn.durationSeconds,
      }))
  }, [turns, threadIdsInSpace, participants, threads])

  if (mediaItems.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-6">
        <div className="w-16 h-16 rounded-2xl app-accent-subtle flex items-center justify-center mb-5 app-shadow app-glow">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-accent">
            <rect x="3" y="3" width="18" height="18" rx="4" ry="4"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
        </div>
        <div className="text-[18px] font-semibold app-text-primary">No media yet</div>
        <div className="text-[14px] app-text-secondary mt-1.5 max-w-xs leading-relaxed">
          Share photos and videos in the {currentSpace?.name || 'current'} space to see them here.
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 px-4 sm:px-6 py-3 border-b border-[var(--border)]">
        <div className="text-[11px] app-text-meta font-medium uppercase tracking-wide">{currentSpace?.name}</div>
        <div className="text-[16px] font-semibold app-text-primary">{mediaItems.length} memory{mediaItems.length !== 1 ? 'ies' : 'y'}</div>
      </div>

      <div className="flex-1 overflow-y-auto app-scrollbar p-3 sm:p-4">
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1.5 sm:gap-2">
          {mediaItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setLightbox(item)}
              className="group relative aspect-square rounded-xl overflow-hidden app-surface-elevated border border-[var(--border)] app-shadow-sm hover:app-surface-secondary transition-all press-scale"
            >
              {item.kind === 'video' ? (
                <video
                  src={item.url}
                  muted
                  loop
                  playsInline
                  autoPlay
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : item.kind === 'voice' ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-accent">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    <line x1="12" y1="19" x2="12" y2="22"/>
                  </svg>
                  <span className="text-[10px] app-text-meta">Voice</span>
                </div>
              ) : (
                <img
                  src={item.url}
                  alt=""
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              )}

              {item.kind === 'video' && (
                <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/50 text-white flex items-center justify-center">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                    <polygon points="5 3 19 12 5 21 5 3"/>
                  </svg>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-semibold text-white">
                    {item.user.initial}
                  </div>
                  <span className="text-[10px] text-white font-medium truncate">{item.user.name}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {lightbox && (
        <MediaLightbox
          item={lightbox}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  )
}

function MediaLightbox({ item, onClose }) {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/92 flex flex-col items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="max-w-full max-h-full flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
        {item.kind === 'video' ? (
          <video
            src={item.url}
            controls
            autoPlay
            loop
            playsInline
            className="max-w-full max-h-[70vh] rounded-2xl"
          />
        ) : item.kind === 'voice' ? (
          <div className="app-surface-elevated rounded-2xl p-6 flex flex-col items-center gap-3">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-accent">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="22"/>
            </svg>
            <audio src={item.url} controls className="w-64 sm:w-80" />
          </div>
        ) : (
          <img
            src={item.url}
            alt=""
            className="max-w-full max-h-[70vh] rounded-2xl"
          />
        )}

        <div className="mt-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full app-surface-elevated border border-[var(--border)] flex items-center justify-center text-sm font-semibold app-text-primary">
            {item.user.initial}
          </div>
          <div className="text-left">
            <div className="text-[14px] font-medium text-white">{item.user.name}</div>
            <div className="text-[12px] text-white/70">{item.thread?.name || 'General'} · {item.time}</div>
          </div>
        </div>

        {item.text && item.text !== '[Photo]' && item.text !== '[Photo] ' && item.text !== '[Video]' && item.text !== '[Video] ' && item.text !== '[Voice note]' && (
          <div className="mt-3 px-4 py-2 rounded-full app-surface-elevated text-[13px] app-text-primary max-w-md text-center">
            {item.text.replace(/^\[Photo\]\s?/, '').replace(/^\[Video\]\s?/, '')}
          </div>
        )}
      </div>
    </div>
  )
}
