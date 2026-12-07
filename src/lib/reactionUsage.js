import { doc, increment, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from './firebase'

const DEFAULT_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🙏']
const workspaceUsage = new Map()
const emojiTones = new Map()

function demoKey(userId) {
  return `staie-reaction-usage-v1:demo:${encodeURIComponent(userId)}`
}

function usageDocument(ownerUid, contactUid) {
  const workspace = contactUid ? `contact-${encodeURIComponent(contactUid)}` : 'solo'
  return doc(db, 'users', ownerUid, 'reactionUsage', workspace)
}

export function readDemoReactionUsage(userId) {
  try {
    const stored = JSON.parse(localStorage.getItem(demoKey(userId)) || '{}')
    return stored && typeof stored === 'object' ? stored : {}
  } catch {
    return {}
  }
}

export function readWorkspaceReactionUsage(ownerUid, contactUid) {
  return workspaceUsage.get(usageDocument(ownerUid, contactUid).path) || {}
}

function usedAtMs(lastUsed) {
  return Number(lastUsed?.toMillis?.() ?? lastUsed) || 0
}

export function listenToReactionUsage(ownerUid, contactUid, onUpdate) {
  const ref = usageDocument(ownerUid, contactUid)
  return onSnapshot(ref, (snapshot) => {
    const usage = { ...workspaceUsage.get(ref.path) }
    for (const [emoji, entry] of Object.entries(snapshot.data({ serverTimestamps: 'estimate' })?.uses || {})) {
      usage[emoji] = {
        count: Math.max(Number(entry.count) || 0, Number(usage[emoji]?.count) || 0),
        lastUsed: Math.max(usedAtMs(entry.lastUsed), usedAtMs(usage[emoji]?.lastUsed)),
      }
    }
    workspaceUsage.set(ref.path, usage)
    onUpdate(usage)
  }, (error) => console.warn('Could not read reaction preferences:', error))
}

export function recordReactionUsage(ownerUid, contactUid, userId, emoji) {
  if (ownerUid) {
    const ref = usageDocument(ownerUid, contactUid)
    const usage = workspaceUsage.get(ref.path) || {}
    workspaceUsage.set(ref.path, {
      ...usage,
      [emoji]: { count: (Number(usage[emoji]?.count) || 0) + 1, lastUsed: Date.now() },
    })
    // Increment one exact emoji without replacing totals from another device.
    setDoc(ref, {
      uses: { [emoji]: { count: increment(1), lastUsed: serverTimestamp() } },
    }, { merge: true }).catch((error) => console.warn('Could not save reaction preference:', error))
    return
  }

  try {
    const current = readDemoReactionUsage(userId)
    current[emoji] = { count: (Number(current[emoji]?.count) || 0) + 1, lastUsed: Date.now() }
    localStorage.setItem(demoKey(userId), JSON.stringify(current))
  } catch {
    // Reactions themselves still work when local preferences cannot be saved.
  }
}

function toneKey(ownerUid, userId) {
  const account = ownerUid ? `user:${ownerUid}` : `demo:${userId}`
  return `staie-emoji-tones-v1:${account}`
}

function toneDocument(ownerUid) {
  return doc(db, 'users', ownerUid, 'reactionPreferences', 'emojiTones')
}

export function readEmojiTones(ownerUid, userId) {
  const key = toneKey(ownerUid, userId)
  if (emojiTones.has(key)) return emojiTones.get(key)
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {}
  } catch {
    return {}
  }
}

function cacheEmojiTones(ownerUid, userId, tones) {
  const key = toneKey(ownerUid, userId)
  emojiTones.set(key, tones)
  try {
    localStorage.setItem(key, JSON.stringify(tones))
  } catch {
    // The preference remains available in memory when storage is disabled.
  }
}

export function listenToEmojiTones(ownerUid, userId, onUpdate) {
  return onSnapshot(toneDocument(ownerUid), (snapshot) => {
    const tones = snapshot.data()?.tones
    if (!tones && snapshot.metadata.fromCache) return
    cacheEmojiTones(ownerUid, userId, tones || {})
    onUpdate(tones || {})
  }, (error) => console.warn('Could not read emoji tones:', error))
}

export function recordEmojiTone(ownerUid, userId, baseEmoji, emoji) {
  cacheEmojiTones(ownerUid, userId, { ...readEmojiTones(ownerUid, userId), [baseEmoji]: emoji })
  if (ownerUid) {
    setDoc(toneDocument(ownerUid), { tones: { [baseEmoji]: emoji } }, { merge: true })
      .catch((error) => console.warn('Could not sync emoji tone:', error))
  }
}

export function favoriteReactions(usage, turns, userId, tones = {}) {
  const existing = new Map()
  for (const turn of turns) {
    const emoji = turn.reactions?.[userId]
    if (typeof emoji === 'string' && emoji) existing.set(emoji, (existing.get(emoji) || 0) + 1)
  }

  // Existing messages provide a baseline for accounts that predate usage
  // history. Use the higher count so new saved reactions aren't double-counted.
  const candidates = new Set([...Object.keys(usage), ...existing.keys()])
  const ranked = Array.from(candidates, (emoji) => {
    const { count, lastUsed } = usage[emoji] || {}
    return {
      emoji,
      count: Math.max(Number(count) || 0, existing.get(emoji) || 0),
      lastUsed: usedAtMs(lastUsed),
    }
  }).sort((a, b) => b.count - a.count || b.lastUsed - a.lastUsed || a.emoji.localeCompare(b.emoji))

  return [...new Set([...ranked.map(({ emoji }) => emoji), ...DEFAULT_REACTIONS.map((emoji) => tones[emoji] || emoji)])].slice(0, 6)
}
