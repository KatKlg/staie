const MOVES = {
  SHARING: 'Sharing experience',
  ASKING: 'Asking',
  EXPLAINING: 'Explaining / Clarifying',
  DEFENDING: 'Defending intention',
  VALIDATING: 'Validating',
  REPAIRING: 'Repairing',
  CHANGING_TOPIC: 'Changing topic',
  WITHDRAWING: 'Withdrawing',
}

const WINDOW_SIZE = 10

/**
 * Compute conversation health metrics from recent turns.
 * Returns values 0-100.
 */
export function calculateHealth(turns, threads = [], previousHealth = null) {
  const recentTurns = turns.slice(-WINDOW_SIZE)
  if (recentTurns.length === 0) {
    return {
      connection: 50,
      curiosity: 50,
      understanding: 50,
      defensiveness: 20,
      drift: 20,
    }
  }

  const total = recentTurns.length
  const counts = {
    validating: 0,
    repairing: 0,
    asking: 0,
    sharing: 0,
    defending: 0,
    withdrawing: 0,
    changingTopic: 0,
    explaining: 0,
  }

  recentTurns.forEach((turn) => {
    const moves = turn?.analysis?.moves || []
    moves.forEach((move) => {
      if (move === MOVES.VALIDATING) counts.validating++
      if (move === MOVES.REPAIRING) counts.repairing++
      if (move === MOVES.ASKING) counts.asking++
      if (move === MOVES.SHARING) counts.sharing++
      if (move === MOVES.DEFENDING) counts.defending++
      if (move === MOVES.WITHDRAWING) counts.withdrawing++
      if (move === MOVES.CHANGING_TOPIC) counts.changingTopic++
      if (move === MOVES.EXPLAINING) counts.explaining++
    })
  })

  // Connection: higher when validating, repairing, asking; lower when withdrawing or defending
  const positiveConnection = counts.validating + counts.repairing + counts.asking
  const negativeConnection = counts.withdrawing + counts.defending
  const connection = clamp(50 + ((positiveConnection - negativeConnection) / total) * 50)

  // Curiosity: driven by asking moves
  const curiosity = clamp(50 + ((counts.asking - total * 0.2) / total) * 50)

  // Understanding: higher when validating and asking; lower when defending or changing topic without asking
  const understanding = clamp(50 + ((counts.validating + counts.asking - counts.defending - counts.changingTopic) / total) * 50)

  // Defensiveness: higher when defending or explaining dominates
  const defensiveness = clamp(20 + ((counts.defending + counts.explaining * 0.5) / total) * 80)

  // Topic drift: higher when many threads are unresolved or there are many topic changes
  const unresolvedThreads = threads.filter((t) => t.state !== 'resolved').length
  const drift = clamp(20 + (counts.changingTopic / total) * 40 + Math.min(unresolvedThreads * 8, 40))

  // Thread-level tension from AI thread summaries: unresolved needs and tension lower connection/understanding
  const threadScores = threads.reduce(
    (acc, thread) => {
      const analysis = thread?.analysis
      if (!analysis) return acc
      if (analysis.tension) acc.tensionCount++
      if (analysis.openNeed) acc.needCount++
      if (typeof analysis.confidence === 'number') {
        acc.confidenceSum += analysis.confidence
        acc.confidenceCount++
      }
      return acc
    },
    { tensionCount: 0, needCount: 0, confidenceSum: 0, confidenceCount: 0 }
  )

  const threadCount = threads.length || 1
  const tensionRatio = threadScores.tensionCount / threadCount
  const needRatio = threadScores.needCount / threadCount
  const avgThreadConfidence =
    threadScores.confidenceCount > 0 ? threadScores.confidenceSum / threadScores.confidenceCount : 70

  // Reduce connection and understanding when threads carry unresolved tension or needs
  const connectionWithThreads = clamp(connection - tensionRatio * 25 - needRatio * 15)
  const understandingWithThreads = clamp(
    understanding - (100 - avgThreadConfidence) * 0.2 - tensionRatio * 15
  )
  const driftWithThreads = clamp(drift + needRatio * 10)

  const raw = { connection: connectionWithThreads, curiosity, understanding: understandingWithThreads, defensiveness, drift: driftWithThreads }

  // Smooth with previous health if available to avoid jitter
  if (previousHealth) {
    return Object.fromEntries(
      Object.entries(raw).map(([key, value]) => [key, Math.round(previousHealth[key] * 0.3 + value * 0.7)])
    )
  }

  return raw
}

function clamp(value) {
  return Math.max(0, Math.min(100, Math.round(value)))
}

/**
 * Record a health snapshot.
 */
export function addHealthSnapshot(snapshots, health) {
  return [...snapshots, { ...health, timestamp: new Date().toISOString() }].slice(-50)
}
