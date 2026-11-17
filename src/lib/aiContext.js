// Shared context builders for every AI call in the app. One place that knows
// how a turn, a participant, or a memory fact is presented to the model, so
// the analyst, the distiller, and the generators all see the world the same way.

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
  return {
    from: speakerName(turn, participants),
    to: participants.find((p) => p.id !== turn.user)?.name || 'their partner',
    text: (turn.text || turn.transcript || '').slice(0, 200),
    age: relativeAge(turn.createdAt) || turn.dateLabel || null,
  }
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
  return (play?.archive || [])
    .filter((e) => e.text && e.answers && Object.keys(e.answers).length > 0)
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
