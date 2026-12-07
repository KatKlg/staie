import { useEffect } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

export function activityAttributes(id, at) {
  return {
    'data-activity-id': id,
    'data-activity-at': at,
  }
}

export function useVisibleActivity(rootRef, enabled = true) {
  const drawerOpen = useBridgeStore((state) => state.peopleOpen || state.settingsOpen)
  useEffect(() => {
    const root = rootRef.current
    if (!root || !enabled || drawerOpen || typeof IntersectionObserver === 'undefined') return

    const timers = new Map()
    const stop = (node) => {
      clearTimeout(timers.get(node))
      timers.delete(node)
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const node = entry.target
        stop(node)
        if (document.hidden || !entry.isIntersecting) continue
        timers.set(node, setTimeout(() => {
          timers.delete(node)
          if (document.hidden || !node.isConnected) return
          const element = node.getBoundingClientRect()
          const viewport = root.getBoundingClientRect()
          if (Math.min(element.bottom, viewport.bottom) <= Math.max(element.top, viewport.top)) return
          const { activityId, activityAt } = node.dataset
          useBridgeStore.getState().markActivityRead(activityId, activityAt)
        }, 180))
      }
    }, { root })
    const observe = () => {
      observer.disconnect()
      for (const node of timers.keys()) stop(node)
      if (document.hidden) return
      root.querySelectorAll('[data-activity-id][data-activity-at]').forEach((node) => observer.observe(node))
    }
    const mutation = new MutationObserver(observe)
    mutation.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-activity-id', 'data-activity-at'] })
    document.addEventListener('visibilitychange', observe)
    observe()
    return () => {
      for (const node of timers.keys()) stop(node)
      observer.disconnect()
      mutation.disconnect()
      document.removeEventListener('visibilitychange', observe)
    }
  }, [rootRef, enabled, drawerOpen])
}
