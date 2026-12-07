// Last line of defense before AI suggestions reach the UI. Prompts are told
// to respect settled topics, but models slip — this filter drops any
// suggestion that clearly touches a settled/past fact or repeats something
// already asked. One repetitive suggestion damages trust more than no
// suggestion, so when in doubt it drops.

const STOPWORDS = new Set([
  'the', 'a', 'an', 'to', 'of', 'and', 'or', 'is', 'are', 'we', 'you', 'i',
  'it', 'that', 'this', 'what', 'how', 'did', 'do', 'does', 'for', 'on', 'in',
  'at', 'me', 'my', 'your', 'about', 'still', 'going', 'go', 'was', 'were',
  'be', 'been', 'with', 'have', 'has', 'them', 'they', 'their', 'us', 'our',
])

function contentWords(text) {
  return new Set(
    String(text)
      .normalize('NFKC').toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w))
  )
}

// Drops suggestions sharing enough content words with any blocked text.
export function filterSuggestions(suggestions, blockedTexts, minimumShared = 2) {
  if (!Array.isArray(suggestions) || suggestions.length === 0) return suggestions || []
  const blocked = (blockedTexts || []).map(contentWords).filter((s) => s.size > 0)
  if (blocked.length === 0) return suggestions
  return suggestions.filter((suggestion) => {
    const sw = contentWords(suggestion)
    if (sw.size === 0) return true
    return !blocked.some((bw) => {
      let shared = 0
      for (const w of sw) if (bw.has(w)) shared++
      return shared >= minimumShared && shared / Math.min(sw.size, bw.size) >= 0.4
    })
  })
}

export function isSharedJoke(fact) {
  return /^(?:joke|inside[ _-]?joke|callback|running[ _-]?joke)$/i.test(fact?.kind || '')
}

export function filterSharedJokes(suggestions, jokes = []) {
  const shortReferences = jokes.flatMap((text) => {
    const quotes = Array.from(text.matchAll(/["“]([^"”]+)["”]/g), (match) => match[1])
    return contentWords(text).size <= 2 ? [...quotes, text] : quotes
  })
  return filterSuggestions(filterSuggestions(suggestions, jokes), shortReferences, 1)
}

// Texts a suggestion must never touch: plans already done/past.
export function settledFactTexts(memoryFacts) {
  return (memoryFacts || [])
    .filter((f) => f.status === 'done' || f.status === 'past')
    .map((f) => f.text)
}
