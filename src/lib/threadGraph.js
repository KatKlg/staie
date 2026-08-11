/**
 * Thread graph utilities for conversation threading.
 * Conversations are graphs, not timelines.
 */

export function buildThreadGraph(turns, threadSeeds = []) {
  const threads = new Map()
  const turnsByThread = new Map()

  threadSeeds.forEach((thread) => {
    threads.set(thread.id, {
      id: thread.id,
      name: thread.name,
      topic: thread.topic,
      state: thread.state || 'open',
      kind: thread.kind || 'thread',
      lastDiscussed: thread.lastDiscussed || 'today',
      lastActive: thread.lastDiscussed || new Date().toISOString(),
    })
    turnsByThread.set(thread.id, [])
  })

  turns.forEach((turn) => {
    const threadId = turn.threadId ?? 1
    if (!threads.has(threadId)) {
      threads.set(threadId, {
        id: threadId,
        name: `Thread ${threadId}`,
        topic: 'Unresolved conversation',
        state: 'open',
        kind: 'thread',
        lastDiscussed: turn.time || new Date().toLocaleTimeString(),
        lastActive: turn.time || new Date().toISOString(),
      })
      turnsByThread.set(threadId, [])
    }

    turnsByThread.get(threadId).push(turn)
    threads.get(threadId).lastActive = turn.time || new Date().toISOString()
    threads.get(threadId).lastDiscussed = turn.time || 'today'
  })

  return { threads, turnsByThread }
}

export function getActiveThreads(turns, threadSeeds = []) {
  const { threads } = buildThreadGraph(turns, threadSeeds)
  return Array.from(threads.values())
    .filter((t) => t.state !== 'resolved')
    .sort((a, b) => new Date(b.lastActive) - new Date(a.lastActive))
}
