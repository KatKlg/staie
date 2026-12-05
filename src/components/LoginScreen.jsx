import { useRef, useState } from 'react'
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
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const demoTaps = useRef({ count: 0, timer: null })

  // The demo is a private testing door, not a public button: seven quick taps
  // on the wordmark (Android developer-mode style) unlock it. Nothing on the
  // screen hints that it exists.
  const handleWordmarkTap = () => {
    const taps = demoTaps.current
    taps.count += 1
    clearTimeout(taps.timer)
    if (taps.count >= 7) {
      taps.count = 0
      enterDemo()
      return
    }
    taps.timer = setTimeout(() => { taps.count = 0 }, 1500)
  }

  const wordmark = `${import.meta.env.BASE_URL}staie-wordmark.png`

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
        <img src={wordmark} alt="staie" className="h-8 w-auto mb-2 select-none" onClick={handleWordmarkTap} />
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
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
              className="w-full min-h-[44px] pl-4 pr-11 py-2 rounded-full border border-[var(--border)] bg-transparent app-text-primary text-[14px] outline-none focus:border-[var(--accent)] app-surface-elevated app-shadow-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              title={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 app-text-meta hover:app-text-primary transition-colors press-scale"
            >
              {showPassword ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                  <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>
                  <line x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              )}
            </button>
          </div>

          {error && (
            <p className="text-[12px] text-rose-500 text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={!email.trim() || !password || busy}
            className="w-full min-h-[44px] rounded-full app-accent-bg text-[14px] font-medium disabled:opacity-50 app-shadow-sm hover:app-accent-hover-bg transition-all press-scale"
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
      </div>
    </div>
  )
}
