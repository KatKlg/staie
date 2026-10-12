// The prompts forbid em/en dashes (real people don't text with them), but
// models slip. This is the belt-and-braces pass applied to every AI-produced
// string before it reaches the UI.
export function humanizeText(s) {
  if (typeof s !== 'string') return s
  return s
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/,\s*,+/g, ',')
    .replace(/,\s*([.!?])/g, '$1')
    .trim()
}
