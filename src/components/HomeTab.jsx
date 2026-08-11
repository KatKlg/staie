import { useBridgeStore } from '../stores/useBridgeStore'
import { useState, useEffect } from 'react'
import { calculateHealth } from '../lib/healthCalculator'
import RepairBanner from './RepairBanner'

export default function HomeTab() {
  const {
    participants,
    currentUserId,
    threads,
    turns,
    constitution,
    discoveries,
    healthSnapshots,
    repairMode,
    toggleRepairMode,
    setSpace,
    selectThread,
    openCoach,
  } = useBridgeStore()

  const currentUser = participants.find((p) => p.id === currentUserId) || participants[0]
  const partners = participants.filter((p) => p.id !== currentUser?.id)
  const sortedThreads = [...threads].sort((a, b) => {
    const aLast = turns.filter((t) => t.threadId === a.id).pop()
    const bLast = turns.filter((t) => t.threadId === b.id).pop()
    return (bLast?.id || 0) - (aLast?.id || 0)
  })

  const previousHealth = healthSnapshots.length > 0 ? healthSnapshots[healthSnapshots.length - 1] : null
  const health = calculateHealth(turns, threads, previousHealth)

  return (
    <div className="h-full overflow-y-auto app-scrollbar px-4 sm:px-6 py-6 pb-6">
      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl app-accent-bg text-white flex items-center justify-center app-shadow">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            </div>
            <div>
              <h1 className="text-xl font-semibold app-text-primary">Bridge</h1>
              <p className="text-[12px] app-text-secondary">Your relationship command center</p>
            </div>
          </div>
          <ThemeToggle />
        </header>

        <RepairBanner />

        <Constellation
          currentUser={currentUser}
          partners={partners}
          onPartnerClick={(p) => p.id === currentUser?.id ? setSpace('me') : null}
        />

        <section className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-semibold app-text-primary">Active conversations</h2>
            <button onClick={() => setSpace('talk')} className="text-[13px] app-accent hover:opacity-80 font-medium">Open Talk</button>
          </div>
          <div className="flex flex-col gap-3">
            {sortedThreads.map((thread) => {
              const lastTurn = turns.filter((t) => t.threadId === thread.id).pop()
              const partner = lastTurn ? partners.find((p) => p.id === lastTurn.user) || currentUser : null
              return (
                <button
                  key={thread.id}
                  onClick={() => { selectThread(thread.id); setSpace('talk') }}
                  className="text-left rounded-2xl app-surface border app-border p-4 app-shadow hover:app-surface-secondary transition-colors group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[15px] font-semibold app-text-primary truncate">{thread.name}</span>
                        <span className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full ${thread.state === 'resolved' ? 'app-surface-tertiary app-text-secondary' : 'app-accent-bg text-white'}`}>{thread.state}</span>
                      </div>
                      {thread.openQuestion && (
                        <div className="text-[13px] app-text-secondary truncate">{thread.openQuestion}</div>
                      )}
                      {lastTurn && (
                        <div className="text-[13px] app-text-secondary truncate mt-1">
                          {lastTurn.user === currentUserId ? 'You' : partner?.name}: {lastTurn.kind === 'voice' ? 'Voice note' : lastTurn.text}
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] app-text-meta whitespace-nowrap">{lastTurn?.time || thread.lastDiscussed}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        <section className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-semibold app-text-primary">Relationship health</h2>
            <button onClick={openCoach} className="text-[13px] app-accent hover:opacity-80 font-medium">Coach view</button>
          </div>
          <div className="rounded-2xl app-surface border app-border p-4 app-shadow">
            <HealthSnapshot health={health} />
          </div>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl app-surface border app-border p-4 app-shadow">
            <h3 className="text-[13px] font-semibold app-text-primary mb-2">Latest discovery</h3>
            {discoveries.length > 0 ? (
              <p className="text-[13px] app-text-secondary leading-relaxed">{discoveries[discoveries.length - 1].text}</p>
            ) : (
              <p className="text-[13px] app-text-secondary italic">No discoveries yet.</p>
            )}
          </div>
          <div className="rounded-2xl app-surface border app-border p-4 app-shadow">
            <h3 className="text-[13px] font-semibold app-text-primary mb-2">Shared rule</h3>
            {constitution.length > 0 ? (
              <p className="text-[13px] app-text-secondary leading-relaxed">{constitution[0].text}</p>
            ) : (
              <p className="text-[13px] app-text-secondary italic">No shared rules yet.</p>
            )}
          </div>
        </section>

        <section className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-semibold app-text-primary">Quick actions</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <QuickAction onClick={() => setSpace('talk')} icon={<MessageIcon />} label="New Talk" primary />
            <QuickAction onClick={openCoach} icon={<SparkIcon />} label="Coach" />
            <QuickAction onClick={toggleRepairMode} icon={<RepairIcon />} label={repairMode ? 'Exit Repair' : 'Repair'} danger={repairMode} />
            <QuickAction onClick={() => setSpace('me')} icon={<PersonIcon />} label="People" />
          </div>
        </section>
      </div>
    </div>
  )
}

function Constellation({ currentUser, partners, onPartnerClick }) {
  return (
    <div className="relative rounded-3xl app-gradient-radial app-surface-glass border app-border p-6 sm:p-8 app-shadow overflow-hidden">
      <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-[var(--border)] to-transparent" />

      <div className="relative flex items-center justify-center gap-4 sm:gap-8">
        {partners[0] ? (
          <button
            onClick={() => onPartnerClick(partners[0])}
            className="flex flex-col items-center gap-2 group"
          >
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full app-surface border app-border flex items-center justify-center text-2xl font-semibold app-text-primary app-shadow group-hover:scale-105 transition-transform">
              {partners[0].initial}
            </div>
            <span className="text-[12px] app-text-secondary">{partners[0].name}</span>
          </button>
        ) : (
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full app-surface border app-border border-dashed flex items-center justify-center text-2xl font-semibold app-text-primary">
            ?
          </div>
        )}

        <div className="relative flex flex-col items-center">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full app-accent-bg text-white flex flex-col items-center justify-center app-shadow pulse-glow">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            <span className="text-[11px] font-medium mt-1 opacity-90">Bridge</span>
          </div>
        </div>

        {partners[1] ? (
          <button
            onClick={() => onPartnerClick(partners[1])}
            className="flex flex-col items-center gap-2 group"
          >
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full app-surface border app-border flex items-center justify-center text-2xl font-semibold app-text-primary app-shadow group-hover:scale-105 transition-transform">
              {partners[1].initial}
            </div>
            <span className="text-[12px] app-text-secondary">{partners[1].name}</span>
          </button>
        ) : (
          <button
            onClick={() => onPartnerClick(currentUser)}
            className="flex flex-col items-center gap-2 group"
          >
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full app-surface border app-border border-dashed flex items-center justify-center text-2xl font-semibold app-text-primary group-hover:app-surface-secondary transition-colors">
              {currentUser?.initial}
            </div>
            <span className="text-[12px] app-text-secondary">Me</span>
          </button>
        )}
      </div>
    </div>
  )
}

function HealthSnapshot({ health }) {
  const items = [
    { key: 'connection', label: 'Connection' },
    { key: 'curiosity', label: 'Curiosity' },
    { key: 'understanding', label: 'Understanding' },
  ]
  return (
    <div className="flex flex-col gap-2.5">
      {items.map((item) => (
        <div key={item.key}>
          <div className="flex justify-between text-xs mb-1">
            <span className="app-text-secondary">{item.label}</span>
            <span className="font-medium app-text-primary">{health[item.key]}%</span>
          </div>
          <div className="h-2 app-surface-tertiary rounded-full overflow-hidden">
            <div className="h-full rounded-full app-accent-bg" style={{ width: `${health[item.key]}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function QuickAction({ onClick, icon, label, primary, danger }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-[13px] font-medium transition-colors ${
        primary
          ? 'app-accent-bg text-white hover:app-accent-hover-bg'
          : danger
            ? 'bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-900/20 dark:text-rose-300 dark:border-rose-800'
            : 'app-surface app-text-primary border app-border hover:app-surface-secondary'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}

function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.classList.contains('dark') ? 'dark' : 'light')

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    localStorage.setItem('bridge-theme', next)
    if (next === 'dark') document.documentElement.classList.add('dark')
    else document.documentElement.classList.remove('dark')
  }

  return (
    <button
      onClick={toggle}
      className="p-2.5 rounded-full app-surface border app-border app-text-secondary hover:app-text-primary transition-colors app-shadow"
      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
    >
      {theme === 'dark' ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2"/><path d="M12 21v2"/><path d="M4.22 4.22l1.42 1.42"/><path d="M18.36 18.36l1.42 1.42"/><path d="M1 12h2"/><path d="M21 12h2"/><path d="M4.22 19.78l1.42-1.42"/><path d="M18.36 5.64l1.42-1.42"/></svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      )}
    </button>
  )
}

function MessageIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> }
function SparkIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg> }
function RepairIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg> }
function PersonIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> }
