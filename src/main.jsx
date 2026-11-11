import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fredoka'
import './index.css'
import { autoUpdateInBackground, notifyReady } from './lib/updater.js'

notifyReady().catch(() => {
  // Expected on web; native failures are non-fatal.
})

autoUpdateInBackground().catch(() => {})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
