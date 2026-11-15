import { Capacitor } from '@capacitor/core'
import { FirebaseCrashlytics } from '@capacitor-firebase/crashlytics'

// Forwards WebView JS errors to Crashlytics so they land next to native
// crashes — otherwise a broken build on a real phone is invisible. Native
// crashes are captured by the SDK itself; this covers the JS layer only.
// No-op off native (web dev keeps its console, Electron its own reporter).

export function setupCrashReporting() {
  if (!Capacitor.isNativePlatform()) return

  window.addEventListener('error', (event) => {
    record(event.error || new Error(event.message || 'Unknown script error'))
  })
  window.addEventListener('unhandledrejection', (event) => {
    record(event.reason instanceof Error ? event.reason : new Error(String(event.reason)))
  })

  FirebaseCrashlytics.setCustomKey({ key: 'bundle', value: 'webview', type: 'string' }).catch(() => {})
}

// Signed-in uid on every report, so a crash can be traced to "partner's
// phone" vs "your phone" without guesswork.
export function identifyForCrashReporting(uid) {
  if (!Capacitor.isNativePlatform()) return
  FirebaseCrashlytics.setUserId({ userId: uid || '' }).catch(() => {})
}

function record(error) {
  FirebaseCrashlytics.recordException({
    message: `${error.name || 'Error'}: ${error.message || error}`,
    stacktrace: (error.stack || '').split('\n').filter(Boolean).map((line) => ({
      functionName: line.trim().slice(0, 256),
    })),
  }).catch(() => {
    // Reporting must never break the app.
  })
}
