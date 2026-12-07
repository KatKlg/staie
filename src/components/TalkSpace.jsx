import { useBridgeStore } from '../stores/useBridgeStore'
import { useAuthStore } from '../stores/useAuthStore'
import MessageBubble from './MessageBubble'
import ReplyQuote from './ReplyQuote'
import KeyboardToolbar from './KeyboardToolbar'
import ThoughtLab from './ThoughtLab'
import VoiceRecorder from './VoiceRecorder'
import { useTurnAnalysis } from '../hooks/useTurnAnalysis'
import { useThreadAnalysis } from '../hooks/useThreadAnalysis'
import { useTypingIndicator } from '../hooks/useTypingIndicator'
import { useVisibleMessageReceipts } from '../hooks/useVisibleMessageReceipts'
import { usePersonName } from '../hooks/usePersonName'
import MoveTargetDrawer from './MoveTargetDrawer'
import ThreadManagerDrawer from './ThreadManagerDrawer'
import { useRef, useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import { mediaLimitError, uploadChatMedia } from '../lib/mediaUpload'
import { transcribeAudio } from '../lib/gemini'
import { getSelectedContactUid } from '../lib/workspaceSelection'
import { messageReceipt } from '../lib/messageReceipts'

export default function TalkSpace({ hideComposer = false }) {
  const {
    turns,
    threads,
    spaces,
    selectedSpaceId,
    currentUserId,
    participants,
    addTurn,
    selectTurn,
    jumpToTurnId,
    jumpToTurn,
    finishTurnJump,
    draftInput,
    setInput,
    clearInput,
    selectedThreadId,
    selectThread,
    createThread,
    deleteThreads,
    moveThreads,
    enterThreadSelectionMode,
    toggleThreadSelection,
    setView,
    repairMode,
    pendingMedia,
    addPendingMedia,
    removePendingMedia,
    selectionMode,
    selectedTurnIds,
    exitSelectionMode,
    deleteTurns,
    markPendingChipSent,
    updateTurnAnalysis,
  } = useBridgeStore()
  const { analyze, analyzeDraft } = useTurnAnalysis()
  const { maybeAnalyze: maybeAnalyzeThread } = useThreadAnalysis()
  const inputRef = useRef(null)
  const scrollRef = useRef(null)
  const fileInputRef = useRef(null)
  const [sending, setSending] = useState(false)
  const [threadDropdownOpen, setThreadDropdownOpen] = useState(false)
  const [moveDrawerOpen, setMoveDrawerOpen] = useState(false)
  const [threadManagerOpen, setThreadManagerOpen] = useState(false)
  const [threadMenu, setThreadMenu] = useState(null)
  const [mediaError, setMediaError] = useState(null)
  const [recorderPhase, setRecorderPhase] = useState('idle')
  const [voiceQueue, setVoiceQueue] = useState([])
  const [pendingIntervention, setPendingIntervention] = useState(null)
  const [replyDraft, setReplyDraft] = useState(null)
  const [detailTurnId, setDetailTurnId] = useState(null)
  const [doOverBusy, setDoOverBusy] = useState(null)
  const [interventionDismissedFor, setInterventionDismissedFor] = useState(null)
  const authStatus = useAuthStore((s) => s.status)
  const authUser = useAuthStore((s) => s.user)
  const dataStatus = useAuthStore((s) => s.dataStatus)
  const turnReceipts = useBridgeStore((s) => s.turnReceipts)

  useEffect(() => {
    if (!mediaError) return
    const timer = setTimeout(() => setMediaError(null), 5000)
    return () => clearTimeout(timer)
  }, [mediaError])

  const currentUser = participants.find((p) => p.id === currentUserId) || participants[0]
  const partner = participants.find((p) => p.id !== currentUserId)
  const currentUserName = usePersonName(currentUserId, currentUser?.name || 'me')
  const partnerName = usePersonName(partner?.id, partner?.name || 'Your person')
  const selectedThread = threads.find((t) => t.id === selectedThreadId && t.spaceId === selectedSpaceId)
  const currentSpace = spaces.find((s) => s.id === selectedSpaceId)
  const spaceThreads = threads.filter((t) => t.spaceId === selectedSpaceId)
  const visibleTurns = useMemo(
    () => sortByCreatedAt(turns.filter((t) => t.threadId === selectedThread?.id)),
    [turns, selectedThread]
  )
  useVisibleMessageReceipts(scrollRef, visibleTurns)
  const { partnerTyping, noteTyping, stopTyping } = useTypingIndicator({
    userId: authUser?.uid,
    partnerId: getSelectedContactUid(authUser?.uid),
    spaceId: selectedSpaceId,
    threadId: selectedThread?.id ?? null,
    enabled: authStatus === 'signed-in' && dataStatus === 'ready' && !hideComposer && !selectionMode,
  })
  const turnsById = useMemo(() => new Map(turns.map((turn) => [turn.id, turn])), [turns])
  const replyTarget = replyDraft?.threadId === selectedThread?.id
    ? turnsById.get(replyDraft?.id) || null
    : null

  // Pending media is keyed by threadId in the store so it never leaks across spaces
  const pendingForThread = pendingMedia[selectedThread?.id] || []

  useEffect(() => {
    const el = scrollRef.current
    if (!el || useBridgeStore.getState().jumpToTurnId != null) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [visibleTurns.length, selectedThreadId])

  useEffect(() => {
    if (jumpToTurnId == null || hideComposer) return
    const scroll = scrollRef.current
    const message = scroll?.querySelector(`[data-turn-id="${CSS.escape(String(jumpToTurnId))}"]`)
    if (!message || !scroll.clientHeight) return
    const offset = message.getBoundingClientRect().top - scroll.getBoundingClientRect().top
    scroll.scrollTo({ top: scroll.scrollTop + offset - (scroll.clientHeight - message.clientHeight) / 2, behavior: 'smooth' })
    finishTurnJump(jumpToTurnId)
  }, [jumpToTurnId, hideComposer, selectedThreadId, visibleTurns.length, finishTurnJump])

  useEffect(() => {
    setPendingIntervention(null)
    setDetailTurnId(null)
  }, [selectedSpaceId, selectedThreadId])

  const toggleMessageDetails = (id) => {
    selectTurn(id)
    setDetailTurnId((openId) => openId === id ? null : id)
  }

  const beginReply = (turn) => {
    if (sending || hideComposer) return
    setReplyDraft({ id: turn.id, threadId: turn.threadId })
    setPendingIntervention(null)
    inputRef.current?.focus()
  }

  const clearSentReply = () => {
    if (replyTarget) setReplyDraft((current) => current === replyDraft ? null : current)
  }

  const grouped = useMemo(() => {
    const groups = []
    for (const turn of visibleTurns) {
      const dateLabel = turn.dateLabel || 'Today'
      const lastGroup = groups[groups.length - 1]
      if (!lastGroup || lastGroup.dateLabel !== dateLabel) {
        groups.push({ dateLabel, turns: [turn] })
      } else {
        lastGroup.turns.push(turn)
      }
    }
    return groups
  }, [visibleTurns])

  const createTurnBase = (overrides, replyToId = null) => {
    const resolvedThreadId = selectedThread?.id ?? null
    const text = overrides.text || ''
    return {
      user: currentUserId,
      threadId: resolvedThreadId,
      spaceId: selectedSpaceId,
      kind: 'text',
      text,
      dateLabel: 'Today',
      editType: 'original',
      versions: [{ id: 1, kind: 'original', text, createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }],
      ...(replyToId != null ? { replyToId } : {}),
      ...overrides,
    }
  }

  const workspaceIsCurrent = (contactUid) => {
    const currentAuth = useAuthStore.getState()
    return currentAuth.user?.uid === authUser?.uid
      && currentAuth.status === authStatus
      && currentAuth.dataStatus !== 'loading'
      && getSelectedContactUid(currentAuth.user?.uid) === contactUid
  }

  const sendVoiceNote = async ({ blob, transcript, durationSeconds, peaks }) => {
    const contactUid = getSelectedContactUid(authUser?.uid)
    let mediaUrl = URL.createObjectURL(blob)
    let mediaType = blob.type || 'audio/webm'
    let storagePath = null

    if (authStatus === 'signed-in') {
      try {
        const ext = mediaType.includes('mp4') || mediaType.includes('m4a') ? 'm4a' : 'webm'
        const file = new File([blob], `voice-note.${ext}`, { type: mediaType })
        const uploaded = await uploadChatMedia(file, authUser.uid)
        URL.revokeObjectURL(mediaUrl)
        mediaUrl = uploaded.url
        mediaType = uploaded.mediaType
        storagePath = uploaded.storagePath
      } catch (err) {
        console.error('Voice note upload failed:', err)
        setMediaError(err?.message || 'Could not upload the voice note. Try again.')
        return
      }
    }

    if (!workspaceIsCurrent(contactUid)) return

    const payload = createTurnBase({
      kind: 'voice',
      text: transcript || '[Voice note]',
      transcript: transcript || (authStatus === 'signed-in' ? '[Voice note · transcribing…]' : '[Voice note]'),
      mediaUrl,
      mediaType,
      storagePath,
      durationSeconds,
      peaks: peaks || null,
    }, replyTarget?.id)

    const turn = addTurn(payload)
    if (!turn) return
    clearSentReply()
    selectTurn(turn.id)

    // The voice note is already sent. Use its transcript for analysis when
    // it arrives, so a spoken reply can address the quoted thought too.
    if (authStatus === 'signed-in' && !transcript) {
      const text = await transcribeAudio(blob).catch(() => null)
      if (!workspaceIsCurrent(contactUid)) return
      useBridgeStore.getState().updateTurnFields(turn.id, text ? { transcript: text, text } : { transcript: '[Voice note]' })
    }

    const savedTurn = useBridgeStore.getState().turns.find((t) => t.id === turn.id)
    if (!savedTurn) return
    maybeAnalyzeThread(savedTurn.threadId, savedTurn.text !== turn.text ? savedTurn.id : null)
    const context = {
      sharedNotes: useBridgeStore.getState().sharedNotes.filter((c) => c.agreed).map((c) => c.text),
      learnings: useBridgeStore.getState().learnings.map((d) => d.text),
    }
    analyze(savedTurn, context).catch((err) => console.error('Voice note analysis failed:', err))
  }

  const handleMediaSelect = (e) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    const accepted = []
    const audioFiles = []
    for (const file of files) {
      const limitError = mediaLimitError(file.type, file.size)
      if (limitError) {
        setMediaError(limitError)
        continue
      }
      if (file.type.startsWith('audio/')) {
        audioFiles.push(file)
        continue
      }
      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) continue
      accepted.push({
        id: crypto.randomUUID(),
        url: URL.createObjectURL(file),
        file,
        kind: file.type.startsWith('video/') ? 'video' : 'image',
      })
    }

    // Audio files become voice notes (preview → send), one at a time
    if (audioFiles.length > 0) setVoiceQueue((q) => [...q, ...audioFiles])
    // Attach to the thread that was selected when the user picked the files
    if (accepted.length > 0) addPendingMedia(selectedThread?.id ?? null, accepted)
    e.target.value = ''
  }

  const sendMediaItem = async (item, caption, replyToId, contactUid) => {
    const text = caption.trim()
    let mediaUrl = item.url
    let mediaType = item.file.type
    let storagePath = null

    if (authStatus === 'signed-in') {
      try {
        const uploaded = await uploadChatMedia(item.file, authUser.uid)
        mediaUrl = uploaded.url
        mediaType = uploaded.mediaType
        storagePath = uploaded.storagePath
      } catch (err) {
        console.error('Media upload failed:', err)
        setMediaError(err?.message || 'Could not upload. Try again.')
        throw err // abort the batch; the staged items stay so the user can retry
      }
    }

    if (!workspaceIsCurrent(contactUid)) return false

    const payload = createTurnBase({
      kind: item.kind,
      text,
      mediaUrl,
      filename: item.file.name || item.kind,
      mediaType,
      storagePath,
    }, replyToId)

    const turn = addTurn(payload)
    if (!turn) return false
    selectTurn(turn.id)
    maybeAnalyzeThread(turn.threadId)

    const context = {
      sharedNotes: useBridgeStore.getState().sharedNotes.filter((c) => c.agreed).map((c) => c.text),
      learnings: useBridgeStore.getState().learnings.map((d) => d.text),
    }
    analyze(turn, context).catch((err) => {
      console.error('Media analysis failed:', err)
    })
    return true
  }

  const send = async () => {
    const text = draftInput.trim()
    stopTyping()
    const contactUid = getSelectedContactUid(authUser?.uid)

    // Capture the thread we are sending into so switching spaces mid-send cannot leak media
    const sendThreadId = selectedThread?.id ?? null

    if (pendingForThread.length > 0) {
      setSending(true)
      try {
        for (let i = 0; i < pendingForThread.length; i++) {
          const item = pendingForThread[i]
          const caption = i === 0 ? text : ''
          const posted = await sendMediaItem(item, caption, i === 0 ? replyTarget?.id : null, contactUid)
          if (!posted) return
          removePendingMedia(sendThreadId, item.id)
          if (i === 0) {
            if (caption) markPendingChipSent(caption)
            clearSentReply()
            clearInput()
          }
        }
      } catch {
        // Already surfaced via setMediaError inside sendMediaItem.
      } finally {
        setSending(false)
      }
      return
    }

    if (!text) return

    setSending(true)

    // Pre-send guardrail: when replying to the partner's latest message, the
    // draft gets analyzed BEFORE it posts. A clean draft posts instantly with
    // its analysis already done; a dismissive one is held for a quiet nudge.
    // The guardrail must never make sending feel slow: casual short messages
    // skip it, and any check that takes too long is abandoned so the message
    // posts normally — the guardrail never blocks.
    const lastTurn = visibleTurns[visibleTurns.length - 1]
    const isReplyToPartner = lastTurn && lastTurn.user !== currentUserId
    const dismissalKey = `${selectedThread?.id}:${lastTurn?.id}`
    let prechecked = null
    const worthChecking = text.trim().length >= 24
    if (!replyTarget && isReplyToPartner && worthChecking && interventionDismissedFor !== dismissalKey) {
      const result = await Promise.race([
        analyzeDraft(text, selectedThread?.id),
        new Promise((resolve) => setTimeout(() => resolve(null), 1500)),
      ])
      const state = useBridgeStore.getState()
      if (!workspaceIsCurrent(contactUid) || state.selectedSpaceId !== selectedSpaceId || state.selectedThreadId !== selectedThreadId) {
        setSending(false)
        return
      }
      const intervention = result?.analysis?.intervention
      if (intervention?.needed) {
        setPendingIntervention({ text, result, dismissalKey, intervention })
        setSending(false)
        return
      }
      prechecked = result
    }

    const payload = createTurnBase({ text }, replyTarget?.id)
    const turn = addTurn(payload)
    if (!turn) {
      setSending(false)
      return
    }
    markPendingChipSent(text)
    clearInput()
    clearSentReply()
    selectTurn(turn.id)
    maybeAnalyzeThread(turn.threadId)
    setSending(false)

    if (prechecked) {
      updateTurnAnalysis(turn.id, prechecked)
      return
    }

    const context = {
      sharedNotes: useBridgeStore.getState().sharedNotes.filter((c) => c.agreed).map((c) => c.text),
      learnings: useBridgeStore.getState().learnings.map((d) => d.text),
    }
    analyze(turn, context).catch((err) => {
      console.error('Turn analysis failed:', err)
    })
  }

  const handleSendAnyway = async () => {
    if (!pendingIntervention) return
    const { text, result, dismissalKey } = pendingIntervention
    setInterventionDismissedFor(dismissalKey)
    setPendingIntervention(null)
    setSending(true)
    const payload = createTurnBase({ text })
    const turn = addTurn(payload)
    if (!turn) {
      setSending(false)
      return
    }
    markPendingChipSent(text)
    clearInput()
    selectTurn(turn.id)
    maybeAnalyzeThread(turn.threadId)
    updateTurnAnalysis(turn.id, result)
    setSending(false)
  }

  const handleUseSuggestion = () => {
    if (!pendingIntervention) return
    const { intervention, dismissalKey } = pendingIntervention
    // The suggestion is a complete reply (the drafter's reasonable point is
    // already folded in), so it replaces the draft rather than prepending.
    setInput(intervention.suggestion)
    setInterventionDismissedFor(dismissalKey)
    setPendingIntervention(null)
    inputRef.current?.focus()
  }

  // The do-over game: same point, playful rewrite, zero advice.
  const handleDoOver = async (style) => {
    if (!pendingIntervention || doOverBusy) return
    const { text, dismissalKey } = pendingIntervention
    setDoOverBusy(style)
    try {
      const { callGemini } = await import('../lib/gemini')
      const partnerName = participants.find((p) => p.id !== currentUserId)?.name || 'your person'
      const result = await callGemini('doOver', { draft: text, style, partnerName })
      const rewritten = typeof result.text === 'string' ? result.text.trim() : ''
      if (rewritten) {
        setInput(rewritten)
        setInterventionDismissedFor(dismissalKey)
        setPendingIntervention(null)
        inputRef.current?.focus()
      }
    } catch { /* stay on the current draft */ }
    setDoOverBusy(null)
  }

  return (
    <div className="flex flex-col h-full">
      {selectionMode ? (
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 glass-card border-b border-[var(--border)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => exitSelectionMode()}
              className="w-8 h-8 rounded-full app-surface-secondary app-text-secondary hover:app-text-primary flex items-center justify-center press-scale"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
            </button>
            <div className="text-[15px] font-semibold app-text-primary truncate">
              {selectedTurnIds.length} selected
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => setMoveDrawerOpen(true)}
              disabled={selectedTurnIds.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium app-surface-secondary border border-[var(--border)] app-text-primary hover:app-surface-tertiary transition-all app-shadow-sm press-scale disabled:opacity-40"
            >
              Move
            </button>
            <button
              onClick={() => { deleteTurns(selectedTurnIds); exitSelectionMode() }}
              disabled={selectedTurnIds.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium app-surface-secondary border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition-all app-shadow-sm press-scale disabled:opacity-40"
            >
              Delete
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <div className="min-w-0">
            <div className="font-display text-[19px] app-text-primary truncate">
              {selectedThread?.name || 'New conversation'}
            </div>
            {selectedThread?.openQuestion && (
              <OpenPoint text={selectedThread.openQuestion} className="mt-0.5" />
            )}
          </div>
          <div className="relative flex-shrink-0">
            <button
              onClick={() => setThreadDropdownOpen(!threadDropdownOpen)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-medium app-surface-secondary border border-[var(--border)] app-text-primary hover:app-surface-tertiary transition-all app-shadow-sm press-scale"
            >
              <span>{spaceThreads.length}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="app-text-meta">
                <path d="M6 9l6 6 6-6"/>
              </svg>
            </button>
            {threadDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-[var(--radius)] border border-[var(--border)] app-surface-popover app-shadow-xl z-20 py-2 float-up flex flex-col max-h-[60vh]">
                <div className="flex-1 min-h-0 overflow-y-auto app-scrollbar">
                  {spaceThreads.length === 0 && (
                    <div className="px-4 py-3 text-[13px] app-text-secondary">No threads in this space yet.</div>
                  )}
                  {spaceThreads.map((t) => (
                    <ThreadDropdownItem
                      key={t.id}
                      thread={t}
                      isSelected={selectedThreadId === t.id}
                      onClick={() => { selectThread(t.id); setThreadDropdownOpen(false) }}
                      onContextMenu={(pos) => setThreadMenu({ thread: t, ...pos })}
                    />
                  ))}
                </div>
                <div className="flex-shrink-0 border-t border-[var(--border)] mt-1 pt-1">
                  <button
                    onClick={() => { createThread('New thread', 'New topic'); setThreadDropdownOpen(false) }}
                    className="w-full text-left px-4 py-2.5 text-[13px] app-text-primary hover:app-surface-secondary/80 transition-colors"
                  >
                    + New thread in {currentSpace?.name}
                  </button>
                  <button
                    onClick={() => { setThreadManagerOpen(true); setThreadDropdownOpen(false) }}
                    className="w-full text-left px-4 py-2.5 text-[13px] app-text-secondary hover:app-text-primary hover:app-surface-secondary/80 transition-colors"
                  >
                    Manage threads
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div
        key={`${selectedSpaceId}-${selectedThreadId}`}
        ref={scrollRef}
        className="flex-1 overflow-y-auto app-scrollbar px-4 sm:px-6 py-5 pb-5 space-y-6 space-enter"
      >
        {visibleTurns.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-16 h-16 rounded-2xl app-accent-subtle flex items-center justify-center mb-5 app-shadow app-glow">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="app-accent">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <div className="text-[18px] font-semibold app-text-primary">Start here</div>
            <div className="text-[14px] app-text-secondary mt-1.5 max-w-xs leading-relaxed">
              This is a clean space for your conversation. Send a message or share a photo.
            </div>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.dateLabel} className="space-y-1">
              <DateDivider label={group.dateLabel} />
              {group.turns.map((turn, idx) => {
                const isOwn = turn.user === currentUserId
                const prev = group.turns[idx - 1]
                const isFirstInGroup = !prev || prev.user !== turn.user
                return (
                  <MessageBubble
                    key={turn.id}
                    turn={turn}
                    isOwn={isOwn}
                    isFirstInGroup={isFirstInGroup}
                    receipt={messageReceipt(turn, turnReceipts, isOwn ? partner?.id : currentUserId)}
                    showDetails={detailTurnId === turn.id}
                    onToggleDetails={toggleMessageDetails}
                    onReply={beginReply}
                    replyTarget={turnsById.get(turn.replyToId)}
                    onJumpToReply={jumpToTurn}
                  />
                )
              })}
            </div>
          ))
        )}
      </div>

      {partnerTyping && (
        <div role="status" className="shrink-0 px-4 pt-1.5 text-[11px] app-text-secondary sm:px-6">
          {partnerName} is typing…
        </div>
      )}

      {!hideComposer && (
        <div data-room-swipe-exclude className="chat-composer flex-shrink-0 px-4 sm:px-6 pb-4 pt-2">
          <div className="w-full max-w-5xl mx-auto">
            <ThoughtLab />

            {pendingIntervention && (
              <div className="mb-2 glass-card rounded-3xl p-4 border border-[var(--accent)]/40 float-up">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full app-accent-subtle app-accent flex items-center justify-center flex-shrink-0">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold app-text-primary">Do-over? 🎲</div>
                    <p className="text-[12.5px] app-text-secondary leading-relaxed mt-0.5">
                      Same message, new vibe. Pick a challenge:
                    </p>
                    <div className="flex flex-wrap gap-2 mt-2.5">
                      <button
                        onClick={() => handleDoOver('five_words')}
                        disabled={!!doOverBusy}
                        className="px-3 py-1.5 rounded-full text-[12px] font-medium app-accent-bg press-scale disabled:opacity-50"
                      >
                        {doOverBusy === 'five_words' ? '…' : 'In 5 words'}
                      </button>
                      <button
                        onClick={() => handleDoOver('best_friend')}
                        disabled={!!doOverBusy}
                        className="px-3 py-1.5 rounded-full text-[12px] font-medium app-surface-secondary app-text-primary border border-[var(--border)] press-scale disabled:opacity-50"
                      >
                        {doOverBusy === 'best_friend' ? '…' : 'Best friend version'}
                      </button>
                    </div>
                    {pendingIntervention.intervention.suggestion && (
                      <div className="mt-2.5 rounded-2xl app-surface-ai border border-[var(--border-ai)] px-3.5 py-2.5">
                        <p className="text-[13px] app-text-ai leading-relaxed">
                          “{pendingIntervention.intervention.suggestion}”
                        </p>
                        <button
                          onClick={handleUseSuggestion}
                          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium app-surface-secondary app-text-primary border border-[var(--border)] hover:app-surface-tertiary transition-colors press-scale"
                        >
                          Use this vibe
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-end gap-2 mt-3">
                  <button
                    onClick={() => setPendingIntervention(null)}
                    className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-text-secondary hover:app-text-primary transition-colors press-scale"
                  >
                    Keep editing
                  </button>
                  <button
                    onClick={handleSendAnyway}
                    className="px-3.5 py-1.5 rounded-full text-[12px] font-medium app-surface-secondary app-text-primary border border-[var(--border)] hover:app-surface-tertiary transition-colors press-scale"
                  >
                    Send anyway
                  </button>
                </div>
              </div>
            )}

            <div className="mb-2">
              {repairMode ? (
                <RepairKeyboard />
              ) : (
                <KeyboardToolbar text={draftInput} onChange={setInput} replyTarget={replyTarget} />
              )}
            </div>

            <div className="glass-card rounded-[32px] p-1.5 sm:p-2 transition-all focus-within:ring-1 focus-within:ring-[var(--accent)]/40 focus-within:app-shadow-xl">
              {replyTarget && (
                <div className="mx-2 mt-1 flex min-w-0 items-center gap-1.5">
                  <ReplyQuote target={replyTarget} onJump={jumpToTurn} inComposer />
                  <button
                    type="button"
                    aria-label="Cancel reply"
                    disabled={sending}
                    className="w-9 h-9 shrink-0 rounded-full app-text-secondary hover:app-text-primary hover:app-surface-secondary press-scale disabled:opacity-50"
                    onClick={() => setReplyDraft(null)}
                  >
                    ×
                  </button>
                </div>
              )}
              {mediaError && (
                <div className="px-3 pt-2 pb-1 text-[12px] text-rose-500">
                  {mediaError}
                </div>
              )}
              {pendingForThread.length > 0 && (
                <div className="flex items-center gap-2 px-2 pt-1.5 pb-2 overflow-x-auto app-scrollbar">
                  <span className="text-[11px] app-text-meta whitespace-nowrap">Adding to {currentSpace?.name}:</span>
                  {pendingForThread.map((item) => (
                    <div key={item.id} className="relative flex-shrink-0 w-16 h-16 rounded-xl overflow-hidden border border-[var(--border)] app-shadow-sm">
                      {item.kind === 'video' ? (
                        <video src={item.url} muted playsInline className="w-full h-full object-cover" />
                      ) : (
                        <img src={item.url} alt="" className="w-full h-full object-cover" />
                      )}
                      <button
                        onClick={() => removePendingMedia(selectedThreadId, item.id)}
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center text-[10px] press-scale"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-1.5 sm:gap-2">
                {recorderPhase === 'idle' && (
                  <>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center app-surface-elevated border border-[var(--border)] app-text-secondary hover:app-text-primary app-shadow-sm transition-all flex-shrink-0 press-scale"
                      title="Add photos, videos, or audio"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 5v14M5 12h14"/>
                      </svg>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*,audio/*"
                      multiple
                      className="hidden"
                      onChange={handleMediaSelect}
                    />
                    <textarea
                      ref={inputRef}
                      value={draftInput}
                      onChange={(e) => {
                        setInput(e.target.value)
                        noteTyping(e.target.value)
                      }}
                      onBlur={stopTyping}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          send()
                        }
                      }}
                      className="flex-1 min-h-[44px] max-h-[160px] px-3 py-3 bg-transparent text-[15px] leading-relaxed outline-none resize-none app-text-primary placeholder:app-text-meta"
                      placeholder={`Message as ${currentUserName}...`}
                      disabled={sending}
                      rows={1}
                    />
                  </>
                )}
                <VoiceRecorder
                  onSend={sendVoiceNote}
                  externalFile={voiceQueue[0] || null}
                  onExternalFileHandled={() => setVoiceQueue((q) => q.slice(1))}
                  onPhaseChange={setRecorderPhase}
                />
                {recorderPhase === 'idle' && (
                  <button
                    onClick={send}
                    disabled={sending || (!draftInput.trim() && pendingForThread.length === 0)}
                    className="w-11 h-11 rounded-full app-accent-bg flex items-center justify-center flex-shrink-0 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed app-shadow-sm hover:app-accent-hover-bg"
                  >
                    {sending ? (
                      <span className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: 'color-mix(in srgb, var(--text-on-accent) 30%, transparent)', borderTopColor: 'var(--text-on-accent)' }} />
                    ) : (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="M22 2L11 13"/><path d="M22 2L15 22 11 13 2 9l20-7z"/>
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {moveDrawerOpen && (
        <MoveTargetDrawer
          selectedTurnIds={selectedTurnIds}
          onClose={() => setMoveDrawerOpen(false)}
        />
      )}
      {threadManagerOpen && (
        <ThreadManagerDrawer
          spaceId={selectedSpaceId}
          onClose={() => setThreadManagerOpen(false)}
        />
      )}
      {threadMenu && (
        <ThreadContextMenu
          thread={threadMenu.thread}
          x={threadMenu.x}
          y={threadMenu.y}
          spaces={spaces}
          currentSpaceId={selectedSpaceId}
          onClose={() => setThreadMenu(null)}
          onManage={() => {
            enterThreadSelectionMode()
            toggleThreadSelection(threadMenu.thread.id)
            setThreadManagerOpen(true)
          }}
          onDelete={() => deleteThreads([threadMenu.thread.id])}
          onMove={(spaceId) => moveThreads({ threadIds: [threadMenu.thread.id], targetSpaceId: spaceId })}
          onPerspective={() => {
            selectThread(threadMenu.thread.id)
            setView('perspective')
          }}
        />
      )}
    </div>
  )
}

function OpenPoint({ text, className = '' }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v) }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setExpanded((v) => !v) } }}
      className={`flex items-start gap-1 cursor-pointer select-none ${className}`}
      title={expanded ? 'Collapse' : 'Expand'}
    >
      <span className={`flex-1 min-w-0 text-[11px] app-text-meta leading-snug ${expanded ? '' : 'truncate'}`}>
        {text}
      </span>
      <svg
        width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
        className={`flex-shrink-0 mt-[3px] app-text-meta transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
      >
        <path d="M6 9l6 6 6-6"/>
      </svg>
    </span>
  )
}

function ThreadDropdownItem({ thread, isSelected, onClick, onContextMenu }) {
  const pressTimer = useRef(null)

  const handleTouchStart = (e) => {
    if (pressTimer.current) return
    pressTimer.current = setTimeout(() => {
      const touch = e.touches?.[0]
      if (touch) onContextMenu({ x: touch.clientX, y: touch.clientY })
      pressTimer.current = null
    }, 500)
  }

  const handleTouchEnd = () => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current)
      pressTimer.current = null
    }
  }

  const handleContextMenu = (e) => {
    e.preventDefault()
    e.stopPropagation()
    onContextMenu({ x: e.clientX, y: e.clientY })
  }

  return (
    <button
      onClick={onClick}
      onContextMenu={handleContextMenu}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchEnd}
      className={`w-full text-left px-4 py-2.5 text-[13px] hover:app-surface-secondary/80 transition-colors select-none ${isSelected ? 'app-surface-secondary/80 font-medium app-text-primary' : 'app-text-primary'}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate">{thread.name}</span>
        {thread.state === 'resolved' && (
          <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full app-surface-tertiary app-text-secondary">resolved</span>
        )}
      </span>
      {thread.openQuestion && (
        <OpenPoint text={thread.openQuestion} className="mt-0.5" />
      )}
    </button>
  )
}

function ThreadContextMenu({ thread, x, y, spaces, currentSpaceId, onClose, onManage, onDelete, onMove, onPerspective }) {
  const menuRef = useRef(null)

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose()
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [onClose])

  const maxX = window.innerWidth - 220
  const maxY = window.innerHeight - 320
  const left = Math.min(Math.max(x - 110, 8), maxX)
  const top = Math.min(Math.max(y - 40, 8), maxY)

  return createPortal(
    <div
      ref={menuRef}
      className="fixed z-[70] w-56 rounded-[var(--radius)] border border-[var(--border)] app-surface-elevated app-shadow-xl py-2 overflow-hidden float-up"
      style={{ left, top }}
    >
      <div className="px-3 py-2 border-b border-[var(--border)] mb-1">
        <div className="text-[13px] font-semibold app-text-primary truncate">{thread.name}</div>
        <div className="text-[11px] app-text-meta truncate">{thread.topic || 'No topic'}</div>
      </div>

      <button
        onClick={() => { onPerspective(); onClose() }}
        className="w-full text-left px-4 py-2.5 text-[13px] app-text-primary hover:app-surface-secondary transition-colors"
      >
        Thread perspective
      </button>

      <button
        onClick={() => { onManage(); onClose() }}
        className="w-full text-left px-4 py-2.5 text-[13px] app-text-primary hover:app-surface-secondary transition-colors"
      >
        Select / manage threads
      </button>

      <div className="px-4 py-2">
        <div className="text-[10px] app-text-meta uppercase tracking-wide mb-1.5">Move to room</div>
        <div className="flex flex-wrap gap-1.5">
          {spaces.filter((s) => s.id !== currentSpaceId).map((space) => (
            <button
              key={space.id}
              onClick={() => { onMove(space.id); onClose() }}
              className="px-2 py-1 rounded-lg text-[11px] font-medium border border-[var(--border)] app-surface-secondary hover:app-surface-tertiary app-text-primary transition-colors press-scale"
            >
              {space.emoji} {space.name}
            </button>
          ))}
        </div>
      </div>

      <button
        onClick={() => { onDelete(); onClose() }}
        className="w-full text-left px-4 py-2.5 text-[13px] text-rose-500 hover:bg-rose-500/10 transition-colors"
      >
        Delete thread
      </button>
    </div>,
    document.body
  )
}

function RepairKeyboard() {
  const { setInput } = useBridgeStore()
  const options = [
    { label: 'Pause', prefix: 'I need to pause. What I am feeling is...' },
    { label: 'What I need', prefix: 'What I need right now is...' },
    { label: 'What I understood', prefix: 'What I understood from you is...' },
  ]

  return (
    <div className="flex flex-wrap gap-2 mb-2">
      {options.map((opt) => (
        <button
          key={opt.label}
          onClick={() => setInput(opt.prefix)}
          className="px-3.5 py-1.5 rounded-full text-[12px] font-medium border app-border bg-rose-50/80 text-rose-700 border-rose-200 hover:bg-rose-100 transition-colors dark:bg-rose-900/20 dark:text-rose-300 dark:border-rose-800"
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

function DateDivider({ label }) {
  return (
    <div className="flex items-center justify-center py-5">
      <div className="px-3.5 py-1.5 rounded-full text-[11px] font-medium app-surface-secondary border border-[var(--border)] app-shadow-sm app-text-meta">
        {label}
      </div>
    </div>
  )
}
