import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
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
}

notifyReady().catch(() => {
  // Expected on web; native failures are non-fatal.
})

autoUpdateInBackground().catch(() => {})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
