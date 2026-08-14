import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'
import HealthBars from './HealthBars'

export default function HomeSpace() {
  const { spaces, threads, turns, setSpace, selectTurn } = useBridgeStore()

  const recentBySpace = spaces.map((space) => {
    const spaceThreads = threads.filter((t) => t.spaceId === space.id)
    const threadIds = new Set(spaceThreads.map((t) => t.id))
    const lastTurn = sortByCreatedAt(
      turns.filter((t) => threadIds.has(t.threadId)),
      'desc'
    )[0]
    const activeCount = spaceThreads.filter((t) => t.state === 'open' || t.state === 'active').length
    return { space, lastTurn, activeCount }
  })

  const activeThreads = threads
    .filter((t) => t.state === 'open' || t.state === 'active')
    .sort((a, b) => {
      const aTurns = sortByCreatedAt(turns.filter((turn) => turn.threadId === a.id), 'desc')
      const bTurns = sortByCreatedAt(turns.filter((turn) => turn.threadId === b.id), 'desc')
      const aTime = aTurns[0]?.createdAt ? new Date(aTurns[0].createdAt).getTime() : 0
      const bTime = bTurns[0]?.createdAt ? new Date(bTurns[0].createdAt).getTime() : 0
      return bTime - aTime
    })
    .slice(0, 4)

  const bridgeSpace = spaces.find((s) => s.id === 'bridge')
  const bridgeThreads = threads.filter((t) => t.spaceId === 'bridge')
  const lastBridgeTurn = sortByCreatedAt(
    turns.filter((t) => bridgeThreads.some((th) => th.id === t.threadId)),
    'desc'
  )[0]

  const handleThreadClick = (thread) => {
    selectThread(thread.id)
    selectTurn(null)
    setSpace(thread.spaceId)
  }

  return (
    <div className="h-full overflow-y-auto app-scrollbar px-4 sm:px-6 py-6 sm:py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-tight app-text-primary">
            Bridge
          </h1>
          <p className="text-[14px] sm:text-[15px] app-text-secondary">
            A private space for understanding — with the people that matter.
          </p>
        </div>

        {/* Bridge summary card */}
        <div className="rounded-[var(--radius-lg)] glass-card p-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-40 h-40 rounded-full opacity-20 pointer-events-none" style={{ background: `radial-gradient(circle, ${bridgeSpace?.color || '#4f46e5'} 0%, transparent 70%)` }} />
          <div className="relative">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">{bridgeSpace?.emoji}</span>
              <span className="text-[15px] font-semibold app-text-primary">Bridge space</span>
            </div>
            <p className="text-[14px] app-text-secondary leading-relaxed mb-4">
              {lastBridgeTurn
                ? `Last talked about “${bridgeThreads.find((t) => t.id === lastBridgeTurn.threadId)?.name || 'understanding'}.”`
                : 'Start a conversation about something that needs understanding.'}
            </p>
            <button
              onClick={() => setSpace('bridge')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium app-accent-bg text-white app-shadow press-scale"
            >
              Continue talking
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
            </button>
          </div>
        </div>

        {/* Conversation health sparkline */}
        <div className="rounded-[var(--radius)] glass-card p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[13px] font-semibold app-text-primary">Conversation health</div>
            <div className="text-[11px] app-text-meta">from recent turns</div>
          </div>
          <HealthBars compact />
        </div>

        {/* Active threads */}
        {activeThreads.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold uppercase tracking-wide app-text-meta">Active threads</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeThreads.map((thread) => {
                const space = spaces.find((s) => s.id === thread.spaceId)
                const lastTurn = turns.filter((t) => t.threadId === thread.id).pop()
                return (
                  <button
                    key={thread.id}
                    onClick={() => handleThreadClick(thread)}
                    className="text-left rounded-[var(--radius)] glass-card p-4 hover:ring-1 hover:ring-[var(--border-strong)] transition-all press-scale"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-lg">{space?.emoji}</span>
                      <span className="text-[13px] font-medium app-text-primary">{thread.name}</span>
                    </div>
                    {lastTurn && (
                      <div className="text-[12px] app-text-secondary line-clamp-2">
                        {lastTurn.text.slice(0, 100)}{lastTurn.text.length > 100 ? '…' : ''}
                      </div>
                    )}
                    {thread.openQuestion && (
                      <div className="mt-2 text-[11px] app-text-ai font-medium">
                        {thread.openQuestion}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Recent activity across spaces */}
        <div className="space-y-3">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide app-text-meta">Recent across spaces</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {recentBySpace.map(({ space, lastTurn, activeCount }) => (
              <button
                key={space.id}
                onClick={() => setSpace(space.id)}
                className="relative text-left rounded-[var(--radius)] glass-card p-3.5 hover:ring-1 hover:ring-[var(--border-strong)] transition-all press-scale overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-20 h-20 rounded-full opacity-15 pointer-events-none" style={{ background: `radial-gradient(circle, ${space.color} 0%, transparent 70%)` }} />
                <div className="relative">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xl">{space.emoji}</span>
                    {activeCount > 0 && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full app-surface-secondary app-text-secondary">
                        {activeCount} active
                      </span>
                    )}
                  </div>
                  <div className="text-[13px] font-medium app-text-primary leading-tight mb-1">{space.name}</div>
                  <div className="text-[11px] app-text-secondary line-clamp-2">
                    {lastTurn ? lastTurn.text.slice(0, 60) : space.description}
                    {lastTurn && lastTurn.text.length > 60 ? '…' : ''}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
