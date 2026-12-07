export function keepTabVisible(strip, tab) {
  if (!strip || !tab) return
  const left = strip.scrollLeft
  const right = left + strip.clientWidth
  const tabRight = tab.offsetLeft + tab.offsetWidth
  const offset = tab.offsetLeft < left ? tab.offsetLeft - left : Math.max(0, tabRight - right)
  strip.scrollTo({
    left: left + offset,
    behavior: offset && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto',
  })
}
