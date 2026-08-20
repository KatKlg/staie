import { useBridgeStore } from '../stores/useBridgeStore'
import { sortByCreatedAt } from '../lib/sortByCreatedAt'

export default function HomeSpace() {
  const { spaces, threads, turns, setSpace, selectThread, selectTurn } = useBridgeStore()

  // Most recent active thread to suggest continuing
  const continueThread = threads
    .filter((t) => t.state === 'open' || t.state === 'active')
    .sort((a, b) => {
      const aTurns = sortByCreatedAt(turns.filter((turn) => turn.threadId === a.id), 'desc')
      const bTurns = sortByCreatedAt(turns.filter((turn) => turn.threadId === b.id), 'desc')
      const aTime = aTurns[0]?.createdAt ? new Date(aTurns[0].createdAt).getTime() : 0
      const bTime = bTurns[0]?.createdAt ? new Date(bTurns[0].createdAt).getTime() : 0
      return bTime - aTime
    })[0]

  const continueSpace = spaces.find((s) => s.id === continueThread?.spaceId)
  const continueLastTurn = continueThread
    ? sortByCreatedAt(
        turns.filter((t) => t.threadId === continueThread.id),
        'desc'
      )[0]
    : null

  const handleContinue = () => {
    if (!continueThread) return
    selectThread(continueThread.id)
    selectTurn(null)
    setSpace(continueThread.spaceId)
  }

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 18) return 'Good afternoon'
    return 'Good evening'
  }

  return (
    <div className="h-full overflow-y-auto app-scrollbar px-4 sm:px-6 py-10 sm:py-14">
      <div className="max-w-2xl mx-auto">
        {/* Greeting */}
        <div className="text-center mb-10 sm:mb-12">
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight app-text-primary mb-2">
            {greeting()}
          </h1>
          <p className="text-[15px] sm:text-[16px] app-text-secondary">
            A quiet place to understand each other.
          </p>
        </div>

        {/* Continue where you left off */}
        {continueThread && (
          <div className="mb-10 sm:mb-12">
            <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-3 text-center">
              Continue where you left off
            </div>
            <button
              onClick={handleContinue}
              className="w-full text-left rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 hover:ring-1 hover:ring-[var(--border-strong)] transition-all press-scale group"
            >
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl sm:text-3xl">{continueSpace?.emoji}</span>
                <div className="min-w-0">
                  <div className="text-[15px] sm:text-[16px] font-semibold app-text-primary truncate">
                    {continueThread.name}
                  </div>
                  <div className="text-[12px] app-text-meta">
                    {continueSpace?.name}
                  </div>
                </div>
              </div>
              {continueLastTurn && (
                <p className="text-[14px] app-text-secondary leading-relaxed line-clamp-2">
                  “{continueLastTurn.text.slice(0, 160)}{continueLastTurn.text.length > 160 ? '…' : ''}”
                </p>
              )}
              <div className="mt-4 flex items-center gap-1.5 text-[13px] font-medium app-text-ai group-hover:opacity-80 transition-opacity">
                Continue talking
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
              </div>
            </button>
          </div>
        )}

        {/* Space launcher */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider app-text-meta mb-4 text-center">
            Jump into a space
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {spaces.map((space) => (
              <button
                key={space.id}
                onClick={() => setSpace(space.id)}
                className="relative text-left rounded-[var(--radius-lg)] glass-card p-4 sm:p-5 hover:ring-1 hover:ring-[var(--border-strong)] transition-all press-scale overflow-hidden group"
              >
                <div
                  className="absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-20 pointer-events-none transition-opacity group-hover:opacity-30"
                  style={{ background: `radial-gradient(circle, ${space.color} 0%, transparent 70%)` }}
                />
                <div className="relative">
                  <span className="text-3xl sm:text-4xl mb-3 block">{space.emoji}</span>
                  <div className="text-[14px] sm:text-[15px] font-semibold app-text-primary leading-tight mb-1">
                    {space.name}
                  </div>
                  <div className="text-[11px] sm:text-[12px] app-text-secondary line-clamp-2">
                    {space.description}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Empty state helper */}
        {!continueThread && (
          <div className="mt-10 text-center">
            <p className="text-[14px] app-text-secondary mb-4">
              Pick a space above to start your first conversation.
            </p>
            <button
              onClick={() => setSpace('deep')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium app-accent-bg text-white app-shadow press-scale"
            >
              Start in Deep
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
