// Shared context builders for every AI call in the app. One place that knows
// how a turn, a participant, or a memory fact is presented to the model, so
// the analyst, the distiller, and the generators all see the world the same way.

import { sortByCreatedAt } from './sortByCreatedAt'

export function relativeAge(dateLike) {
  const t = typeof dateLike === 'string' ? Date.parse(dateLike) : dateLike
  if (!t || Number.isNaN(t)) return null
  const mins = Math.round((Date.now() - t) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return `${Math.round(days / 30)}mo ago`
}

export function speakerName(turn, participants) {
  return participants.find((p) => p.id === turn.user)?.name || turn.user
}

// A turn as the model sees it: who said it, to whom, what, when. The "to"
// makes direction explicit so a terse exchange cannot be read backwards.
export function contextTurn(turn, participants) {
  const isPlaceholder = (value) => !value?.trim() || (turn.kind !== 'text'
    && /^\[(?:photo|video|voice note(?: · transcribing…)?|inaudible)\]$/i.test(value.trim()))
  const text = [turn.text, turn.transcript].find((value) => !isPlaceholder(value))
  return {
    id: turn.id ?? null,
    from: speakerName(turn, participants),
    to: participants.find((p) => p.id !== turn.user)?.name || 'their partner',
    kind: turn.kind || 'text',
    text: (text || turn.text || turn.transcript || '').slice(0, 400),
    ...(!text ? { contentUnavailable: true } : {}),
    at: turn.createdAt || null,
    age: relativeAge(turn.createdAt) || turn.dateLabel || null,
  }
}

// Keep the timeline in order while attaching the actual subject of a reply,
// even when that subject falls outside the recent message window.
export function contextConversation(turns, participants, focus = null, knownTurns = turns) {
  const ordered = sortByCreatedAt(turns)
  const savedFocus = focus?.id != null ? ordered.find((turn) => turn.id === focus.id) : null
  const focusTurn = savedFocus || focus
  const unsentFocus = focus && !savedFocus
  const byId = new Map(knownTurns.map((turn) => [turn.id, turn]))
  const groups = []

  for (const turn of unsentFocus ? [...ordered, focus] : ordered) {
    let group = groups[groups.length - 1]
    if (!group || group.user !== turn.user || (group.quote && turn.replyToId != null && turn.replyToId !== group.quote.replyToId)) {
      group = { user: turn.user, turns: [], quote: null }
      groups.push(group)
    }
    group.turns.push(turn)
    if (!group.quote && turn.replyToId != null) group.quote = turn
  }

  let replyContext = null
  const messages = groups.flatMap(({ turns: groupTurns, quote }) => {
    const target = byId.get(quote?.replyToId)
    const replyTo = quote && (target && target !== quote
      ? contextTurn(target, participants)
      : { id: quote.replyToId, unavailable: true })

    if (replyTo && groupTurns.includes(focusTurn)) {
      const position = groupTurns.indexOf(focusTurn)
      const evidence = groupTurns.slice(Math.max(0, position - 6), position + 7)
      const evidenceMessages = evidence.map((turn) => contextTurn(turn, participants))
      replyContext = {
        target: replyTo,
        source: focusTurn.replyToId != null ? 'quoted' : 'same-speaker turn',
        ...(target ? { ownTarget: target.user === focusTurn.user } : {}),
        assessedThroughId: evidence[evidence.length - 1]?.id ?? null,
        unavailableMessageIds: evidenceMessages.filter((message) => message.id != null && message.contentUnavailable).map((message) => message.id),
        relatedMessages: evidenceMessages.filter((_, index) => evidence[index] !== focusTurn),
      }
    }

    const savedTurns = unsentFocus ? groupTurns.filter((turn) => turn !== focusTurn) : groupTurns
    const lastSavedTurn = savedTurns[savedTurns.length - 1]
    const hasSavedQuote = replyTo && (!unsentFocus || quote !== focus)
    // Earlier verdicts describe an incomplete run. Only pass along an
    // assessment that actually included the latest bubble in the run.
    const groupReception = hasSavedQuote ? savedTurns.reduce((latest, turn) => {
      const reception = turn.analysis?.reception
      if (reception?.replyToId !== replyTo.id || reception.assessedThroughId !== lastSavedTurn.id) return latest
      const newContent = reception.unavailableMessageIds?.some((id) => {
        const message = byId.get(id)
        return message && !contextTurn(message, participants).contentUnavailable
      })
      return newContent ? latest : reception
    }, null) : null

    return savedTurns.filter((turn) => turn !== focusTurn).map((turn) => {
      const reception = hasSavedQuote
        ? (turn === lastSavedTurn ? groupReception : null)
        : turn.analysis?.reception
      return {
        ...contextTurn(turn, participants),
        ...(hasSavedQuote ? {
          replyTo,
          replySource: turn.replyToId != null ? 'quoted' : 'same-speaker turn',
        } : {}),
        ...(reception ? { reception } : {}),
      }
    })
  })

  return { messages, replyContext }
}

// Memory facts as the model sees them.
export function contextFacts(facts, limit = 20) {
  return (facts || []).slice(-limit).map((f) => ({
    text: f.text,
    kind: f.kind,
    status: f.status,
    date: f.dateText || null,
  }))
}

export function spaceContextOf(spaces, spaceId) {
  const space = spaces.find((s) => s.id === spaceId)
  if (!space) return 'general chat'
  return `${space.id}: ${space.name} (${space.description})`
}

// Duo questions the couple already answered together. These are first-class
// relationship material for the AI: what each person actually said, not
// inferred behavior.
export function contextDuoAnswers(play, participants, limit = 12) {
  const nameOf = (id) => participants.find((p) => p.id === id)?.name || 'Partner'
  const active = []
  if (play?.question?.text && Object.keys(play.question.answers || {}).length > 1) active.push(play.question)
  if (play?.passBall?.answer) active.push({
    kind: 'passBall',
    text: play.passBall.question,
    answers: { [play.passBall.toUid]: { text: play.passBall.answer } },
    closedAt: play.passBall.answeredAt,
  })
  return [...(play?.archive || []), ...active]
    .filter((e) => e.kind !== 'twoTruths' && e.text && Object.keys(e.answers || {}).length >= (e.kind === 'passBall' ? 1 : 2))
    .slice(-limit)
    .map((e) => ({
      question: e.text,
      answers: Object.entries(e.answers).map(([uid, a]) => ({
        from: nameOf(uid),
        text: (a.text || '').slice(0, 200),
      })),
      age: relativeAge(e.closedAt) || null,
    }))
}

// Guest pass for the quiet partner: when one person answers much less, the
// generators quietly get their interests so prompts become easier for them.
// This is never shown to anyone — it only steers what staie serves.
export function quietPartnerAudience(play, participants) {
  const counts = {}
  for (const p of participants) counts[p.id] = { n: 0, chars: 0, samples: [] }
  for (const e of (play?.archive || []).slice(-20)) {
    for (const [uid, a] of Object.entries(e.answers || {})) {
      if (!counts[uid]) continue
      counts[uid].n += 1
      counts[uid].chars += (a.text || '').length
      if ((a.text || '').length > 20) counts[uid].samples.push(a.text.slice(0, 120))
    }
  }
  const ids = Object.keys(counts)
  if (ids.length < 2) return null
  const [a, b] = ids.map((id) => ({ id, ...counts[id] }))
  const score = (x) => x.n * 100 + x.chars / Math.max(1, x.n)
  const quiet = score(a) < score(b) ? a : b
  const other = quiet.id === a.id ? b : a
  if (quiet.n < 1 || score(quiet) / Math.max(1, score(other)) > 0.55) return null
  return {
    name: participants.find((p) => p.id === quiet.id)?.name || 'your partner',
    interests: quiet.samples.slice(-4),
  }
}
