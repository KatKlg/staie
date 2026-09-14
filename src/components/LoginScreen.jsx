import { useState } from 'react'
import { useAuthStore } from '../stores/useAuthStore'
import OrbField from './OrbField'

const friendlyErrors = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'No account with this email.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/weak-password': 'Password needs at least 6 characters.',
  'auth/invalid-email': 'That does not look like a valid email.',
  'auth/too-many-requests': 'Too many attempts. Try again in a moment.',
  'auth/network-request-failed': 'Network error. Check your connection.',
}

export default function LoginScreen() {
  const { signIn, signUp, enterDemo } = useAuthStore()
  const [mode, setMode] = useState('sign-in') // 'sign-in' | 'sign-up'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const wordmark = '/staie-wordmark.png'

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password || busy) return
    setBusy(true)
    setError('')
    try {
      if (mode === 'sign-in') {
        await signIn(email.trim(), password)
      } else {
        await signUp(email.trim(), password)
      }
    } catch (err) {
      setError(friendlyErrors[err.code] || 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  return (
    <div className="h-[100dvh] w-screen overflow-hidden aurora-bg flex items-center justify-center px-4">
      <OrbField />
      <div className="w-full max-w-sm glass-card rounded-[var(--radius-lg)] app-shadow-lg p-6 sm:p-8 flex flex-col items-center float-up">
        <img src={wordmark} alt="staie" className="h-8 w-auto mb-2" />
        <p className="text-[13px] app-text-secondary mb-6 text-center">
          A private communication canvas for the people that matter.
        </p>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            className="w-full min-h-[44px] px-4 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[14px] outline-none focus:border-[var(--accent)] app-surface-elevated app-shadow-sm"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            className="w-full min-h-[44px] px-4 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[14px] outline-none focus:border-[var(--accent)] app-surface-elevated app-shadow-sm"
          />

          {error && (
            <p className="text-[12px] text-rose-500 text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={!email.trim() || !password || busy}
            className="w-full min-h-[44px] rounded-full app-accent-bg text-white text-[14px] font-medium disabled:opacity-50 app-shadow-sm hover:app-accent-hover-bg transition-all press-scale"
          >
            {busy ? 'One moment…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <button
          onClick={() => { setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in'); setError('') }}
          className="mt-3 text-[12px] app-text-secondary hover:app-text-primary transition-colors press-scale"
        >
          {mode === 'sign-in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        </button>

        <div className="w-full flex items-center gap-3 my-5">
          <div className="flex-1 h-px bg-[var(--border)]" />
          <span className="text-[11px] app-text-meta uppercase tracking-wide">or</span>
          <div className="flex-1 h-px bg-[var(--border)]" />
        </div>

        <button
          onClick={enterDemo}
          className="w-full min-h-[44px] rounded-full app-surface-secondary border border-[var(--border)] app-text-primary text-[14px] font-medium hover:app-surface-tertiary transition-all press-scale"
        >
          Continue with demo (Kat &amp; Alex)
        </button>
        <p className="mt-2 text-[11px] app-text-meta text-center">
          No login needed — explore with the seeded demo conversation.
        </p>
      </div>
    </div>
  )
}
