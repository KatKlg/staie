import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useTurnAnalysis } from '../hooks/useTurnAnalysis'
import { useHorizontalSwipe } from '../hooks/useHorizontalSwipe'
import VoiceNotePlayer from './VoiceNotePlayer'
import PersonAvatar from './PersonAvatar'
import ReplyQuote from './ReplyQuote'

const REPHRASE_OPTIONS = [
  'Keep my tone',
  'Make my need clearer',
  'Make it softer',
  'Make it shorter',
  'Make it more direct',
]

const REACTION_EMOJIS = ['❤️', '👍', '😂', '😮', '😢', '🙏', '🔥', '👏']

export default function MessageBubble({ turn, isOwn, isFirstInGroup, isLastInGroup, isLastInThread, seen, onReply, replyTarget, onJumpToReply }) {
  const participants = useBridgeStore((s) => s.participants)
  const selectedTurnId = useBridgeStore((s) => s.selectedTurnId)
  const selectTurn = useBridgeStore((s) => s.selectTurn)
  const setSpace = useBridgeStore((s) => s.setSpace)
  const setView = useBridgeStore((s) => s.setView)
  const setInput = useBridgeStore((s) => s.setInput)
  const surfaceEditTurn = useBridgeStore((s) => s.surfaceEditTurn)
  const rephraseTurn = useBridgeStore((s) => s.rephraseTurn)
  const sharedNotes = useBridgeStore((s) => s.sharedNotes)
  const toggleReaction = useBridgeStore((s) => s.toggleReaction)
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const selectionMode = useBridgeStore((s) => s.selectionMode)
  const selectedTurnIds = useBridgeStore((s) => s.selectedTurnIds)
  const toggleTurnSelection = useBridgeStore((s) => s.toggleTurnSelection)
  const enterSelectionMode = useBridgeStore((s) => s.enterSelectionMode)
  const { analyze } = useTurnAnalysis()
  const deleteTurn = useBridgeStore((s) => s.deleteTurn)
  const removeMediaFromTurn = useBridgeStore((s) => s.removeMediaFromTurn)
  const isSelected = turn.id === selectedTurnId
  const isSelectionActive = selectionMode
  const isChecked = selectedTurnIds.includes(turn.id)
  const user = participants.find((p) => p.id === turn.user) || { name: 'Unknown', initial: '?' }
  const isMedia = turn.kind === 'image' || turn.kind === 'video'

  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(turn.text)
  const [rephraseOpen, setRephraseOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 })
  const [imageOpen, setImageOpen] = useState(false)
  const [reactionOpen, setReactionOpen] = useState(false)
  const [showTranscript, setShowTranscript] = useState(false)

  const swipeRef = useRef(null)

  const buildContext = () => ({
    sharedNotes: sharedNotes.filter((c) => c.agreed).map((c) => c.text),
    learnings: useBridgeStore.getState().learnings.map((d) => d.text),
  })

  const saveSurfaceEdit = async () => {
    if (!editText.trim() || editText.trim() === turn.text) {
      setEditing(false)
      return
    }
    surfaceEditTurn(turn.id, editText.trim())
    const revisedTurn = useBridgeStore.getState().turns.find((t) => t.id === turn.id)
    if (revisedTurn) {
      try {
        await analyze(revisedTurn, buildContext())
      } catch (err) {
        console.error('Edit re-analysis failed:', err)
      }
    }
    setEditing(false)
  }

  const saveMeaningEdit = async (optionLabel) => {
    rephraseTurn(turn.id, optionLabel)
    const revisedTurn = useBridgeStore.getState().turns.find((t) => t.id === turn.id)
    if (revisedTurn) {
      try {
        await analyze(revisedTurn, buildContext())
      } catch (err) {
        console.error('Rephrase re-analysis failed:', err)
      }
    }
    setRephraseOpen(false)
  }

  const openPerspective = () => {
    selectTurn(turn.id)
    setView('perspective')
  }

  const touchHandlers = useHorizontalSwipe({
    enabled: !isSelectionActive && !editing && !menuOpen && !rephraseOpen && !imageOpen,
    onDrag: (distance) => {
      const row = swipeRef.current
      if (!row) return
      row.style.setProperty('--swipe-x', `${Math.max(-76, Math.min(76, distance))}px`)
      row.setAttribute('data-dragging', '')
    },
    onDragEnd: () => {
      swipeRef.current?.removeAttribute('data-dragging')
      swipeRef.current?.style.removeProperty('--swipe-x')
    },
    onSwipe: (direction) => direction === 'left' ? openPerspective() : onReply(turn),
    onLongPress: (position) => {
      setMenuPos(position)
      setMenuOpen(true)
    },
  })

  const useInReply = (text) => {
    const separator = ''
    setInput((prev) => `${prev.trim()}${separator}${text} `.trimStart())
    setMenuOpen(false)
  }

  const handleContextMenu = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setMenuPos({ x: e.clientX, y: e.clientY })
    setMenuOpen(true)
  }

  const handleMouseDown = (e) => {
    if (e.button === 2) {
      handleContextMenu(e)
    }
  }

  const closeMenu = () => setMenuOpen(false)

  const renderContent = () => {
    if (turn.kind === 'voice' && turn.mediaUrl) {
      const transcript = turn.transcript || turn.text
      const transcribing = !turn.transcript || turn.transcript === '[Voice note · transcribing…]'
      return (
        <div className="space-y-2 min-w-[220px] max-w-[300px]">
          <VoiceNotePlayer src={turn.mediaUrl} peaks={turn.peaks} durationSeconds={turn.durationSeconds} />
          {transcribing ? (
            <div className="text-[12px] opacity-60 italic flex items-center gap-1.5">
              <VoiceIcon />
              Transcribing…
            </div>
          ) : transcript && transcript !== '[Voice note]' ? (
            <div>
              <button
                onClick={(e) => { e.stopPropagation(); setShowTranscript((v) => !v) }}
                className="flex items-center gap-1 text-[12px] font-medium opacity-70 hover:opacity-100 transition-opacity"
              >
                <svg
                  width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  className={`transition-transform ${showTranscript ? 'rotate-90' : ''}`}
                >
                  <path d="M9 6l6 6-6 6"/>
                </svg>
                Transcript
              </button>
              {showTranscript && (
                <div className="text-[13px] opacity-80 italic mt-1.5 leading-snug">{transcript}</div>
              )}
            </div>
          ) : null}
        </div>
      )
    }
    if (turn.kind === 'video' && turn.mediaUrl) {
      return (
        <div className="space-y-2">
          <button
            data-swipe-surface
            onClick={(e) => { e.stopPropagation(); setImageOpen(true) }}
            className="block rounded-[18px] overflow-hidden app-shadow hover:opacity-95 transition-opacity"
          >
            <video
              src={turn.mediaUrl}
              muted
              loop
              playsInline
              autoPlay
              className="max-w-[260px] max-h-[320px] w-full h-auto object-cover"
            />
          </button>
          {turn.text && turn.text !== '[Video]' && turn.text !== '[Video] ' && (
            <div className="text-[14px] leading-snug">{turn.text.replace(/^\[Video\]\s?/, '')}</div>
          )}
        </div>
      )
    }
    if (turn.kind === 'image' && turn.mediaUrl) {
      return (
        <div className="space-y-2">
          <button
            data-swipe-surface
            onClick={(e) => { e.stopPropagation(); setImageOpen(true) }}
            className="block rounded-[18px] overflow-hidden app-shadow hover:opacity-95 transition-opacity"
          >
            <img
              src={turn.mediaUrl}
              alt="Shared"
              className="max-w-[260px] max-h-[320px] w-full h-auto object-cover"
              loading="lazy"
            />
          </button>
          {turn.text && turn.text !== '[Photo]' && turn.text !== '[Photo] ' && (
            <div className="text-[14px] leading-snug">{turn.text.replace(/^\[Photo\]\s?/, '')}</div>
          )}
        </div>
      )
    }
    return <div className="whitespace-pre-wrap leading-snug text-[15px]">{turn.text}</div>
  }

  const status = isOwn ? (seen ? 'read' : 'delivered') : null
  const bubblePadding = turn.kind === 'image' || turn.kind === 'video' ? 'p-1' : 'px-4 py-3'

  return (
    <div
      ref={swipeRef}
      data-turn-id={turn.id}
      data-room-swipe-exclude
      {...touchHandlers}
      className={`message-swipe group flex gap-3 sm:gap-4 ${isOwn ? 'flex-row-reverse' : ''}`}
    >
      {!isOwn && (
        <PersonAvatar
          uid={isFirstInGroup ? turn.user : null}
          initial={user.initial}
          className={`w-9 h-9 app-surface-elevated border border-[var(--border)] text-sm font-semibold app-text-primary app-shadow-sm ${isFirstInGroup ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} gap-1.5 flex-1 min-w-0`}>
        {!isOwn && isFirstInGroup && !isSelectionActive && (
          <div className="text-[12px] font-medium app-text-secondary ml-1">{user.name}</div>
        )}

        <div
          onClick={() => isSelectionActive ? toggleTurnSelection(turn.id) : selectTurn(turn.id)}
          onContextMenu={isSelectionActive ? undefined : handleContextMenu}
          onMouseDown={isSelectionActive ? undefined : handleMouseDown}
          className={`relative max-w-[85%] sm:max-w-[78%] text-[15px] leading-snug cursor-pointer transition-all duration-200 select-none message-pop ${isSelectionActive ? 'hover:scale-[1.01]' : 'hover-lift'} ${bubblePadding} ${
            isOwn
              ? 'app-bubble-own rounded-[26px] rounded-br-[10px] ml-auto app-shadow'
              : 'app-bubble-other rounded-[20px] rounded-bl-[8px] app-shadow'
          } ${isSelected ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)]' : ''} ${isSelectionActive && isChecked ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)]' : ''}`}
        >
          {isSelectionActive && (
            <span className={`absolute -top-1.5 ${isOwn ? '-right-1.5' : '-left-1.5'} w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-bold z-10 ${
              isChecked
                ? 'app-accent-bg border-[var(--accent)]'
                : 'app-surface-elevated border-[var(--border)] app-text-secondary'
            }`}>
              {isChecked && '✓'}
            </span>
          )}

          {editing ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="w-full min-h-[60px] px-3 py-2 rounded-xl border app-border bg-transparent app-text-primary text-[15px] leading-relaxed outline-none focus:border-[var(--accent)] resize-none"
                autoFocus
              />
              <div className="flex items-center gap-2">
                <button onClick={saveSurfaceEdit} className="px-4 py-1.5 rounded-full app-accent-bg text-xs font-medium hover:app-accent-hover-bg transition-colors press-scale">Save</button>
                <button onClick={() => { setEditing(false); setEditText(turn.text) }} className="px-3 py-1.5 rounded-full text-xs app-text-secondary hover:app-text-primary transition-colors press-scale">Cancel</button>
              </div>
            </div>
          ) : (
            <>
              {turn.replyToId != null && <ReplyQuote target={replyTarget} onJump={onJumpToReply} />}
              {renderContent()}
              <span className="inline-block w-14 h-3" aria-hidden="true" />
            </>
          )}

          {!editing && (
            <div className={`absolute bottom-1.5 right-2.5 flex items-center gap-1 text-[11px] ${isOwn ? 'app-on-accent-70' : 'app-text-meta'}`}>
              <span>{turn.time}</span>
              {status && <StatusIcon status={status} isOwn={isOwn} />}
            </div>
          )}
        </div>

        {!editing && !isSelectionActive && (
          <div className="flex flex-wrap items-center gap-1 px-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <ActionButton
              onClick={(e) => { e.stopPropagation(); onReply(turn) }}
              label="Reply"
              icon={<ContinueIcon />}
            />
            <ActionButton
              onClick={(e) => { e.stopPropagation(); openPerspective() }}
              label="Perspective"
              icon={<PerspectiveIcon />}
            />
            <div className="relative">
              <ActionButton
                onClick={(e) => { e.stopPropagation(); setReactionOpen(!reactionOpen) }}
                label="React"
                icon={<ReactIcon />}
              />
              {reactionOpen && (
                <div className="absolute z-20 bottom-full mb-1 left-0 flex items-center gap-0.5 px-2 py-1.5 rounded-full app-surface-elevated border border-[var(--border)] app-shadow-xl float-up">
                  {REACTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={(e) => { e.stopPropagation(); toggleReaction(turn.id, currentUserId, emoji); setReactionOpen(false) }}
                      className="text-lg hover:scale-125 transition-transform press-scale w-7 h-7 flex items-center justify-center"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {isOwn && (
              <>
                <ActionButton
                  onClick={(e) => { e.stopPropagation(); setRephraseOpen(true); selectTurn(turn.id) }}
                  label="Rephrase"
                  icon={<RephraseIcon />}
                />
                <ActionButton
                  onClick={(e) => { e.stopPropagation(); setEditing(true); setEditText(turn.text); selectTurn(turn.id) }}
                  label="Edit"
                  icon={<EditIcon />}
                />
                {isMedia && (
                  <IconActionButton
                    onClick={(e) => { e.stopPropagation(); removeMediaFromTurn(turn.id) }}
                    label="Remove photo"
                    icon={<ImageOffIcon />}
                  />
                )}
                <IconActionButton
                  onClick={(e) => { e.stopPropagation(); deleteTurn(turn.id) }}
                  label="Delete"
                  icon={<TrashIcon />}
                  danger
                />
              </>
            )}
          </div>
        )}

        <ReactionsDisplay reactions={turn.reactions || {}} isOwn={isOwn} />

        {rephraseOpen && (
          <div className="mt-1 max-w-[85%] sm:max-w-[78%] rounded-[var(--radius)] border border-[var(--border)] app-surface-elevated p-4 app-shadow-lg float-up">
            <div className="text-[13px] font-medium app-text-primary mb-3">Rephrase · keep your meaning</div>
            <div className="flex flex-wrap gap-2">
              {REPHRASE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  onClick={() => saveMeaningEdit(opt)}
                  className="px-3 py-1.5 rounded-full text-[12px] font-medium border border-[var(--border)] app-surface-secondary hover:app-surface-tertiary app-text-primary transition-colors press-scale"
                >
                  {opt}
                </button>
              ))}
            </div>
            <button onClick={() => setRephraseOpen(false)} className="mt-3 text-[12px] app-text-secondary hover:app-text-primary transition-colors press-scale">Cancel</button>
          </div>
        )}
      </div>

      {menuOpen && createPortal(
        <ContextMenu
          x={menuPos.x}
          y={menuPos.y}
          isOwn={isOwn}
          turn={turn}
          currentUserId={currentUserId}
          onClose={closeMenu}
          onEdit={() => { setEditing(true); setEditText(turn.text); selectTurn(turn.id); closeMenu() }}
          onReply={() => { onReply(turn); closeMenu() }}
          onRephrase={() => { setRephraseOpen(true); selectTurn(turn.id); closeMenu() }}
          onPerspective={() => { openPerspective(); closeMenu() }}
          onCopy={() => { navigator.clipboard.writeText(turn.text); closeMenu() }}
          onToggleReaction={toggleReaction}
          onUseInReply={useInReply}
          onDelete={() => { deleteTurn(turn.id); closeMenu() }}
          onRemoveMedia={() => { removeMediaFromTurn(turn.id); closeMenu() }}
          onEnterSelection={() => { enterSelectionMode(); toggleTurnSelection(turn.id); closeMenu() }}
        />,
        document.body
      )}

      {imageOpen && (
        <MediaLightbox kind={turn.kind} src={turn.mediaUrl} onClose={() => setImageOpen(false)} />
      )}
    </div>
  )
}

function MediaLightbox({ kind, src, onClose }) {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {kind === 'video' ? (
        <video
          src={src}
          controls
          autoPlay
          loop
          playsInline
          className="max-w-full max-h-full rounded-2xl app-shadow-lg"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <img
          src={src}
          alt="Shared full size"
          className="max-w-full max-h-full rounded-2xl app-shadow-lg"
          onClick={(e) => e.stopPropagation()}
        />
      )}
    </div>
  )
}

function ContextMenu({ x, y, isOwn, turn, currentUserId, onClose, onEdit, onReply, onRephrase, onPerspective, onCopy, onToggleReaction, onUseInReply, onDelete, onRemoveMedia, onEnterSelection }) {
  const menuRef = useRef(null)
  const analysis = turn?.analysis
  // Phone: the menu becomes a bottom sheet. Anything else keeps the
  // floating popover anchored to the press point.
  const isPhone = typeof window !== 'undefined' && window.innerWidth < 640

  const suggestions = []
  if (analysis?.neutralTranslation) {
    suggestions.push({ label: 'Possible reading', text: analysis.neutralTranslation })
  }
  if (Array.isArray(analysis?.suggestions) && analysis.suggestions.length > 0) {
    suggestions.push({ label: 'Try this', text: analysis.suggestions[0] })
  }
  if (Array.isArray(analysis?.curiosityQuestions) && analysis.curiosityQuestions.length > 0) {
    suggestions.push({ label: 'You could ask', text: analysis.curiosityQuestions[0] })
  }

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose()
      }
    }
    const handleScroll = (e) => {
      // Sheet content must be scrollable without dismissing itself.
      if (menuRef.current && menuRef.current.contains(e.target)) return
      onClose()
    }
    document.addEventListener('click', handleClick)
    document.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('click', handleClick)
      document.removeEventListener('scroll', handleScroll, true)
    }
  }, [onClose])

  const maxX = window.innerWidth - 260
  const maxY = window.innerHeight - 420
  const left = Math.min(Math.max(x - 130, 8), maxX)
  const top = Math.min(Math.max(y - 60, 8), maxY)

  const content = (
    <>
      {/* Header */}
      <div className="px-3 py-2 border-b border-[var(--border)]">
        <div className="flex items-center gap-2 text-[11px] app-text-meta font-medium uppercase tracking-wide">
          <div className="w-5 h-5 rounded-full app-surface-ai app-text-ai flex items-center justify-center">
            <AIIcon />
          </div>
          staie Assistant
        </div>
      </div>

      {/* AI suggestions */}
      {suggestions.length > 0 && (
        <div className="px-3 py-2 space-y-2 border-b border-[var(--border)]">
          {suggestions.map((s, i) => (
            <div key={i} className="rounded-xl border border-[var(--border-ai)] app-surface-ai p-2.5">
              <div className="text-[10px] app-text-ai uppercase tracking-wide mb-1">{s.label}</div>
              <div className="text-[12px] app-text-primary leading-snug line-clamp-3 mb-2">{s.text}</div>
              <button
                onClick={() => onUseInReply(s.text)}
                className="text-[11px] font-medium app-text-ai hover:opacity-80 transition-opacity flex items-center gap-1"
              >
                Use in reply
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* React */}
      <div className="px-3 py-2 border-b border-[var(--border)]">
        <div className="text-[10px] app-text-meta uppercase tracking-wide mb-1.5">React</div>
        <div className="flex items-center gap-0.5">
          {REACTION_EMOJIS.slice(0, 6).map((emoji) => (
            <button
              key={emoji}
              onClick={() => { onToggleReaction(turn.id, currentUserId, emoji); onClose() }}
              className="text-lg hover:app-surface-secondary rounded-full w-8 h-8 flex items-center justify-center transition-transform press-scale"
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="px-2 py-1.5">
        <div className="text-[10px] app-text-meta uppercase tracking-wide mb-1 px-1">Actions</div>
        <MenuItem onClick={onPerspective} icon={<AIIcon />} label="Get perspective" />
        <MenuItem onClick={onReply} icon={<ContinueIcon />} label="Reply" />
        <MenuItem onClick={onEnterSelection} icon={<CheckIcon />} label="Select messages" />
        {isOwn && (
          <>
            <MenuItem onClick={onEdit} icon={<EditIcon />} label="Edit" />
            <MenuItem onClick={onRephrase} icon={<RephraseIcon />} label="Rephrase" />
            {turn.mediaUrl && <MenuItem onClick={onRemoveMedia} icon={<ImageOffIcon />} label="Remove photo" />}
            <MenuItem onClick={onDelete} icon={<TrashIcon />} label="Delete" danger />
          </>
        )}
        <MenuItem onClick={onCopy} icon={<CopyIcon />} label="Copy text" />
      </div>
    </>
  )

  if (isPhone) {
    return (
      <div className="fixed inset-0 z-50">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div
          ref={menuRef}
          className="absolute bottom-0 left-0 right-0 max-h-[75dvh] overflow-y-auto app-scrollbar rounded-t-[var(--radius-lg)] border-t border-[var(--border)] app-surface-elevated app-shadow-xl py-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] float-up"
        >
          <div className="w-10 h-1 rounded-full bg-[var(--border)] mx-auto mb-1" />
          {content}
        </div>
      </div>
    )
  }

  return (
    <div
      ref={menuRef}
      className="fixed z-50 w-60 rounded-[var(--radius)] border border-[var(--border)] app-surface-elevated app-shadow-xl py-2 overflow-hidden float-up"
      style={{ left, top }}
    >
      {content}
    </div>
  )
}

function MenuItem({ onClick, icon, label, danger }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] hover:app-surface-secondary transition-colors text-left press-scale ${
        danger ? 'text-rose-500' : 'app-text-primary'
      }`}
    >
      <span className={`w-4 h-4 flex items-center justify-center ${danger ? 'text-rose-500' : 'app-text-secondary'}`}>{icon}</span>
      <span>{label}</span>
    </button>
  )
}

function ActionButton({ onClick, label, icon }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1 text-[11px] app-text-meta hover:app-text-primary px-2.5 py-1.5 rounded-full hover:app-surface-secondary transition-colors press-scale"
    >
      {icon}
      {label}
    </button>
  )
}

function IconActionButton({ onClick, icon, label, danger }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] transition-colors press-scale ${
        danger
          ? 'app-text-secondary hover:text-rose-500 hover:bg-rose-500/10'
          : 'app-text-secondary hover:app-text-primary hover:app-surface-secondary'
      }`}
    >
      {icon}
    </button>
  )
}

function StatusIcon({ status, isOwn }) {
  const colorClass = isOwn ? 'app-on-accent-70' : 'app-text-meta'
  if (status === 'sent') {
    return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={colorClass}><path d="M20 6L9 17l-5-5"/></svg>
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={status === 'read' ? (isOwn ? 'app-on-own' : 'app-accent') : colorClass}>
      <path d="M18 6L7 17l-5-5" />
      <path d="M22 10L11 21l-5-5" />
    </svg>
  )
}

function ReactionsDisplay({ reactions, isOwn }) {
  const counts = Object.entries(reactions).reduce((acc, [, emoji]) => {
    acc[emoji] = (acc[emoji] || 0) + 1
    return acc
  }, {})
  const entries = Object.entries(counts)
  if (entries.length === 0) return null

  return (
    <div className={`flex flex-wrap gap-1 ${isOwn ? 'justify-end' : 'justify-start'} px-1`}>
      {entries.map(([emoji, count]) => (
        <span
          key={emoji}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[13px] app-surface-elevated border border-[var(--border)] app-shadow-sm"
        >
          {emoji} <span className="text-[11px] app-text-meta">{count}</span>
        </span>
      ))}
    </div>
  )
}

function VoiceIcon() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>
}
function AIIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
}
function ContinueIcon() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>
}
function PerspectiveIcon() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
}
function ReactIcon() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
}
function RephraseIcon() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
}
function EditIcon() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
}
function CopyIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
}
function CheckIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6L9 17l-5-5"/></svg>
}
function TrashIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
}
function ImageOffIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 2l20 20"/><path d="M10.41 10.41a2 2 0 1 0 2.83 2.83"/><path d="M9 21h6a2 2 0 0 0 2-2v-7l-2.26-2.26A6 6 0 0 0 9 21Z"/><path d="M15 9l-2.26-2.26A6 6 0 0 0 3 9v7a2 2 0 0 0 2 2h2"/></svg>
}
