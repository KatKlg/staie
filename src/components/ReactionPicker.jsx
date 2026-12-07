import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getSelectedContactUid } from '../lib/workspaceSelection'
import {
  favoriteReactions, listenToEmojiTones, listenToReactionUsage, readDemoReactionUsage, readEmojiTones,
  readWorkspaceReactionUsage, recordEmojiTone, recordReactionUsage,
} from '../lib/reactionUsage'
import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'
import EmojiButton from './EmojiButton'
import EmojiCatalog from './EmojiCatalog'

export default function ReactionPicker({ userId, selectedEmoji, onSelect, onClose }) {
  const turns = useBridgeStore((state) => state.turns)
  const ownerUid = useAuthStore((state) => state.status === 'signed-in' ? state.user?.uid : null)
  const contactUid = getSelectedContactUid(ownerUid)
  const scope = ownerUid ? `${ownerUid}:${contactUid || 'solo'}` : `demo:${userId}`
  const initialUsage = useMemo(() => ownerUid ? readWorkspaceReactionUsage(ownerUid, contactUid) : readDemoReactionUsage(userId), [ownerUid, contactUid, userId])
  const [loaded, setLoaded] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [tones, setTones] = useState(() => readEmojiTones(ownerUid, userId))
  const popup = useRef(null)

  useEffect(() => {
    if (ownerUid) {
      return listenToReactionUsage(ownerUid, contactUid, (usage) => setLoaded({ scope, usage }))
    }
  }, [ownerUid, contactUid, scope])

  useEffect(() => {
    setTones(readEmojiTones(ownerUid, userId))
    if (ownerUid) return listenToEmojiTones(ownerUid, userId, setTones)
  }, [ownerUid, userId])

  useEffect(() => {
    const previous = document.activeElement
    popup.current?.focus({ preventScroll: true })
    return () => {
      if (previous?.isConnected && document.activeElement === document.body) previous.focus({ preventScroll: true })
    }
  }, [])

  const favorites = useMemo(() => favoriteReactions(loaded?.scope === scope ? loaded.usage : initialUsage, turns, userId, tones), [loaded, scope, initialUsage, turns, userId, tones])

  const select = (emoji, baseEmoji) => {
    if (baseEmoji) recordEmojiTone(ownerUid, userId, baseEmoji, emoji)
    if (!baseEmoji || selectedEmoji !== emoji) onSelect(emoji)
    if (selectedEmoji !== emoji) recordReactionUsage(ownerUid, contactUid, userId, emoji)
    onClose()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center px-2 bg-black/30"
      onClick={(event) => {
        event.stopPropagation()
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Message reactions"
        ref={popup}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onClose()
          }
        }}
        className={`w-full max-w-[23rem] border border-[var(--border-strong)] app-surface-popover app-shadow-xl outline-none ${expanded ? 'rounded-[var(--radius)]' : 'rounded-full'}`}
      >
        {expanded ? (
          <>
            <div className="flex items-center justify-between px-3 py-2.5">
              <div className="text-[13px] font-semibold app-text-primary">All emojis</div>
              <div className="flex items-center gap-2">
                {selectedEmoji && (
                  <button type="button" className="rounded-lg px-2 py-1 text-[12px] app-text-secondary hover:app-surface-secondary press-scale" onClick={() => select(selectedEmoji)}>
                    Remove reaction
                  </button>
                )}
                <button type="button" aria-label="Close emoji picker" className="h-8 w-8 rounded-full app-text-secondary hover:app-surface-secondary press-scale" onClick={onClose}>×</button>
              </div>
            </div>
            <EmojiCatalog selectedEmoji={selectedEmoji} tones={tones} onSelect={select} />
          </>
        ) : (
          <div className="grid grid-cols-7 gap-0.5 p-1.5">
            {favorites.map((emoji) => <EmojiButton key={emoji} emoji={emoji} selected={selectedEmoji === emoji} onSelect={select} compact />)}
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label="All emojis"
              title="All emojis"
              className="w-full min-w-0 aspect-square rounded-full app-surface-secondary app-text-primary text-[22px] leading-none press-scale hover:app-surface-tertiary"
            >
              +
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
