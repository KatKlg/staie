import { exchangeEvent, playEvents } from '../../functions/activityEvents.mjs'
import { gestureOf } from '../../functions/gestures.mjs'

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

export function buildFeed({ turns, threads, exchanges, capsules, participants, currentUserId, spaces, nudges, notifState, missedCalls, contactIdentities = {}, play }) {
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
    const gesture = gestureOf(latest.type)
    items.push({
      id: `nudge-${latest.id}`,
      kind: 'nudge',
      at: latest.createdAt,
      title: `${gesture?.emoji || '👋'} · ${nameOf(participants, latest.from)}${gesture ? ` ${gesture.received}` : ''}`,
      body: count > 1 ? `${count} times today` : null,
      link: { type: 'home', section: 'nudges', id: latest.id },
    })
  }

  for (const exchange of exchanges) {
    const event = exchangeEvent(exchange, participants)
    if (!event || event.to !== currentUserId) continue
    items.push({
      id: event.id, kind: 'exchange', at: event.at, title: event.title, body: event.body,
      link: { type: 'home', section: 'exchange', id: event.targetId },
    })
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

  for (const event of playEvents(play, participants)) {
    if (event.to !== currentUserId) continue
    items.push({
      id: event.id, kind: 'nudge', at: event.at, title: event.title, body: event.body,
      link: { type: 'home', section: event.section, id: event.targetId },
    })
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
