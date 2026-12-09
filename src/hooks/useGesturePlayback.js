import { useEffect, useRef, useState } from 'react'

const playedByRoom = new Map()

function wasPlayed(key, id) {
  if (playedByRoom.get(key) === id) return true
  try {
    return localStorage.getItem(key) === id
  } catch {
    return false
  }
}

function rememberPlayback(key, id) {
  playedByRoom.set(key, id)
  try {
    localStorage.setItem(key, id)
  } catch { /* Playback is still remembered for this session. */ }
}

export function useGesturePlayback({ userId, partnerId, id, eligible, covered }) {
  const stageRef = useRef(null)
  const [playingId, setPlayingId] = useState(null)
  const [settledId, setSettledId] = useState(null)
  const key = `staie-played-gesture:${JSON.stringify([userId, partnerId])}`

  useEffect(() => {
    setPlayingId(null)
    setSettledId(null)
    const stage = stageRef.current
    if (!stage || !id || !eligible || covered || wasPlayed(key, id)) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let inView = false
    const update = () => {
      if (!inView || document.hidden || wasPlayed(key, id)) {
        setPlayingId(null)
      } else if (reducedMotion.matches) {
        rememberPlayback(key, id)
        setPlayingId(null)
        setSettledId(id)
      } else {
        setPlayingId(id)
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.6
      update()
    }, { threshold: 0.6 })

    observer.observe(stage)
    document.addEventListener('visibilitychange', update)
    reducedMotion.addEventListener('change', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
      reducedMotion.removeEventListener('change', update)
    }
  }, [key, id, eligible, covered])

  const playing = Boolean(id && playingId === id && !covered)
  function finishPlayback() {
    if (!playing || document.hidden) return
    rememberPlayback(key, id)
    setPlayingId(null)
    setSettledId(id)
  }

  return { stageRef, playing, settled: Boolean(id && settledId === id), finishPlayback }
}
