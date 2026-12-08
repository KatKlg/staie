import { useEffect, useMemo, useRef, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useAuthStore } from '../stores/useAuthStore'
import { useCallStore } from '../stores/useCallStore'
import { buildFeed, isActivityUnread } from '../lib/notifFeed'
import { navigateActivity } from '../lib/deepLinks'
import { activityAttributes, useVisibleActivity } from '../hooks/useVisibleActivity'
import InAppBanner from './InAppBanner'

function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export default function NotificationBell() {
  const {
    turns, threads, exchanges, capsules, participants, currentUserId, spaces, play,
    notifState, markFeedRead, homeActivity,
  } = useBridgeStore()
  const [open, setOpen] = useState(false)
  const anchorRef = useRef(null)
  const listRef = useRef(null)
  const bellRef = useRef(null)
  const panelRef = useRef(null)
  const requestedItem = homeActivity?.section === 'feed' ? homeActivity.id : null
  useVisibleActivity(listRef, open)
  const missedCalls = useCallStore((s) => s.missedCalls)
  const contactIdentities = useAuthStore((s) => s.contactIdentities)

  const feed = useMemo(
    () => buildFeed({
      turns, threads, exchanges, capsules, participants, currentUserId, spaces,
      nudges: play?.nudges, notifState, missedCalls, contactIdentities,
      play,
    }),
    [turns, threads, exchanges, capsules, participants, currentUserId, spaces, play, notifState, missedCalls, contactIdentities]
  )
  const unread = feed.filter((item) => isActivityUnread(item, notifState)).length
  const requestedEventExists = feed.some((item) => item.id === requestedItem)

  useEffect(() => {
    if (requestedItem) setOpen(true)
  }, [homeActivity, requestedItem])

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus({ preventScroll: true })
    const closeOutside = (event) => {
      if (!anchorRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      if (panelRef.current?.contains(document.activeElement) || document.activeElement === document.body) {
        bellRef.current?.focus({ preventScroll: true })
      }
    }
  }, [open])

  useEffect(() => {
    if (!open || !requestedEventExists) return
    listRef.current?.querySelector(`[data-activity-id="${CSS.escape(requestedItem)}"]`)
      ?.scrollIntoView({ block: 'center' })
  }, [open, requestedItem, requestedEventExists])

  const jump = (item) => {
    if (item.link.type === 'feed') return
    setOpen(false)
    navigateActivity(item.link)
  }

  return (
    <div ref={anchorRef} className="relative" onKeyDown={(event) => {
      if (open && event.key === 'Escape') setOpen(false)
    }}>
      <button
        ref={bellRef}
        onClick={() => setOpen((v) => !v)}
        className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary hover:app-surface-tertiary transition-all press-scale flex items-center justify-center"
        title="Activity"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full app-accent-bg text-[9px] font-bold flex items-center justify-center app-shadow-sm">
            {unread > 99 ? '99' : unread}
          </span>
        )}
      </button>

      <InAppBanner covered={open} />
      {open && (
          <div role="dialog" aria-label="Activity" ref={panelRef} tabIndex={-1}
            className="activity-popover flex min-h-0 flex-col overflow-hidden rounded-[var(--radius)] border border-[var(--border)] app-surface-popover app-shadow-xl outline-none">
            <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-2.5">
              <span className="font-display text-[15px] app-text-primary">Activity</span>
              <div className="flex items-center gap-3">
              {unread > 0 && (
                <button
                  onClick={markFeedRead}
                  className="text-[11px] app-accent hover:opacity-75 transition-opacity press-scale"
                >
                  Mark all read
                </button>
              )}
                <button type="button" aria-label="Close activity" onClick={() => setOpen(false)}
                  className="h-8 w-8 rounded-full app-text-secondary hover:app-surface-secondary press-scale">×</button>
              </div>
            </div>

            <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto app-scrollbar px-2 pb-2">
              {feed.length === 0 ? (
                <p className="text-[12px] app-text-meta text-center py-6">
                  Nothing yet. New messages, asks, and capsules show up here.
                </p>
              ) : (
                feed.map((item) => {
                  const isUnread = isActivityUnread(item, notifState)
                  const Row = item.link.type === 'feed' ? 'div' : 'button'
                  return (
                    <Row
                      key={item.id}
                      {...(item.link.type === 'feed' ? activityAttributes(item.id, item.at) : {})}
                      onClick={item.link.type === 'feed' ? undefined : () => jump(item)}
                      className={`w-full flex items-start gap-2.5 px-2.5 py-2.5 rounded-[var(--radius-sm)] text-left hover:app-surface-secondary transition-colors ${requestedItem === item.id ? 'app-accent-light' : ''}`}
                    >
                      <span className="flex-1 min-w-0">
                        <span className={`block text-[12px] truncate ${isUnread ? 'font-semibold app-text-primary' : 'app-text-secondary'}`}>
                          {item.title}
                        </span>
                        {item.body && <span className="block text-[11px] app-text-meta truncate">{item.body}</span>}
                      </span>
                      <span className="flex flex-col items-end gap-1 flex-shrink-0">
                        {item.at && <span className="text-[10px] app-text-meta">{timeAgo(item.at)}</span>}
                        {isUnread && <span className="w-1.5 h-1.5 rounded-full app-accent-bg" />}
                      </span>
                    </Row>
                  )
                })
              )}
            </div>
          </div>
      )}
    </div>
  )
}
