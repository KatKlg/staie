// Permute positions, never values. Even identical statements have distinct slots.
// Build once per creation command, outside any retryable transaction.
export function truthOrder(random = Math.random) {
  const order = [0, 1, 2]
  for (let end = order.length - 1; end > 0; end--) {
    const pick = Math.floor(random() * (end + 1))
    const last = order[end]
    order[end] = order[pick]
    order[pick] = last
  }
  return order
}

export function arrangeTruths(statements, lieIndex, order = truthOrder()) {
  return { statements: order.map(index => statements[index]), lieIndex: order.indexOf(lieIndex) }
}
