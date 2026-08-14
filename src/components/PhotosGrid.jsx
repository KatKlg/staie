import { useState, useMemo, useEffect, useRef } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

const REACTION_EMOJIS = ['❤️', '👍', '😂', '😮', '😢', '🙏', '🔥', '👏']

export default function PhotosGrid() {
  const { turns, threads, spaces, selectedSpaceId, participants, toggleReaction, addComment, currentUserId } = useBridgeStore()
  const [lightbox, setLightbox] = useState(null)
  const currentSpace = spaces.find((s) => s.id === selectedSpaceId)
  const threadIdsInSpace = useMemo(
    () => new Set(threads.filter((t) => t.spaceId === selectedSpaceId).map((t) => t.id)),
    [threads, selectedSpaceId]
  )

  const mediaItems = useMemo(() => {
    return sortByCreatedAt(
      turns.filter((turn) => threadIdsInSpace.has(turn.threadId) && turn.mediaUrl && turn.kind !== 'voice'),
      'desc'
    ).map((turn) => ({
      id: turn.id,
      kind: turn.kind,
      url: turn.mediaUrl,
      text: turn.text,
      time: turn.time,
      user: participants.find((p) => p.id === turn.user) || { name: 'Unknown', initial: '?' },
      thread: threads.find((t) => t.id === turn.threadId),
      reactions: turn.reactions || {},
      comments: turn.comments || [],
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
        <div className="text-[18px] font-semibold app-text-primary">No photos yet</div>
        <div className="text-[14px] app-text-secondary mt-1.5 max-w-xs leading-relaxed">
          Share photos and videos in the {currentSpace?.name || 'current'} space chat to see them here.
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 px-4 sm:px-5 py-3 flex items-center justify-between">
        <div className="min-w-0">
          <div className="text-[11px] app-text-meta font-medium uppercase tracking-wide">{currentSpace?.name}</div>
          <div className="text-[16px] font-semibold app-text-primary">{mediaItems.length} moment{mediaItems.length !== 1 ? 's' : ''}</div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto app-scrollbar p-3 sm:p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-2">
          {mediaItems.map((item) => (
            <GridItem key={item.id} item={item} onOpen={() => setLightbox(item)} />
          ))}
        </div>
      </div>

      {lightbox && (
        <PhotoLightbox
          item={lightbox}
          currentUserId={currentUserId}
          onClose={() => setLightbox(null)}
          onReact={(emoji) => toggleReaction(lightbox.id, currentUserId, emoji)}
          onComment={(text) => addComment(lightbox.id, currentUserId, text)}
        />
      )}
    </div>
  )
}

function GridItem({ item, onOpen }) {
  const reactionCount = Object.keys(item.reactions).length
  const commentCount = item.comments.length

  return (
    <button
      onClick={onOpen}
      className="group relative aspect-square rounded-2xl overflow-hidden app-surface-elevated border border-[var(--border)] app-shadow-sm hover:app-shadow-lg transition-all duration-300 press-scale"
    >
      {item.kind === 'video' ? (
        <video
          src={item.url}
          muted
          loop
          playsInline
          autoPlay
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <img
          src={item.url}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      )}

      {item.kind === 'video' && (
        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/70 via-black/30 to-transparent opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-300">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-semibold text-white">
            {item.user.initial}
          </div>
          <span className="text-[11px] text-white font-medium truncate">{item.user.name}</span>
        </div>
        <div className="flex items-center gap-3 text-white text-[12px] font-medium">
          {reactionCount > 0 && <span>{Object.values(item.reactions).join('')} {reactionCount}</span>}
          {commentCount > 0 && <span>💬 {commentCount}</span>}
        </div>
      </div>

      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300" />
    </button>
  )
}

function PhotoLightbox({ item, currentUserId, onClose, onReact, onComment }) {
  const [newComment, setNewComment] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  const handleSubmit = (e) => {
    e.preventDefault()
    const text = newComment.trim()
    if (!text) return
    onComment(text)
    setNewComment('')
  }

  const reactionCount = Object.keys(item.reactions).length
  const userReaction = item.reactions[currentUserId]

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/92 flex items-center justify-center p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-w-5xl sm:max-h-[90vh] sm:rounded-[var(--radius-xl)] overflow-hidden bg-[var(--surface-elevated)] flex flex-col sm:flex-row app-shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Media */}
        <div className="flex-shrink-0 sm:flex-1 h-[45vh] sm:h-auto bg-black flex items-center justify-center">
          {item.kind === 'video' ? (
            <video
              src={item.url}
              controls
              autoPlay
              loop
              playsInline
              className="max-w-full max-h-full object-contain"
            />
          ) : (
            <img
              src={item.url}
              alt=""
              className="max-w-full max-h-full object-contain"
            />
          )}
        </div>

        {/* Detail panel */}
        <div className="flex-1 flex flex-col min-w-0 sm:w-[380px] border-t sm:border-t-0 sm:border-l border-[var(--border)]">
          <div className="flex-shrink-0 p-4 border-b border-[var(--border)] flex items-center gap-3">
            <div className="w-9 h-9 rounded-full app-accent-bg text-white flex items-center justify-center text-sm font-semibold">
              {item.user.initial}
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold app-text-primary truncate">{item.user.name}</div>
              <div className="text-[12px] app-text-meta">{item.thread?.name || 'General'} · {item.time}</div>
            </div>
            <button
              onClick={onClose}
              className="ml-auto w-8 h-8 rounded-full app-surface-secondary flex items-center justify-center app-text-secondary hover:app-text-primary transition-colors press-scale"
            >
              ×
            </button>
          </div>

          <div className="flex-1 overflow-y-auto app-scrollbar p-4 space-y-4">
            {item.text && !/^\[(Photo|Video)]\s*$/.test(item.text) && (
              <div className="text-[15px] app-text-primary leading-relaxed">
                {item.text.replace(/^\[(Photo|Video)]\s?/, '')}
              </div>
            )}

            {/* Reactions */}
            <div className="flex flex-wrap items-center gap-2">
              {REACTION_EMOJIS.map((emoji) => {
                const active = userReaction === emoji
                return (
                  <button
                    key={emoji}
                    onClick={() => onReact(emoji)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-lg transition-all press-scale ${
                      active ? 'app-accent-bg scale-110' : 'app-surface-secondary hover:app-surface-tertiary'
                    }`}
                  >
                    {emoji}
                  </button>
                )
              })}
            </div>
            {reactionCount > 0 && (
              <div className="text-[13px] app-text-secondary">
                {Object.values(item.reactions).join('')} {reactionCount} reaction{reactionCount !== 1 ? 's' : ''}
              </div>
            )}

            {/* Comments */}
            <div className="space-y-3">
              <div className="text-[13px] font-semibold app-text-primary">
                Comments {item.comments.length > 0 ? `(${item.comments.length})` : ''}
              </div>
              {item.comments.length === 0 ? (
                <div className="text-[13px] app-text-secondary">No comments yet. Start the conversation.</div>
              ) : (
                item.comments.map((comment) => (
                  <CommentItem key={comment.id} comment={comment} />
                ))
              )}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex-shrink-0 p-3 border-t border-[var(--border)] flex items-center gap-2 app-surface-secondary"
          >
            <input
              ref={inputRef}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 bg-transparent text-[14px] app-text-primary placeholder:app-text-meta outline-none px-2"
            />
            <button
              type="submit"
              disabled={!newComment.trim()}
              className="px-3 py-1.5 rounded-full app-accent-bg text-white text-[13px] font-medium disabled:opacity-40 press-scale"
            >
              Post
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

function CommentItem({ comment }) {
  const { participants } = useBridgeStore()
  const user = participants.find((p) => p.id === comment.userId) || { name: 'Unknown', initial: '?' }

  return (
    <div className="flex items-start gap-2.5">
      <div className="w-7 h-7 rounded-full app-surface-tertiary flex items-center justify-center text-[11px] font-semibold app-text-primary flex-shrink-0">
        {user.initial}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="text-[13px] font-semibold app-text-primary">{user.name}</span>
          <span className="text-[11px] app-text-meta">{comment.createdAt}</span>
        </div>
        <div className="text-[13px] app-text-secondary leading-snug mt-0.5">{comment.text}</div>
      </div>
    </div>
  )
}
