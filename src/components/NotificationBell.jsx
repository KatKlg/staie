import { useMemo, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { useCallStore } from '../stores/useCallStore'
import { buildFeed, unreadFeedCount } from '../lib/notifFeed'
import { playNotifSound, NOTIF_SOUND_OPTIONS } from '../lib/notifSounds'

function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

const PREF_ROWS = [
  { kind: 'message', label: 'Messages' },
  { kind: 'nudge', label: 'Nudges' },
  { kind: 'exchange', label: 'Asks' },
  { kind: 'capsule', label: 'Capsules' },
]

export default function NotificationBell() {
  const {
    turns, threads, exchanges, capsules, participants, currentUserId, spaces, play,
    notifState, notifPrefs, markFeedRead, setNotifPref, setSpace, selectThread, goHome,
  } = useBridgeStore()
  const [open, setOpen] = useState(false)
  const missedCalls = useCallStore((s) => s.missedCalls)

  const feed = useMemo(
    () => buildFeed({
      turns, threads, exchanges, capsules, participants, currentUserId, spaces,
      nudges: play?.nudges, spaceVisitedAt: notifState.spaceVisitedAt, missedCalls,
      question: play?.question,
    }),
    [turns, threads, exchanges, capsules, participants, currentUserId, spaces, play, notifState.spaceVisitedAt, missedCalls]
  )
  const unread = unreadFeedCount(feed, notifState.feedReadAt)
  const readSince = notifState.feedReadAt ? new Date(notifState.feedReadAt).getTime() : 0

  const jump = (item) => {
    markFeedRead()
    setOpen(false)
    if (item.link.type === 'space' && item.link.spaceId) {
      setSpace(item.link.spaceId)
      if (item.link.threadId) selectThread(item.link.threadId)
    } else {
      goHome()
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full app-surface-secondary border border-[var(--border)] app-text-secondary hover:app-text-primary hover:app-surface-tertiary transition-all press-scale flex items-center justify-center"
        title="Activity"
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

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] z-50 rounded-[var(--radius)] border border-[var(--border)] app-surface-popover app-shadow-xl float-up flex flex-col max-h-[70vh]">
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5">
              <span className="font-display text-[15px] app-text-primary">Activity</span>
              {unread > 0 && (
                <button
                  onClick={markFeedRead}
                  className="text-[11px] app-accent hover:opacity-75 transition-opacity press-scale"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto app-scrollbar px-2 pb-2">
              {feed.length === 0 ? (
                <p className="text-[12px] app-text-meta text-center py-6">
                  Nothing yet — new messages, asks, and capsules show up here.
                </p>
              ) : (
                feed.map((item) => {
                  const isUnread = new Date(item.at).getTime() > readSince
                  return (
                    <button
                      key={item.id}
                      onClick={() => jump(item)}
                      className="w-full flex items-start gap-2.5 px-2.5 py-2.5 rounded-[var(--radius-sm)] text-left hover:app-surface-secondary transition-colors press-scale"
                    >
                      <span className="flex-1 min-w-0">
                        <span className={`block text-[12px] truncate ${isUnread ? 'font-semibold app-text-primary' : 'app-text-secondary'}`}>
                          {item.title}
                        </span>
                        {item.body && <span className="block text-[11px] app-text-meta truncate">{item.body}</span>}
                      </span>
                      <span className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className="text-[10px] app-text-meta">{timeAgo(item.at)}</span>
                        {isUnread && <span className="w-1.5 h-1.5 rounded-full app-accent-bg" />}
                      </span>
                    </button>
                  )
                })
              )}
            </div>

            <div className="border-t border-[var(--border)] px-4 py-3 flex flex-col gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider app-text-meta">Sounds in app</span>
              {PREF_ROWS.map((row) => (
                <div key={row.kind} className="flex items-center justify-between gap-2">
                  <span className="text-[12px] app-text-secondary">{row.label}</span>
                  <div className="flex gap-1">
                    {NOTIF_SOUND_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => { setNotifPref(row.kind, opt.id); playNotifSound(opt.id) }}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-all press-scale ${
                          notifPrefs[row.kind] === opt.id ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <p className="text-[10px] app-text-meta mt-1">
                When staie is closed, banners and sounds are managed by your phone's notification settings.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
