export function sortByCreatedAt(items, direction = 'asc') {
  return [...items].sort((a, b) => {
    const aDate = a.createdAt ? new Date(a.createdAt).getTime() : Number(a.id) || 0
    const bDate = b.createdAt ? new Date(b.createdAt).getTime() : Number(b.id) || 0
    return direction === 'asc' ? aDate - bDate : bDate - aDate
  })
}
