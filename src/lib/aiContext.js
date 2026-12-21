// Reply grouping and shared history are also used by the server's scoped context builder.
export * from '../../functions/assistance/conversation.mjs'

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
