import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getSelectedContactUid } from '../lib/workspaceSelection'
import { favoriteReactions, listenToReactionUsage, readDemoReactionUsage, readWorkspaceReactionUsage, recordReactionUsage } from '../lib/reactionUsage'
import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'
import EmojiGlyph from './EmojiGlyph'

const columns = 7
const rowHeight = 42
const overscan = 3
const emojiFont = { fontFamily: '"Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", emoji, sans-serif' }

function EmojiButton({ emoji, title, selected, onSelect, compact = false }) {
  return (
    <button
      type="button"
      data-emoji={emoji}
      aria-label={title || emoji}
      aria-pressed={selected}
      title={title}
      onClick={() => onSelect(emoji)}
      className={`flex w-full min-w-0 items-center justify-center rounded-full text-[23px] leading-none press-scale ${
        compact ? 'aspect-square' : 'h-[42px]'
      } ${selected ? 'app-accent-light' : 'app-text-primary hover:app-surface-secondary'}`}
      style={emojiFont}
    >
      <EmojiGlyph emoji={emoji} />
    </button>
  )
}

function EmojiCatalog({ selectedEmoji, onSelect }) {
  const [groups, setGroups] = useState(null)
  const [loadingFailed, setLoadingFailed] = useState(false)
  const [group, setGroup] = useState('')
  const [query, setQuery] = useState('')
  const [firstRow, setFirstRow] = useState(0)
  const results = useRef(null)

  useEffect(() => {
    let active = true
    import('../data/emoji18.js').then(({ default: catalog }) => {
      if (active) setGroups(catalog)
    }).catch(() => {
      if (active) setLoadingFailed(true)
    })
    return () => { active = false }
  }, [])

  const matching = useMemo(() => {
    if (!groups) return []
    const search = query.trim().toLowerCase()
    const entries = groups.flatMap(([label, emojis]) => !group || label === group ? emojis : [])
    return search ? entries.filter(([emoji, name]) => emoji.includes(search) || name.toLowerCase().includes(search)) : entries
  }, [group, groups, query])

  useLayoutEffect(() => {
    if (results.current) results.current.scrollTop = 0
    setFirstRow(0)
  }, [group, query])

  const first = Math.max(0, firstRow - overscan)
  // The tallest grid shows fewer than seven rows. Keep nearby rows mounted
  // so fast swipes can scroll the entire catalog without rendering it all.
  const last = firstRow + 7 + overscan

  return (
    <>
      <div className="space-y-2 px-3 pb-2">
        <input
          type="search"
          aria-label="Search emojis"
          placeholder="Search emojis"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full rounded-xl border border-[var(--border)] app-surface-secondary app-text-primary px-3 py-2 text-base outline-none focus:border-[var(--accent)]"
        />
        {groups && (
          <div className="flex items-center justify-between gap-2">
            <select
              value={group}
              onChange={(event) => setGroup(event.target.value)}
              aria-label="Emoji category"
              className="min-w-0 max-w-[70%] rounded-lg border border-[var(--border)] app-surface-elevated app-text-primary px-2 py-1.5 text-[12px]"
            >
              <option value="">All emojis</option>
              {groups.map(([label]) => <option key={label}>{label}</option>)}
            </select>
            <span className="app-text-meta text-[11px] whitespace-nowrap" aria-live="polite">{matching.length.toLocaleString()} emojis</span>
          </div>
        )}
      </div>

      {matching.length ? (
        <div
          ref={results}
          aria-label="Emoji results"
          tabIndex={0}
          onScroll={(event) => setFirstRow(Math.floor(event.currentTarget.scrollTop / rowHeight))}
          className="app-scrollbar overscroll-contain overflow-y-auto h-[min(38dvh,17.5rem)] px-2 pb-2"
        >
          <div className="relative" style={{ height: Math.ceil(matching.length / columns) * rowHeight }}>
            <div className="absolute inset-x-0 grid grid-cols-7" style={{ top: first * rowHeight }}>
              {matching.slice(first * columns, last * columns).map(([emoji, name]) => (
                <EmojiButton key={emoji} emoji={emoji} title={name} selected={selectedEmoji === emoji} onSelect={onSelect} />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <p className="px-4 pb-5 pt-1 text-center text-sm app-text-secondary">
          {loadingFailed ? 'Could not load emojis.' : groups ? 'No matching emojis.' : 'Loading emojis…'}
        </p>
      )}
    </>
  )
}

export default function ReactionPicker({ userId, selectedEmoji, onSelect, onClose }) {
  const turns = useBridgeStore((state) => state.turns)
  const ownerUid = useAuthStore((state) => state.status === 'signed-in' ? state.user?.uid : null)
  const contactUid = getSelectedContactUid(ownerUid)
  const scope = ownerUid ? `${ownerUid}:${contactUid || 'solo'}` : `demo:${userId}`
  const initialUsage = useMemo(() => ownerUid ? readWorkspaceReactionUsage(ownerUid, contactUid) : readDemoReactionUsage(userId), [ownerUid, contactUid, userId])
  const [loaded, setLoaded] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const popup = useRef(null)

  useEffect(() => {
    if (ownerUid) {
      return listenToReactionUsage(ownerUid, contactUid, (usage) => setLoaded({ scope, usage }))
    }
  }, [ownerUid, contactUid, scope])

  useEffect(() => {
    const previous = document.activeElement
    popup.current?.focus({ preventScroll: true })
    return () => {
      if (previous?.isConnected && document.activeElement === document.body) previous.focus({ preventScroll: true })
    }
  }, [])

  const favorites = useMemo(() => favoriteReactions(loaded?.scope === scope ? loaded.usage : initialUsage, turns, userId), [loaded, scope, initialUsage, turns, userId])

  const select = (emoji) => {
    onSelect(emoji)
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
              <button type="button" aria-label="Close emoji picker" className="h-8 w-8 rounded-full app-text-secondary hover:app-surface-secondary press-scale" onClick={onClose}>×</button>
            </div>
            <EmojiCatalog selectedEmoji={selectedEmoji} onSelect={select} />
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
