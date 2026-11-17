import { useEffect, useMemo, useState } from 'react'
import { useAuthStore } from '../stores/useAuthStore'
import OrbField from './OrbField'
import { claimUsername, isUsernameAvailable, validateUsername } from '../lib/usernames'

// Post-signup gate: every signed-in account claims one unique username before
// the app unlocks. Demo mode never reaches this screen.
export default function UsernameGate() {
  const user = useAuthStore((s) => s.user)

  const emailPrefix = useMemo(() => {
    const prefix = (user?.email || '').split('@')[0] || ''
    return prefix.charAt(0).toUpperCase() + prefix.slice(1)
  }, [user?.email])

  const [displayName, setDisplayName] = useState(emailPrefix)
  const [username, setUsername] = useState('')
  const [availability, setAvailability] = useState('idle') // 'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const check = useMemo(() => validateUsername(username), [username])

  // Live availability with a short debounce; only hits Firestore for valid input.
  useEffect(() => {
    if (!username.trim()) return setAvailability('idle')
    if (!check.valid) return setAvailability('invalid')
    setAvailability('checking')
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const free = await isUsernameAvailable(check.username)
        if (!cancelled) setAvailability(free ? 'available' : 'taken')
      } catch {
        if (!cancelled) setAvailability('idle')
      }
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [username, check.username, check.valid])

  const canSubmit = check.valid && availability === 'available' && !busy

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setError('')
    try {
      await claimUsername(username, displayName)
    } catch (err) {
      setError(err?.message || 'Could not claim that username. Try another.')
      setBusy(false)
    }
  }

  const hint = {
    idle: null,
    checking: 'Checking…',
    available: `@${check.username} is yours`,
    taken: 'That username is taken.',
    invalid: check.reason,
  }[availability]

  return (
    <div className="h-[100dvh] w-screen overflow-hidden aurora-bg flex items-center justify-center px-4">
      <OrbField />
      <div className="w-full max-w-sm glass-card rounded-[var(--radius-lg)] app-shadow-lg p-6 sm:p-8 flex flex-col items-center float-up">
        <h1 className="font-display text-2xl app-text-primary mb-1">Pick your username</h1>
        <p className="text-[13px] app-text-secondary mb-6 text-center">
          This is how your partner finds you on staie.
        </p>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Display name"
            autoComplete="name"
            className="w-full min-h-[44px] px-4 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[14px] outline-none focus:border-[var(--accent)] app-surface-elevated app-shadow-sm"
          />
          <div>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              placeholder="username"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="w-full min-h-[44px] px-4 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[14px] outline-none focus:border-[var(--accent)] app-surface-elevated app-shadow-sm"
            />
            {hint && (
              <p className={`mt-1.5 px-2 text-[12px] ${
                availability === 'available' ? 'app-success' : availability === 'checking' ? 'app-text-meta' : 'text-rose-500'
              }`}>
                {hint}
              </p>
            )}
          </div>

          {error && <p className="text-[12px] text-rose-500 text-center">{error}</p>}

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full min-h-[44px] rounded-full app-accent-bg app-accent-hover-bg text-[14px] font-medium disabled:opacity-50 app-shadow-sm transition-all press-scale"
          >
            {busy ? 'One moment…' : 'Continue'}
          </button>
        </form>

        <p className="mt-3 text-[11px] app-text-meta text-center">
          3 to 20 characters. Lowercase letters, numbers, underscores.
        </p>
      </div>
    </div>
  )
}
