import { useLayoutEffect, useRef } from 'react'
import { usePerspective } from './perspective/PerspectiveHost'
import { useHorizontalSwipe } from '../hooks/useHorizontalSwipe'
import { useBridgeStore } from '../stores/useBridgeStore'

const EXCLUDED_SURFACES = '[data-room-swipe-exclude], [role="dialog"], .fixed'

export default function RoomSwipe({ header, children }) {
  const { activeSpace, spaces, goHome, setSpace, peopleOpen, settingsOpen, selectionMode, threadSelectionMode } = useBridgeStore()
  const {visible}=usePerspective()
  const stage = useRef(null)
  const animation = useRef(null)
  const pending = useRef(null)
  const dragOrigin = useRef(0)
  const roomIds = ['home', ...spaces.map((room) => room.id)]
  const index = roomIds.indexOf(activeSpace)
  const next = index >= 0 ? roomIds[index + 1] : undefined
  const previous = roomIds[index - 1]

  const touchHandlers = useHorizontalSwipe({
    enabled: !peopleOpen && !settingsOpen && !selectionMode && !threadSelectionMode,
    exclude: EXCLUDED_SURFACES,
    onDrag: (distance, starting) => {
      const element = stage.current
      if (!element) return
      if (starting) {
        const transform = getComputedStyle(element).transform
        dragOrigin.current = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m41
        animation.current?.cancel()
        element.setAttribute('data-dragging', '')
      }
      const canMove = distance < 0 ? next : previous
      const offset = canMove ? Math.min(104, Math.abs(distance)) : Math.min(24, Math.abs(distance) * 0.25)
      element.style.setProperty('--swipe-x', `${dragOrigin.current + Math.sign(distance) * offset}px`)
    },
    onDragEnd: () => {
      stage.current?.removeAttribute('data-dragging')
      stage.current?.style.removeProperty('--swipe-x')
    },
    onSwipe: (direction) => {
      const target = direction === 'left' ? next : previous
      if (!target) return
      pending.current = { target, direction }
      if (target === 'home') goHome()
      else setSpace(target)
    },
  })

  useLayoutEffect(() => {
    const element = stage.current
    const swipe = pending.current?.target === activeSpace ? pending.current : null
    pending.current = null
    element.toggleAttribute('data-room-swipe-entry', Boolean(swipe))
    if (!swipe) return

    const offset = swipe.direction === 'left' ? 78 : -78
    const entry = element.animate(
      [{ transform: `translate3d(${offset}px, 0, 0)` }, { transform: 'none' }],
      { duration: 185, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' },
    )
    animation.current = entry
    return () => entry.cancel()
  }, [activeSpace])

  return (
    <div {...touchHandlers} className={visible ? "hidden" : "flex min-h-0 flex-1 touch-pan-y flex-col"}>
      {header}
      <main ref={stage} className="room-swipe-stage relative min-h-0 flex-1">
        {children}
      </main>
    </div>
  )
}
