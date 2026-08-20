const STORAGE_KEY = 'staie-theme'

export const THEMES = ['dark', 'light', 'system']

export function getSystemIsDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function getResolvedTheme(theme) {
  if (theme === 'system') {
    return getSystemIsDark() ? 'dark' : 'light'
  }
  return theme === 'light' ? 'light' : 'dark'
}

export function applyTheme(theme) {
  const root = document.documentElement
  const resolved = getResolvedTheme(theme)

  if (resolved === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }

  return resolved
}

export function getStoredTheme() {
  if (typeof localStorage === 'undefined') return 'dark'
  const saved = localStorage.getItem(STORAGE_KEY)
  if (THEMES.includes(saved)) return saved
  return 'dark'
}

export function persistTheme(theme) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE_KEY, theme)
}
