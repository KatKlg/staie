import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fredoka'
import './index.css'
import { Capacitor } from '@capacitor/core'
import { autoUpdateInBackground, notifyReady } from './lib/updater.js'
import { setupCrashReporting } from './lib/crashReporting.js'

setupCrashReporting()

if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('native')
  import('./lib/pushNotifications').then(({ listenToPushActions }) => listenToPushActions())
  import('./lib/reminders').then(({ listenToReminderActions }) => listenToReminderActions())
}

notifyReady().catch(() => {
  // Expected on web; native failures are non-fatal.
})

// The updater runs BEFORE the UI bundle is even imported: if an app change
// ever crashes on startup, the next launch still stages a fixed bundle
// instead of being stranded on a broken one.
autoUpdateInBackground().catch(() => {})

;(async () => {
  const { default: App } = await import('./App.jsx')
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
})()
