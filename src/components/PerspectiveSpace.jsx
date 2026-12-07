import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useHorizontalSwipe } from '../hooks/useHorizontalSwipe'
import { useThreadAnalysis } from '../hooks/useThreadAnalysis'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import MeaningPanel from './MeaningPanel'
import QuestionsPanel from './QuestionsPanel'
import PatternsPanel from './PatternsPanel'
import MemoryPanel from './MemoryPanel'
import FrameworksPanel from './FrameworksPanel'
import PersonAvatar from './PersonAvatar'

const subtabs = [
  { key: 'meaning', label: 'Meaning', icon: MeaningIcon, panel: MeaningPanel },
  { key: 'questions', label: 'Questions', icon: QuestionsIcon, panel: QuestionsPanel },
  { key: 'patterns', label: 'Patterns', icon: PatternsIcon, panel: PatternsPanel },
  { key: 'memory', label: 'Notes', icon: MemoryIcon, panel: MemoryPanel },
  { key: 'frameworks', label: 'Lenses', icon: FrameworksIcon, panel: FrameworksPanel },
]

export default function PerspectiveSpace() {
  const { turns, threads, selectedTurnId, selectedThreadId, participants, setView } = useBridgeStore()
  const [activeIndex, setActiveIndex] = useState(0)
  const { analyze } = useThreadAnalysis()
  const [analyzing, setAnalyzing] = useState(false)
  const tabStripRef = useRef(null)
  const trackRef = useRef(null)
  const dragOrigin = useRef({ offset: 0, width: 0 })

  const touchHandlers = useHorizontalSwipe({
    onDrag: (distance, starting) => {
      const track = trackRef.current
      if (!track) return
      if (starting) {
        const width = track.clientWidth
        const transform = getComputedStyle(track).transform
        const currentX = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m41
        // Take over from the visible position if the previous page is still settling.
        dragOrigin.current = { offset: currentX + activeIndex * width, width }
        track.setAttribute('data-dragging', '')
      }
      const { offset, width } = dragOrigin.current
      const atEdge = distance > 0 ? activeIndex === 0 : activeIndex === subtabs.length - 1
      const drag = atEdge ? Math.sign(distance) * Math.min(34, Math.abs(distance) * 0.3) : distance
      track.style.setProperty('--swipe-x', `${offset + Math.max(-width, Math.min(width, drag))}px`)
    },
    onDragEnd: () => {
      trackRef.current?.removeAttribute('data-dragging')
      trackRef.current?.style.removeProperty('--swipe-x')
    },
    onSwipe: (direction) => {
      const next = activeIndex + (direction === 'left' ? 1 : -1)
      if (next < 0) setView('talk')
      else if (next < subtabs.length) setActiveIndex(next)
    },
  })

  useLayoutEffect(() => {
    const strip = tabStripRef.current
    const tab = strip?.children[activeIndex]
    if (!tab) return
    const left = strip.scrollLeft
    const right = left + strip.clientWidth
    const tabRight = tab.offsetLeft + tab.offsetWidth
    const offset = tab.offsetLeft < left ? tab.offsetLeft - left : Math.max(0, tabRight - right)
    strip.scrollTo({
      left: left + offset,
      behavior: offset && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto',
    })
  }, [activeIndex])

  const selectedTurn = turns.find((t) => t.id === selectedTurnId)
  const selectedThread = threads.find((t) => t.id === selectedThreadId)
  const threadForTurn = selectedTurn ? threads.find((t) => t.id === selectedTurn.threadId) : selectedThread
  const threadId = threadForTurn?.id
  const threadTurns = useMemo(
    () => threadId == null ? [] : sortByCreatedAt(turns.filter((t) => t.threadId === threadId)),
    [turns, threadId],
  )

  useEffect(() => {
    if (!threadForTurn || threadTurns.length === 0) return
    if (threadForTurn.analysis && threadForTurn.lastAnalyzedAt) return
    setAnalyzing(true)
    analyze(threadForTurn).finally(() => setAnalyzing(false))
  }, [threadForTurn, threadTurns.length, analyze])

  const handleAnalyzeThread = async () => {
    if (!threadForTurn || threadTurns.length === 0) return
    setAnalyzing(true)
    await analyze(threadForTurn)
    setAnalyzing(false)
  }

  const turnUser = selectedTurn ? participants.find((p) => p.id === selectedTurn.user) : null
  const threadAnalysis = threadForTurn?.analysis

  return (
    <div {...touchHandlers} className="h-full flex touch-pan-y flex-col overflow-hidden app-surface-elevated">
      <div className="flex-shrink-0 px-4 py-3 border-b border-[var(--border)] app-surface-glass-strong">
        {/* Thread context */}
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-full app-surface-secondary border border-[var(--border)] flex items-center justify-center text-xs font-semibold app-text-primary">
            #
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold app-text-primary truncate">{threadForTurn?.name || 'Thread'}</div>
            <div className="text-[11px] app-text-meta">{threadTurns.length} message{threadTurns.length !== 1 ? 's' : ''}</div>
          </div>
          <button
            onClick={handleAnalyzeThread}
            disabled={analyzing || !threadForTurn || threadTurns.length === 0}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[var(--border-ai)] app-surface-ai app-text-ai hover:opacity-80 transition-opacity press-scale disabled:opacity-40 flex-shrink-0"
          >
            {analyzing ? (
              <span className="w-3 h-3 border-2 border-current/30 border-t-current rounded-full animate-spin" />
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v18"/><path d="M3 12h18"/></svg>
            )}
            <span>{analyzing ? 'Reading…' : 'Analyze thread'}</span>
          </button>
        </div>

        {threadAnalysis ? (
          <div className="space-y-2">
            {threadAnalysis.summary && (
              <div className="text-[13px] sm:text-[14px] app-text-secondary leading-snug">
                {threadAnalysis.summary}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {threadAnalysis.openNeed && (
                <span className="px-2 py-1 rounded-lg text-[11px] app-surface-ai app-text-ai border border-[var(--border-ai)]">
                  Need: {threadAnalysis.openNeed}
                </span>
              )}
              {threadAnalysis.pattern && (
                <span className="px-2 py-1 rounded-lg text-[11px] app-surface-secondary border border-[var(--border)] app-text-secondary">
                  Pattern: {threadAnalysis.pattern}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="text-[13px] app-text-secondary">
            {analyzing ? 'Reading the thread…' : 'Thread perspective will appear here.'}
          </div>
        )}

        {/* Selected turn */}
        {selectedTurn && (
          <div className="mt-3 pt-3 border-t border-[var(--border)]">
            <div className="flex items-center gap-2 mb-1.5">
              <PersonAvatar uid={selectedTurn.user} initial={turnUser?.initial} className="w-6 h-6 app-surface-secondary border border-[var(--border)] text-[11px] font-semibold app-text-primary" />
              <div className="text-[12px] font-medium app-text-primary">{turnUser?.name || 'Unknown'}</div>
              <div className="text-[11px] app-text-meta">· selected message</div>
            </div>
            <div className="text-[13px] app-text-secondary leading-snug line-clamp-3">
              “{selectedTurn.text}”
            </div>
          </div>
        )}
      </div>

      <div className="flex-shrink-0 px-3 py-2 border-b border-[var(--border)]">
        <div ref={tabStripRef} className="relative flex touch-pan-y gap-1.5 overflow-x-auto app-scrollbar pb-0.5">
          {subtabs.map((sub, index) => {
            const Icon = sub.icon
            const active = activeIndex === index
            return (
              <button
                key={sub.key}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-pressed={active}
                className={`flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-medium whitespace-nowrap transition-colors press-scale ${
                  active
                    ? 'app-surface-ai app-text-ai border-[var(--border-ai)] app-shadow-sm'
                    : 'border-transparent app-text-secondary hover:app-text-primary hover:app-surface-secondary'
                }`}
              >
                <Icon width="13" height="13" />
                {sub.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <div ref={trackRef} className="perspective-pages flex h-full w-full" style={{ '--perspective-page-x': `${-activeIndex * 100}%` }}>
          {subtabs.map(({ key, panel: Panel }, index) => (
            <div
              key={key}
              inert={index === activeIndex ? undefined : ''}
              aria-hidden={index !== activeIndex}
              className="min-w-0 w-full shrink-0 overflow-y-auto touch-pan-y app-scrollbar p-4 sm:p-5"
            >
              {selectedTurn ? <Panel turn={selectedTurn} /> : (
                <EmptyPerspective message="Tap a message in Talk to see its perspective alongside the thread context." />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function EmptyPerspective({ message }) {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10">
      <div className="w-12 h-12 rounded-full app-surface-secondary border border-[var(--border)] flex items-center justify-center mb-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-text-secondary">
          <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
        </svg>
      </div>
      <div className="text-[15px] font-semibold app-text-primary">No message selected</div>
      <div className="text-[13px] app-text-secondary mt-1">{message}</div>
    </div>
  )
}

function MeaningIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg> }
function QuestionsIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg> }
function PatternsIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg> }
function MemoryIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> }
function FrameworksIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg> }
