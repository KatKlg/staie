import { useEffect } from 'react'
import { publishSeenTurns } from '../lib/receiptSync'
import { useAuthStore } from '../stores/useAuthStore'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useCallStore } from '../stores/useCallStore'

export function useVisibleMessageReceipts(scrollRef, turns, covered=false) {
  const signedIn = useAuthStore((s) => s.status === 'signed-in' && s.dataStatus === 'ready')
  const currentUserId = useBridgeStore((s) => s.currentUserId)
  const readReceipts = useBridgeStore((s) => s.notifPrefs.readReceipts)
  const drawerOpen = useBridgeStore((s) => s.peopleOpen || s.settingsOpen)
  const callOpen = useCallStore((s) => s.phase !== 'idle' && !s.minimized)

  useEffect(() => {
    const root = scrollRef.current
    if (covered || !root || drawerOpen || callOpen || typeof IntersectionObserver === 'undefined') return

    const incoming = new Map(turns.filter((turn) => turn.user && turn.user !== currentUserId)
      .map((turn) => [String(turn.id), turn]))
    if (!incoming.size) return

    const rows = [...root.querySelectorAll('[data-turn-id]')].filter((row) => incoming.has(row.dataset.turnId))
    const timers = new Map()
    const stop = (row) => {
      clearTimeout(timers.get(row))
      timers.delete(row)
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const row = entry.target
        if (document.hidden || !entry.isIntersecting) {
          stop(row)
        } else if (!timers.has(row)) {
          timers.set(row, setTimeout(() => {
            timers.delete(row)
            if (document.hidden || !row.isConnected) return
            const bounds = row.getBoundingClientRect()
            const viewport = root.getBoundingClientRect()
            const visibleHeight = Math.min(bounds.bottom, viewport.bottom) - Math.max(bounds.top, viewport.top)
            if (viewport.height && visibleHeight > 0 && row.getClientRects().length) {
              const turn = incoming.get(row.dataset.turnId)
              const { markThreadRead, turnReceipts } = useBridgeStore.getState()
              if (turn.threadId) markThreadRead(turn.threadId, turn.createdAt)
              if (signedIn && readReceipts && !turnReceipts?.[turn.id]?.seenAt) publishSeenTurns([turn.id])
              observer.unobserve(row)
            }
          }, 180))
        }
      }
    }, { root, threshold: [0, 0.01] })

    const observeVisible = () => {
      for (const row of rows) {
        stop(row)
        observer.unobserve(row)
        if (!document.hidden) observer.observe(row)
      }
    }
    observeVisible()
    document.addEventListener('visibilitychange', observeVisible)
    return () => {
      observer.disconnect()
      for (const row of timers.keys()) stop(row)
      document.removeEventListener('visibilitychange', observeVisible)
    }
  }, [covered, scrollRef, turns, signedIn, currentUserId, readReceipts, drawerOpen, callOpen])
}
