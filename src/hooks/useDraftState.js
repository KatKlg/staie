import { useState, useCallback } from 'react'

export function useDraftState() {
  const [draft, setDraft] = useState('')
  const [versions, setVersions] = useState([])

  const saveVersion = useCallback((text) => {
    setVersions((prev) => [...prev, { text, timestamp: new Date().toISOString() }])
  }, [])

  const clearDraft = useCallback(() => {
    setDraft('')
  }, [])

  return { draft, setDraft, versions, saveVersion, clearDraft }
}
