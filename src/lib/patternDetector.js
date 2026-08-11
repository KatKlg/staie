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

const PATTERNS = {
  DEFEND_BEFORE_UNDERSTAND: {
    name: 'Defend-before-understand',
    desc: 'A turn contains Defending intention or Explaining / Clarifying before the other person has confirmed feeling understood. This can extend the loop by several extra turns.',
  },
  SHARE_TO_DRIFT: {
    name: 'Share → drift',
    desc: 'One person shares an experience, and the next turn changes topic or explains without first asking a curiosity question.',
  },
  WITHDRAW_AFTER_SHARE: {
    name: 'Share → withdraw',
    desc: 'One person shares something vulnerable, and the next response withdraws or offers only a short closure, leaving the thread unfinished.',
  },
  REPEAT_TOPIC: {
    name: 'Returning topic',
    desc: 'A thread keeps reopening without reaching resolution. This may mean the underlying need has not been addressed.',
  },
}

const ILLUSTRATIVE_PATTERNS = [
  {
    name: 'Framework-first vs. Example-first',
    desc: 'One person wants to agree on the communication framework before analyzing examples; the other wants to start with concrete examples. Both are valid; the mismatch creates a meta-loop.',
    frequency: 'Illustrative',
    detected: false,
    illustrative: true,
  },
]

/**
 * Detect interaction patterns from the conversation turns.
 * Returns an array of patterns with frequency counts.
 */
export function detectPatterns(turns, threads = []) {
  const matches = {
    [PATTERNS.DEFEND_BEFORE_UNDERSTAND.name]: 0,
    [PATTERNS.SHARE_TO_DRIFT.name]: 0,
    [PATTERNS.WITHDRAW_AFTER_SHARE.name]: 0,
    [PATTERNS.REPEAT_TOPIC.name]: 0,
  }

  for (let i = 0; i < turns.length - 1; i++) {
    const current = turns[i]
    const next = turns[i + 1]
    const currentMoves = current?.analysis?.moves || []
    const nextMoves = next?.analysis?.moves || []

    // Defend-before-understand: next turn defends or explains without validating/asking first
    if (nextMoves.includes(MOVES.DEFENDING) || nextMoves.includes(MOVES.EXPLAINING)) {
      const understood = nextMoves.includes(MOVES.VALIDATING) || nextMoves.includes(MOVES.ASKING)
      if (!understood) {
        matches[PATTERNS.DEFEND_BEFORE_UNDERSTAND.name]++
      }
    }

    // Share → drift: current shares, next changes topic or explains without asking
    if (currentMoves.includes(MOVES.SHARING) && nextMoves.includes(MOVES.CHANGING_TOPIC)) {
      matches[PATTERNS.SHARE_TO_DRIFT.name]++
    }

    // Share → withdraw: current shares, next withdraws
    if (currentMoves.includes(MOVES.SHARING) && nextMoves.includes(MOVES.WITHDRAWING)) {
      matches[PATTERNS.WITHDRAW_AFTER_SHARE.name]++
    }
  }

  // Repeated topics: count threads that are open and have many turns, or unresolved threads
  threads.forEach((thread) => {
    if (thread.state !== 'resolved') {
      const threadTurns = turns.filter((t) => t.threadId === thread.id)
      if (threadTurns.length > 3) {
        matches[PATTERNS.REPEAT_TOPIC.name]++
      }
    }
  })

  const detected = Object.entries(PATTERNS).map(([key, pattern]) => ({
    ...pattern,
    frequency: matches[pattern.name] > 0 ? `${matches[pattern.name]} time${matches[pattern.name] === 1 ? '' : 's'} recently` : 'Not seen recently',
    detected: matches[pattern.name] > 0,
  }))

  return [...detected, ...ILLUSTRATIVE_PATTERNS]
}

/**
 * Summarize a pattern into a short insight sentence.
 */
export function summarizePattern(pattern) {
  if (pattern.illustrative) return null
  if (!pattern.detected) return null
  if (pattern.name === PATTERNS.DEFEND_BEFORE_UNDERSTAND.name) {
    return 'Intentions were explained before understanding was confirmed.'
  }
  if (pattern.name === PATTERNS.SHARE_TO_DRIFT.name) {
    return 'A shared experience was followed by a topic change or explanation without curiosity.'
  }
  if (pattern.name === PATTERNS.WITHDRAW_AFTER_SHARE.name) {
    return 'A vulnerable share was met with withdrawal or a short closing response.'
  }
  if (pattern.name === PATTERNS.REPEAT_TOPIC.name) {
    return 'A thread keeps returning, suggesting the underlying need has not been addressed.'
  }
  return null
}
