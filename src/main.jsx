import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { notifyReady } from './lib/updater.js'

notifyReady().catch(() => {
  // Expected on web; native failures are non-fatal.
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
