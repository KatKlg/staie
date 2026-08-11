import { useState, useCallback } from 'react'

const PREFIXES = {
  reflect: 'It sounds like... ',
  validate: 'I can understand why that felt... ',
  ask: 'What was that like? ',
  share: 'Here is what I experienced: ',
}

export function useKeyboardScaffold() {
  const [active, setActive] = useState(null)

  const toggle = useCallback((type) => {
    setActive((prev) => (prev === type ? null : type))
  }, [])

  const applyToText = useCallback((text) => {
    if (!active) return text
    const prefix = PREFIXES[active]
    if (text.startsWith(prefix)) return text
    return prefix + text.replace(new RegExp(`^(${Object.values(PREFIXES).join('|')})`), '')
  }, [active])

  const stripPrefix = useCallback((text) => {
    return text.replace(new RegExp(`^(${Object.values(PREFIXES).join('|')})`), '')
  }, [])

  return { active, toggle, applyToText, stripPrefix, prefixes: PREFIXES }
}
