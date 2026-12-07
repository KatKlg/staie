import { useEffect, useRef } from 'react'
import EmojiGlyph from './EmojiGlyph'

const emojiFont = { fontFamily: '"Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", emoji, sans-serif' }

export default function EmojiButton({ emoji, title, selected, onSelect, onHold, compact = false }) {
  const timer = useRef()
  const start = useRef()
  const held = useRef(false)

  const clearHold = () => {
    clearTimeout(timer.current)
    start.current = null
  }
  useEffect(() => clearHold, [])

  return (
    <button
      type="button"
      data-emoji={emoji}
      aria-label={title || emoji}
      aria-pressed={selected}
      title={title}
      onPointerDown={(event) => {
        held.current = false
        if (!onHold || !event.isPrimary || event.button !== 0) return
        const button = event.currentTarget
        start.current = { x: event.clientX, y: event.clientY }
        timer.current = setTimeout(() => {
          held.current = true
          onHold(button)
        }, 450)
      }}
      onPointerMove={(event) => {
        if (start.current && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > 8) clearHold()
      }}
      onPointerUp={clearHold}
      onPointerCancel={clearHold}
      onPointerLeave={clearHold}
      onContextMenu={onHold ? (event) => event.preventDefault() : undefined}
      onClick={(event) => {
        if (!held.current || event.detail === 0) onSelect(emoji)
        held.current = false
      }}
      className={`flex w-full min-w-0 items-center justify-center rounded-full text-[23px] leading-none press-scale select-none [touch-action:pan-y] [-webkit-touch-callout:none] ${
        compact ? 'aspect-square' : 'h-[42px]'
      } ${selected ? 'app-accent-light' : 'app-text-primary hover:app-surface-secondary'}`}
      style={emojiFont}
    >
      <EmojiGlyph emoji={emoji} />
    </button>
  )
}
