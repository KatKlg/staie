export function capsuleUnlocked(capsule, exchanges, now = Date.now()) {
  if (capsule.unlockType === 'time') return now >= Date.parse(capsule.unlockAt)
  return exchanges.find((exchange) => exchange.id === capsule.exchangeId)?.status === 'completed'
}
