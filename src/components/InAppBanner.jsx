import { useEffect, useRef, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { navigateActivity } from '../lib/deepLinks'
import { exchangeEvent, playEvents } from '../../functions/activityEvents.mjs'
import { gestureOf } from '../../functions/gestures.mjs'

// Floating banner for activity that lands while you're looking somewhere
// else — Messenger-style. System pushes cover the background case; this is
// the foreground one (sounds are already handled by firestoreSync). Shows a
// partner's fresh message in a room you're not viewing, or a fresh nudge;
// tapping navigates to the source. Auto-hides after a few seconds.

const FRESH_MS = 60_000 // only turns this young count as "just arrived"
const HIDE_AFTER_MS = 4500

function turnPreview(t) {
  if (t.text) return t.text.slice(0, 80)
  if (t.mediaType === 'image') return 'Sent a photo'
  if (t.mediaType === 'audio') return 'Sent a voice message'
  return 'Sent you something'
}

export default function InAppBanner({ covered }) {
  const [banner, setBanner] = useState(null)
  const notificationError = useBridgeStore((state) => state.notificationError)
  const mountedAt = useRef(Date.now())
  const shownIds = useRef(new Set())
  const hideTimer = useRef(null)

  useEffect(() => {
    if (!notificationError) return
    const timer = setTimeout(() => useBridgeStore.setState({ notificationError: null }), HIDE_AFTER_MS)
    return () => clearTimeout(timer)
  }, [notificationError])

  useEffect(() => {
    if (covered) {
      setBanner(null)
      return
    }
    const show = (next) => {
      if (shownIds.current.has(next.id)) return
      shownIds.current.add(next.id)
      setBanner(next)
      clearTimeout(hideTimer.current)
      hideTimer.current = setTimeout(() => setBanner(null), HIDE_AFTER_MS)
    }

    const unsub = useBridgeStore.subscribe((state, prev) => {
      if (state.turns === prev.turns && state.play === prev.play && state.exchanges === prev.exchanges) return
      const me = state.currentUserId
      const nameOf = (id) => state.participants.find((p) => p.id === id)?.name || 'Your person'
      const freshAfter = Math.max(mountedAt.current - FRESH_MS, Date.now() - FRESH_MS)
      const eventRows = (snapshot) => [
        ...playEvents(snapshot.play, snapshot.participants),
        ...snapshot.exchanges.map((exchange) => exchangeEvent(exchange, snapshot.participants)).filter(Boolean),
      ]
      const previousEvents = new Set(eventRows(prev).map((item) => item.id))
      const latestEvent = eventRows(state)
        .filter((item) => item.to === me && !previousEvents.has(item.id) && Date.parse(item.at) >= freshAfter)
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]
      if (latestEvent) {
        show({
          ...latestEvent,
          link: { type: 'home', section: latestEvent.section, id: latestEvent.targetId },
        })
        return
      }

      // Newest fresh partner turn — skip it if you're already in its room.
      const roomOf = (t) => t.spaceId || state.threads.find((th) => th.id === t.threadId)?.spaceId
      let newestTurn = null
      for (const t of state.turns) {
        if (!t.user || t.user === me || !t.createdAt) continue
        const at = new Date(t.createdAt).getTime()
        if (Number.isNaN(at) || at < freshAfter) continue
        if (!newestTurn || at > newestTurn.at) newestTurn = { t, at }
      }
      if (newestTurn) {
        const roomId = roomOf(newestTurn.t)
        if (roomId && roomId !== state.activeSpace) {
          const room = state.spaces.find((s) => s.id === roomId)?.name
          show({
            id: `msg-${newestTurn.t.id}`,
            title: room ? `${nameOf(newestTurn.t.user)} · ${room}` : nameOf(newestTurn.t.user),
            body: turnPreview(newestTurn.t),
            link: { type: 'space', spaceId: roomId, threadId: newestTurn.t.threadId, turnId: newestTurn.t.id },
          })
          return
        }
      }

      // Fresh nudge addressed to me.
      let newestNudge = null
      for (const n of state.play?.nudges || []) {
        if (n.to !== me || !n.createdAt) continue
        const at = new Date(n.createdAt).getTime()
        if (Number.isNaN(at) || at < freshAfter) continue
        if (!newestNudge || at > newestNudge.at) newestNudge = { n, at }
      }
      if (newestNudge && state.activeSpace !== 'home') {
        const gesture = gestureOf(newestNudge.n.type)
        show({
          id: `nudge-${newestNudge.n.id}`,
          title: `${gesture?.emoji || '👋'} ${nameOf(newestNudge.n.from)}`,
          body: gesture?.received || 'sent you a gesture',
          link: { type: 'home', section: 'nudges', id: newestNudge.n.id },
        })
      }
    })

    return () => {
      unsub()
      clearTimeout(hideTimer.current)
    }
  }, [covered])

  if (covered) return null

  if (notificationError) {
    return (
      <div role="status" className="activity-popover rounded-[var(--radius)] border border-[var(--border)] app-surface-popover app-shadow-xl px-4 py-3 text-sm app-text-primary">
        {notificationError}
      </div>
    )
  }
  if (!banner) return null

  const dismiss = () => {
    clearTimeout(hideTimer.current)
    setBanner(null)
  }
  const jump = () => {
    dismiss()
    navigateActivity(banner.link)
  }

  return (
    <div className="activity-popover flex items-start rounded-[var(--radius)] border border-[var(--border)] app-surface-popover app-shadow-xl">
      <button type="button" onClick={jump} className="min-w-0 flex-1 px-4 py-3 text-left">
        <span className="block text-[12px] font-semibold app-text-primary truncate">{banner.title}</span>
        {banner.body && <span className="block text-[11px] app-text-secondary truncate">{banner.body}</span>}
      </button>
      <button
        type="button"
        onClick={dismiss}
        className="h-8 w-8 shrink-0 rounded-full app-text-meta hover:app-text-primary text-[13px] m-1"
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  )
}
