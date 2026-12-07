// Derives the activity feed + unread counts from store data — no separate
// event log to sync, everything recomputes from turns/exchanges/capsules.

function nameOf(participants, id) {
  return participants.find((p) => p.id === id)?.name || 'Your person'
}

function turnPreview(t) {
  if (t.text) return t.text.slice(0, 80)
  if (t.mediaType === 'image') return 'Sent a photo'
  if (t.mediaType === 'audio') return 'Sent a voice message'
  return 'Sent you something'
}

function capsuleReady(capsule, exchanges) {
  if (capsule.unlockType === 'time') return Date.now() >= new Date(capsule.unlockAt).getTime()
  return exchanges.find((e) => e.id === capsule.exchangeId)?.status === 'completed'
}

const NUDGE_EMOJI = { wave: '👋', hug: '🤗', thinking: '💭', miss: '🌙' }

// Messages, nudges, and completed asks older than this stop being "activity".
// Actionable items (pending asks, ready capsules) stay until handled.
const RECENT_WINDOW_MS = 7 * 86400000

export function buildFeed({ turns, threads, exchanges, capsules, participants, currentUserId, spaces, nudges, spaceVisitedAt, missedCalls, contactIdentities = {}, question }) {
  const items = []
  const spaceName = (id) => spaces?.find((s) => s.id === id)?.name
  // Older turns carry no spaceId — the room lives on the thread.
  const threadSpace = new Map((threads || []).map((t) => [t.id, t.spaceId]))
  const roomOf = (t) => t.spaceId || threadSpace.get(t.threadId)
  const cutoff = Date.now() - RECENT_WINDOW_MS

  // One item per room per sender — a newer message replaces the older one.
  // Unread messages (room not visited since they arrived) never age out;
  // seen ones leave the feed after RECENT_WINDOW_MS.
  const latestByRoom = new Map()
  for (const t of turns) {
    if (!t.user || t.user === currentUserId || !t.createdAt) continue
    const roomId = roomOf(t)
    if (!roomId) continue
    const at = new Date(t.createdAt).getTime()
    const visitedAt = spaceVisitedAt?.[roomId] ? new Date(spaceVisitedAt[roomId]).getTime() : 0
    if (at <= visitedAt && at < cutoff) continue
    const key = `${roomId}-${t.user}`
    const prev = latestByRoom.get(key)
    if (!prev || at > new Date(prev.createdAt).getTime()) latestByRoom.set(key, t)
  }
  for (const t of latestByRoom.values()) {
    const roomId = roomOf(t)
    const room = spaceName(roomId)
    items.push({
      id: `msg-${t.id}`,
      kind: 'message',
      at: t.createdAt,
      title: room ? `${nameOf(participants, t.user)} · ${room}` : nameOf(participants, t.user),
      body: turnPreview(t),
      link: { type: 'space', spaceId: roomId, threadId: t.threadId },
    })
  }

  // Nudges condense: same type from the same person on the same day collapses
  // into one item, with the count in the preview spot.
  const nudgeGroups = new Map()
  for (const n of nudges || []) {
    if (n.to !== currentUserId || !n.createdAt) continue
    if (new Date(n.createdAt).getTime() < cutoff) continue
    const key = `${n.type}-${n.from}-${n.createdAt.slice(0, 10)}`
    const group = nudgeGroups.get(key) || { count: 0, latest: n }
    group.count += 1
    if (new Date(n.createdAt).getTime() > new Date(group.latest.createdAt).getTime()) group.latest = n
    nudgeGroups.set(key, group)
  }
  for (const { count, latest } of nudgeGroups.values()) {
    items.push({
      id: `nudge-${latest.id}`,
      kind: 'nudge',
      at: latest.createdAt,
      title: `${NUDGE_EMOJI[latest.type] || '👋'} · ${nameOf(participants, latest.from)}`,
      body: count > 1 ? `${count} times today` : null,
      link: { type: 'home' },
    })
  }

  for (const ex of exchanges) {
    if (ex.toId === currentUserId && ex.status === 'pending') {
      items.push({
        id: `ask-${ex.id}`,
        kind: 'exchange',
        at: ex.createdAt,
        title: `${nameOf(participants, ex.fromId)} asked you something`,
        body: null,
        link: { type: 'home' },
      })
    }
    if (ex.fromId === currentUserId && ex.status === 'completed'
        && new Date(ex.updatedAt).getTime() >= cutoff) {
      items.push({
        id: `done-${ex.id}`,
        kind: 'exchange',
        at: ex.updatedAt,
        title: `${nameOf(participants, ex.toId)} did it`,
        body: null,
        link: { type: 'home' },
      })
    }
  }

  for (const c of capsules) {
    if (c.toId !== currentUserId || c.openedAt) continue
    const ready = capsuleReady(c, exchanges)
    items.push({
      id: `cap-${c.id}`,
      kind: 'capsule',
      at: c.createdAt,
      title: ready ? `${nameOf(participants, c.fromId)}'s capsule is ready` : `${nameOf(participants, c.fromId)} sealed a time capsule`,
      body: null,
      link: { type: 'home' },
    })
  }

  // Daily question: partner answered, I haven't — completing the pair
  // reveals both answers. Actionable until I answer, then it disappears.
  if (question?.answers && !question.answers[currentUserId]) {
    for (const [uid, answer] of Object.entries(question.answers)) {
      if (uid === currentUserId) continue
      items.push({
        id: `daily-${(question.text || '').slice(0, 24)}`,
        kind: 'nudge',
        at: answer.createdAt || new Date().toISOString(),
        title: `${nameOf(participants, uid)} answered today's question 🔒`,
        body: 'Answer to reveal',
        link: { type: 'home' },
      })
      break
    }
  }

  // Missed calls come from the calls collection (via useCallStore), not the
  // room tree — the listener already applied the recency window.
  for (const call of missedCalls || []) {
    items.push({
      id: `missed-${call.id}`,
      kind: 'missed_call',
      at: call.at,
      title: `Missed ${call.type === 'video' ? 'video' : 'voice'} call`,
      body: contactIdentities[call.callerUid]?.name || call.callerName || null,
      link: { type: 'home' },
    })
  }

  return items.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 30)
}

export function unreadFeedCount(items, feedReadAt) {
  if (!feedReadAt) return items.length
  const since = new Date(feedReadAt).getTime()
  return items.filter((i) => new Date(i.at).getTime() > since).length
}

export function unreadBySpace({ turns, threads, spaces, currentUserId, spaceVisitedAt }) {
  const threadSpace = new Map((threads || []).map((t) => [t.id, t.spaceId]))
  const roomOf = (t) => t.spaceId || threadSpace.get(t.threadId)
  const counts = {}
  for (const space of spaces) {
    const since = spaceVisitedAt[space.id] ? new Date(spaceVisitedAt[space.id]).getTime() : 0
    counts[space.id] = turns.filter(
      (t) => roomOf(t) === space.id && t.user && t.user !== currentUserId
        && new Date(t.createdAt).getTime() > since
    ).length
  }
  return counts
}
