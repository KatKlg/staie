import { useEffect, useRef } from 'react'

const AXIS_THRESHOLD = 8
const SWIPE_DISTANCE = 44
const FLICK_DISTANCE = 20
const FLICK_SPEED = 0.28
const DRAG_EXCLUDED = 'input, textarea, select, [contenteditable], [role="slider"], [data-no-swipe]'
const PRESS_EXCLUDED = 'button:not([data-swipe-surface]), a'

export function useHorizontalSwipe({ enabled = true, exclude, onSwipe, onLongPress, onDrag, onDragEnd }) {
  const start = useRef(null)
  const timer = useRef(null)
  const suppressClickUntil = useRef(0)

  useEffect(() => () => clearTimeout(timer.current), [])

  const stopTimer = () => {
    clearTimeout(timer.current)
    timer.current = null
  }

  const finish = () => {
    const touch = start.current
    stopTimer()
    start.current = null
    if (touch?.axis === 'horizontal') onDragEnd?.()
    return touch
  }

  return {
    onTouchStart(event) {
      if (!event.currentTarget.contains(event.target)) return
      finish()
      suppressClickUntil.current = 0
      if (!enabled || event.touches.length !== 1 || event.target.closest?.(DRAG_EXCLUDED)) return
      if (exclude && event.target.closest?.(exclude)) return

      const { identifier, clientX, clientY } = event.touches[0]
      const touch = { identifier, x: clientX, y: clientY, time: event.timeStamp, axis: null, longPressed: false }
      start.current = touch

      if (onLongPress && !event.target.closest?.(PRESS_EXCLUDED)) {
        timer.current = setTimeout(() => {
          touch.longPressed = true
          onLongPress({ x: clientX, y: clientY })
        }, 500)
      }
    },
    onTouchMove(event) {
      const touch = start.current
      if (!touch || touch.longPressed) return
      if (!enabled || event.touches.length !== 1 || event.touches[0].identifier !== touch.identifier) {
        finish()
        return
      }

      const { clientX, clientY } = event.touches[0]
      const dx = clientX - touch.x
      const x = Math.abs(dx)
      const y = Math.abs(clientY - touch.y)
      if (Math.max(x, y) >= AXIS_THRESHOLD) stopTimer()
      const hadAxis = Boolean(touch.axis)
      if (!touch.axis) {
        if (x >= AXIS_THRESHOLD && x > y * 1.15) touch.axis = 'horizontal'
        else if (y >= AXIS_THRESHOLD && y > x) touch.axis = 'vertical'
      }
      if (touch.axis === 'horizontal') {
        onDrag?.(dx, !hadAxis)
      }
    },
    onTouchEnd(event) {
      const touch = finish()
      if (touch?.axis === 'horizontal' || touch?.longPressed) suppressClickUntil.current = performance.now() + 350
      if (touch?.longPressed) {
        if (event.cancelable) event.preventDefault()
        return
      }
      if (!enabled || !touch || touch.axis === 'vertical' || event.touches.length !== 0) return
      const end = Array.from(event.changedTouches).find(({ identifier }) => identifier === touch.identifier)
      if (!end) return

      const dx = end.clientX - touch.x
      const distance = Math.abs(dx)
      const dy = end.clientY - touch.y
      const elapsed = Math.max(1, event.timeStamp - touch.time)
      const flick = distance >= FLICK_DISTANCE && distance / elapsed >= FLICK_SPEED
      if (distance < Math.abs(dy) * 1.15 || (distance < SWIPE_DISTANCE && !flick)) return

      suppressClickUntil.current = performance.now() + 350
      if (event.cancelable) event.preventDefault()
      onSwipe(dx < 0 ? 'left' : 'right')
    },
    onTouchCancel: finish,
    onClickCapture(event) {
      if (performance.now() > suppressClickUntil.current || event.detail === 0 || !event.currentTarget.contains(event.target)) return
      if (event.nativeEvent.sourceCapabilities?.firesTouchEvents === false) return
      suppressClickUntil.current = 0
      event.preventDefault()
      event.stopPropagation()
    },
  }
}
