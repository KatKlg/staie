import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { groupEmojiTones } from '../lib/emojiCatalog'
import EmojiButton from './EmojiButton'

const categoryIconPaths = {
  'Smileys & Emotion': 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM8 14s1.5 2 4 2 4-2 4-2M9 10h.01M15 10h.01',
  'People & Body': 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2',
  Component: 'm12 2 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 17l9 5 9-5',
  'Animals & Nature': 'M4 13c0-6 7-10 16-9 1 9-3 16-9 16-4 0-7-3-7-7ZM3 21l11-11',
  'Food & Drink': 'M3 3v6a3 3 0 0 0 6 0V3M6 3v18M20 3c-3 1-5 4-5 8v3h5m0-11v18',
  'Travel & Places': 'M3 17v3m18-3v3M5 11l2-6h10l2 6M5 11h14a2 2 0 0 1 2 2v4H3v-4a2 2 0 0 1 2-2Zm2 3h.01M17 14h.01',
  Activities: 'M8 3h8v6a4 4 0 0 1-8 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v6m-4 2h8',
  Objects: 'M9 18h6m-5 4h4m-5-7a6 6 0 1 1 6 0v3H9v-3Z',
  Symbols: 'M4 9h16M4 15h16M10 3 8 21m8-18-2 18',
  Flags: 'M5 22V3c5-4 9 4 14 0v12c-5 4-9-4-14 0',
}
const columns = 7
const rowHeight = 42
const overscan = 3

export default function EmojiCatalog({ selectedEmoji, tones, onSelect }) {
  const [groups, setGroups] = useState(null)
  const [loadingFailed, setLoadingFailed] = useState(false)
  const [group, setGroup] = useState(0)
  const [query, setQuery] = useState('')
  const [firstRow, setFirstRow] = useState(0)
  const [variantBase, setVariantBase] = useState(null)
  const results = useRef(null)
  const variantTrigger = useRef(null)
  const variantBack = useRef(null)
  const search = query.trim().toLowerCase()

  useEffect(() => {
    let active = true
    import('../data/emoji18.js').then(({ default: catalog }) => {
      if (active) setGroups(groupEmojiTones(catalog))
    }).catch(() => {
      if (active) setLoadingFailed(true)
    })
    return () => { active = false }
  }, [])

  const matching = useMemo(() => {
    if (!groups) return []
    if (!search) return groups[group][1]
    const matches = ({ emoji, name }) => emoji.includes(search) || name.toLowerCase().includes(search)
    return groups.flatMap(([, entries]) => entries.filter((entry) => matches(entry) || entry.tones.some(matches)))
  }, [group, groups, search])

  useLayoutEffect(() => {
    if (results.current) results.current.scrollTop = 0
    setFirstRow(0)
  }, [group, search])

  useLayoutEffect(() => {
    if (variantBase) variantBack.current?.focus({ preventScroll: true })
    else variantTrigger.current?.focus({ preventScroll: true })
  }, [variantBase])

  const selectGroup = (index) => {
    setGroup(index)
    setQuery('')
  }

  const showVariants = (entry, trigger) => {
    variantTrigger.current = trigger
    setVariantBase(entry)
  }

  const first = Math.max(0, firstRow - overscan)
  // Keep the rows around the viewport mounted for fast swipes.
  const last = firstRow + 7 + overscan

  return (
    <div
      className="relative"
      onKeyDown={(event) => {
        if (variantBase && event.key === 'Escape') {
          event.stopPropagation()
          setVariantBase(null)
        }
      }}
    >
      <div inert={variantBase ? '' : undefined} aria-hidden={variantBase ? true : undefined}>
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
            <div
              role="tablist"
              aria-label="Emoji categories"
              className="flex items-center justify-between gap-0.5"
              onKeyDown={(event) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                event.preventDefault()
                const count = groups.length
                const next = {
                  ArrowLeft: (group + count - 1) % count,
                  ArrowRight: (group + 1) % count,
                  Home: 0,
                  End: count - 1,
                }[event.key]
                selectGroup(next)
                event.currentTarget.children[next]?.focus()
              }}
            >
              {groups.map(([label], index) => (
                <button
                  type="button"
                  role="tab"
                  key={label}
                  id={`emoji-category-${index}`}
                  aria-label={label}
                  aria-controls={search ? undefined : 'emoji-category-panel'}
                  aria-selected={group === index && !search}
                  tabIndex={group === index ? 0 : -1}
                  title={label}
                  onClick={() => selectGroup(index)}
                  className={`flex h-8 min-w-0 flex-1 items-center justify-center rounded-lg press-scale ${
                    group === index && !search ? 'app-accent-light app-text-primary' : 'app-text-secondary hover:app-surface-secondary'
                  }`}
                >
                  <svg aria-hidden="true" focusable="false" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d={categoryIconPaths[label]} />
                  </svg>
                </button>
              ))}
            </div>
          )}
        </div>

        {matching.length ? (
          <div
            ref={results}
            id="emoji-category-panel"
            role={search ? 'region' : 'tabpanel'}
            aria-label={search ? 'Emoji search results' : undefined}
            aria-labelledby={search ? undefined : `emoji-category-${group}`}
            tabIndex={0}
            onScroll={(event) => setFirstRow(Math.floor(event.currentTarget.scrollTop / rowHeight))}
            className="app-scrollbar overscroll-contain overflow-y-auto h-[min(38dvh,17.5rem)] px-2 pb-2"
          >
            <div className="relative" style={{ height: Math.ceil(matching.length / columns) * rowHeight }}>
              <div className="absolute inset-x-0 grid grid-cols-7" style={{ top: first * rowHeight }}>
                {matching.slice(first * columns, last * columns).map((entry) => {
                  const preferred = entry.tones.find(({ emoji }) => emoji === tones[entry.emoji]) || entry
                  const hasTones = entry.tones.length > 0
                  return (
                    <div className="relative min-w-0" key={entry.emoji}>
                      <EmojiButton
                        emoji={preferred.emoji}
                        title={preferred.name}
                        selected={selectedEmoji === preferred.emoji}
                        onSelect={onSelect}
                        onHold={hasTones ? (trigger) => showVariants(entry, trigger) : undefined}
                      />
                      {hasTones && (
                        <button
                          type="button"
                          aria-label={`Skin tones for ${entry.name}`}
                          aria-haspopup="true"
                          onClick={(event) => showVariants(entry, event.currentTarget)}
                          className="absolute bottom-0 right-0 flex h-4 w-4 items-end justify-end rounded p-1 app-text-secondary"
                        >
                          <span aria-hidden="true" className="h-0 w-0 border-b-[5px] border-l-[5px] border-b-current border-l-transparent" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <p className="px-4 pb-5 pt-1 text-center text-sm app-text-secondary">
            {loadingFailed ? 'Could not load emojis.' : groups ? 'No matching emojis.' : 'Loading emojis…'}
          </p>
        )}
      </div>

      {variantBase && (
        <div className="absolute inset-0 grid place-items-center rounded-b-[var(--radius)] bg-black/35 px-3 py-2">
          <div
            role="group"
            aria-label={`Skin tones for ${variantBase.name}`}
            className="flex max-h-full min-h-0 w-full flex-col gap-1 rounded-xl border border-[var(--border-strong)] app-surface-popover app-shadow-xl p-1.5"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                ref={variantBack}
                aria-label="Back to emoji categories"
                onClick={() => setVariantBase(null)}
                className="h-8 w-8 shrink-0 rounded-full app-text-secondary hover:app-surface-secondary press-scale"
              >←</button>
              <span className="text-sm font-semibold app-text-primary">{variantBase.name}</span>
            </div>
            <div className={`app-scrollbar grid overflow-y-auto overscroll-contain ${variantBase.tones.length === 5 ? 'grid-cols-6' : 'grid-cols-7'}`}>
              {[variantBase, ...variantBase.tones].map(({ emoji, name }) => (
                <EmojiButton
                  key={emoji}
                  emoji={emoji}
                  title={emoji === variantBase.emoji ? `${name}, default skin tone` : name}
                  selected={emoji === (tones[variantBase.emoji] || variantBase.emoji)}
                  onSelect={() => onSelect(emoji, variantBase.emoji)}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
