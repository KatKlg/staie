import React, { useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fredoka'
import './index.css'
import { Capacitor } from '@capacitor/core'
import { notifyReady, startAutomaticUpdates } from './lib/updater.js'
import { prepareNativeStartup } from './lib/startup.js'
import { setupCrashReporting } from './lib/crashReporting.js'

setupCrashReporting()

if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('native')
  import('./lib/pushNotifications').then(({ listenToPushActions }) => listenToPushActions())
  import('./lib/reminders').then(({ listenToReminderActions }) => listenToReminderActions())
  if (Capacitor.getPlatform() === 'android') prepareNativeStartup()
}

startAutomaticUpdates()

function Ready({ children }) {
  useEffect(() => { notifyReady().catch(() => {}) }, [])
  return children
}

;(async () => {
  const { default: App } = await import('./App.jsx')
  ReactDOM.createRoot(document.getElementById('app')).render(
    <React.StrictMode>
      <Ready><App /></Ready>
    </React.StrictMode>,
  )
})()
