const clockOptions = { hour: '2-digit', minute: '2-digit' }
const localClock = new Intl.DateTimeFormat(undefined, clockOptions)
const utcClock = new Intl.DateTimeFormat(undefined, { ...clockOptions, timeZone: 'UTC' })
const senderClocks = new Map()
const relativeTime = new Intl.RelativeTimeFormat(undefined, { numeric: 'always' })

export function messageClockData(createdAt) {
  const date = new Date(createdAt)
  return {
    senderTimeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone || null,
    senderUtcOffsetMinutes: -date.getTimezoneOffset(),
  }
}

function senderClock(zone) {
  if (!senderClocks.has(zone)) {
    try {
      senderClocks.set(zone, new Intl.DateTimeFormat(undefined, { ...clockOptions, timeZone: zone }))
    } catch {
      return null
    }
  }
  return senderClocks.get(zone)
}

export function messageTimes(turn) {
  const instant = new Date(turn.createdAt)
  const legacyTime = turn.time || ''
  if (!Number.isFinite(instant.getTime())) return { timestamp: legacyTime, senderTime: legacyTime }

  const timestamp = localClock.format(instant)
  const clock = turn.senderTimeZone && senderClock(turn.senderTimeZone)
  if (clock) return { timestamp, senderTime: clock.format(instant) }
  if (Number.isFinite(turn.senderUtcOffsetMinutes)) {
    const senderLocal = new Date(instant.getTime() + turn.senderUtcOffsetMinutes * 60_000)
    return { timestamp, senderTime: utcClock.format(senderLocal) }
  }

  return { timestamp, senderTime: legacyTime || timestamp }
}

export function messageReceipt(turn, turnReceipts, otherUid) {
  const receipt = turnReceipts?.[turn.id]
  if (otherUid && receipt?.recipientUid === otherUid) {
    if (receipt.seenAt) return { status: 'seen', at: receipt.seenAt }
    if (receipt.deliveredAt) return { status: 'delivered', at: receipt.deliveredAt }
  }
  return { status: 'sent', at: turn.createdAt || null }
}

export function receiptTimeAgo(at, now = Date.now()) {
  const time = Date.parse(at)
  if (!Number.isFinite(time)) return ''
  const seconds = Math.max(0, Math.floor((now - time) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return relativeTime.format(-seconds, 'second')
  if (seconds < 3600) return relativeTime.format(-Math.floor(seconds / 60), 'minute')
  if (seconds < 86400) return relativeTime.format(-Math.floor(seconds / 3600), 'hour')
  return relativeTime.format(-Math.floor(seconds / 86400), 'day')
}
