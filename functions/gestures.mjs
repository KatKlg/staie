export const gestures = [
  { type: 'wave', emoji: '👋', label: 'Wave', sent: 'waved', received: 'waved at you' },
  { type: 'hug', emoji: '🤗', label: 'Hug', sent: 'sent a hug', received: 'sent you a hug' },
  { type: 'thinking', emoji: '💭', label: 'Thinking of you', sent: 'sent a thought', received: 'is thinking of you' },
  { type: 'miss', emoji: '🌙', label: 'Miss you', sent: 'sent “Miss you”', received: 'misses you' },
  { type: 'kiss', emoji: '💋', label: 'Kiss', sent: 'sent a kiss', received: 'sent you a kiss' },
  { type: 'love', emoji: '🤍', label: 'Love you', sent: 'sent “Love you”', received: 'sent you “Love you”' },
]

export function gestureOf(type) {
  return gestures.find((gesture) => gesture.type === type)
}
