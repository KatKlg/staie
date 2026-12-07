import { useEffect, useRef } from 'react'

const MOVEMENT_THRESHOLD = 10
const SWIPE_THRESHOLD = 48
const INTERACTIVE_TARGET = 'button:not([data-swipe-surface]), a, input, textarea, select, [contenteditable], [role="slider"], [data-no-swipe]'

export function useHorizontalSwipe({ enabled = true, onSwipe, onLongPress }) {
  const start = useRef(null)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const stopTimer = () => {
    clearTimeout(timer.current)
    timer.current = null
  }

  const cancel = () => {
    stopTimer()
    start.current = null
  }

  return {
    onTouchStart(event) {
      cancel()
      if (!enabled || event.touches.length !== 1 || event.target.closest?.(INTERACTIVE_TARGET)) return

      const { identifier, clientX, clientY } = event.touches[0]
      const touch = { identifier, x: clientX, y: clientY, axis: null, longPressed: false }
      start.current = touch

      if (onLongPress) {
        timer.current = setTimeout(() => {
          touch.longPressed = true
          onLongPress({ x: clientX, y: clientY })
        }, 500)
      }
    },
    onTouchMove(event) {
      if (!start.current) return
      if (event.touches.length !== 1) {
        cancel()
        return
      }

      const { clientX, clientY } = event.touches[0]
      const touch = start.current
      const x = Math.abs(clientX - touch.x)
      const y = Math.abs(clientY - touch.y)
      if (Math.max(x, y) < MOVEMENT_THRESHOLD) return

      stopTimer()
      if (!touch.axis) {
        if (x > y * 1.25) touch.axis = 'horizontal'
        else if (y > x) touch.axis = 'vertical'
      }
    },
    onTouchEnd(event) {
      const touch = start.current
      cancel()
      if (!touch || event.touches.length !== 0) return

      if (touch.longPressed) {
        if (event.cancelable) event.preventDefault()
        return
      }

      const end = Array.from(event.changedTouches).find(({ identifier }) => identifier === touch.identifier)
      if (!enabled || !end || touch.axis === 'vertical') return

      const dx = end.clientX - touch.x
      const dy = end.clientY - touch.y
      if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy) * 1.5) return

      if (event.cancelable) event.preventDefault()
      onSwipe(dx < 0 ? 'left' : 'right')
    },
    onTouchCancel: cancel,
  }
}
