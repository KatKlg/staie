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

export function isActivityUnread(item, notifState = {}) {
  const { feedReadAt, spaceVisitedAt, threadReadAt, activityReadAt } = notifState
  const { threadId, spaceId } = item.link
  const visited = item.kind === 'message' ? [spaceVisitedAt?.[spaceId], threadReadAt?.[threadId]] : []
  const readAt = Math.max(...[feedReadAt, activityReadAt?.[item.id], ...visited].map((at) => Date.parse(at) || 0))
  return Date.parse(item.at) > readAt
}

export function dailyActivityId(question, userId) {
  return `daily-${question.date || question.text}-${userId}`
}

export function buildFeed({ turns, threads, exchanges, capsules, participants, currentUserId, spaces, nudges, notifState, missedCalls, contactIdentities = {}, question }) {
  const items = []
  const spaceName = (id) => spaces?.find((s) => s.id === id)?.name
  // Older turns carry no spaceId — the room lives on the thread.
  const threadSpace = new Map((threads || []).map((t) => [t.id, t.spaceId]))
  const roomOf = (t) => t.spaceId || threadSpace.get(t.threadId)
  const cutoff = Date.now() - RECENT_WINDOW_MS

  // Keep the latest unread message for a room and sender visible even if a
  // newer message in another thread has already been seen.
  const latestByRoom = new Map()
  for (const turn of turns) {
    if (!turn.user || turn.user === currentUserId || !turn.createdAt) continue
    const spaceId = roomOf(turn)
    if (!spaceId) continue
    const name = spaceName(spaceId)
    const sender = nameOf(participants, turn.user)
    const item = {
      id: `msg-${turn.id}`, kind: 'message', at: turn.createdAt,
      title: name ? `${sender} · ${name}` : sender,
      body: turnPreview(turn),
      link: { type: 'space', spaceId, threadId: turn.threadId, turnId: turn.id },
    }
    const unread = isActivityUnread(item, notifState)
    if (!unread && Date.parse(item.at) < cutoff) continue
    const key = `${spaceId}-${turn.user}`
    const previous = latestByRoom.get(key)
    if (!previous || (unread && !previous.unread)
        || (unread === previous.unread && Date.parse(item.at) > Date.parse(previous.item.at))) {
      latestByRoom.set(key, { item, unread })
    }
  }
  for (const { item } of latestByRoom.values()) items.push(item)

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
      link: { type: 'home', section: 'nudges', id: latest.id },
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
        link: { type: 'home', section: 'exchange', id: ex.id },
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
        link: { type: 'home', section: 'exchange', id: ex.id },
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
      link: { type: 'home', section: 'capsule', id: c.id },
    })
  }

  // Daily question: partner answered, I haven't — completing the pair
  // reveals both answers. Actionable until I answer, then it disappears.
  if (question?.answers && !question.answers[currentUserId]) {
    for (const [uid, answer] of Object.entries(question.answers)) {
      if (uid === currentUserId) continue
      items.push({
        id: dailyActivityId(question, uid),
        kind: 'nudge',
        at: answer.createdAt || null,
        title: `${nameOf(participants, uid)} answered today's question 🔒`,
        body: 'Answer to reveal',
        link: { type: 'home', section: 'question' },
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
      link: { type: 'feed', id: `missed-${call.id}` },
    })
  }

  return items.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 30)
}

export function unreadBySpace({ turns, threads, spaces, currentUserId, notifState }) {
  const threadSpace = new Map((threads || []).map((t) => [t.id, t.spaceId]))
  const counts = Object.fromEntries(spaces.map((space) => [space.id, 0]))
  for (const turn of turns) {
    if (!turn.user || turn.user === currentUserId) continue
    const spaceId = turn.spaceId || threadSpace.get(turn.threadId)
    if (!(spaceId in counts)) continue
    if (isActivityUnread({
      kind: 'message', id: `msg-${turn.id}`, at: turn.createdAt,
      link: { spaceId, threadId: turn.threadId },
    }, notifState)) counts[spaceId] += 1
  }
  return counts
}
