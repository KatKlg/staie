// Look for distinctive shared words across the local room history. Send only
// candidate IDs. The server re-reads them under the authenticated room path.
function terms(text) {
  return new Set((text || '').toLocaleLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [])
}

export function earlierReferences(history, recent, focus, input, used = new Set(), now = Date.now()) {
  const subject = terms([focus?.text, ...recent.slice(-3).map(t => t.text), input.draft, input.instruction].join(' '))
  const explore = input.mode === 'pause'
  if (!explore && (!subject.size || history.length <= 14)) return []
  const skip = new Set([focus?.id, ...recent.slice(-14).map(t => t.id)])
  const frequency = new Map()
  const candidates = []
  const older = []
  for (const turn of history) {
    if (skip.has(turn.id) || used.has(String(turn.id)) || !turn.text || turn.private || (turn.visibility && turn.visibility !== 'shared')) continue
    const words = terms(turn.text)
    if (explore && turn.user === input.contactUid && words.size >= 3) {
      const age = (now - Date.parse(turn.createdAt)) / 86400000
      if (age >= .75 && age <= 14) {
        older.push({ id: String(turn.id), day: Math.floor(age), score: Math.min(words.size, 14) - age / 2 })
      }
    }
    const overlap = [...words].filter(word => subject.has(word))
    if (!overlap.length) continue
    for (const word of overlap) frequency.set(word, (frequency.get(word) || 0) + 1)
    candidates.push({ id: String(turn.id), overlap, time: turn.createdAt })
  }
  // Prefer words specific to a few messages, in any language.
  for (const candidate of candidates) {
    candidate.score = candidate.overlap.reduce((sum, word) => sum + 1 / frequency.get(word), 0)
  }
  const matching = candidates.filter(item => item.score >= .15)
    .sort((a, b) => b.score - a.score || Date.parse(b.time) - Date.parse(a.time))
    .slice(0, 4).map(candidate => candidate.id)
  if (!older.length) return matching
  // Sample different days without relying on keywords in the current chat.
  const byDay = new Map()
  for (const item of older.sort((a, b) => b.score - a.score)) {
    if (!byDay.has(item.day)) byDay.set(item.day, item.id)
  }
  return [...new Set([...matching.slice(0, 1), ...byDay.values(), ...matching])].slice(0, 4)
}
