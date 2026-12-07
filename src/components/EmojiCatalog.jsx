import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { groupEmojiTones } from '../lib/emojiCatalog'
import EmojiButton from './EmojiButton'

const categoryIcons = {
  'Smileys & Emotion': '😀',
  'People & Body': '👋',
  Component: '🎨',
  'Animals & Nature': '🐱',
  'Food & Drink': '🍎',
  'Travel & Places': '🚗',
  Activities: '⚽',
  Objects: '💡',
  Symbols: '💟',
  Flags: '🏁',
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
                  className={`flex h-8 min-w-0 flex-1 items-center justify-center rounded-lg text-sm leading-none press-scale ${
                    group === index && !search ? 'app-accent-light' : 'hover:app-surface-secondary'
                  }`}
                >
                  {categoryIcons[label]}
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
