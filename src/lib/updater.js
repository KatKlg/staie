import { LiveUpdate } from '@capawesome/capacitor-live-update'
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'

const UPDATE_URL = 'https://getstaie.web.app/updates/update.json'
const CHECK_INTERVAL_MS = 15 * 60 * 1000

let activeCheck = null
let lastSuccessfulCheck = 0

export async function notifyReady() {
  if (Capacitor.isNativePlatform()) await LiveUpdate.ready()
}

async function stageLatestBundle() {
  const response = await fetch(UPDATE_URL, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Update check failed (${response.status})`)
  const { bundleId, url } = await response.json()
  if (!bundleId || !url) return

  const [current, next] = await Promise.all([LiveUpdate.getCurrentBundle(), LiveUpdate.getNextBundle()])
  if (bundleId === current.bundleId || bundleId === next.bundleId) return

  const { bundleIds } = await LiveUpdate.getBundles()
  if (!bundleIds.includes(bundleId)) await LiveUpdate.downloadBundle({ bundleId, url })
  // Let the native wrapper take over on its next launch. A live session can
  // have unsent edits or a call in progress.
  await LiveUpdate.setNextBundle({ bundleId })
}

function checkInBackground(force = false) {
  if (activeCheck || (!force && Date.now() - lastSuccessfulCheck < CHECK_INTERVAL_MS)) return
  activeCheck = stageLatestBundle()
    .then(() => { lastSuccessfulCheck = Date.now() })
    .catch((error) => console.warn('[updater] background update failed', error))
    .finally(() => { activeCheck = null })
}

export function startAutomaticUpdates() {
  if (!Capacitor.isNativePlatform()) return

  checkInBackground()
  App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) checkInBackground()
  }).catch((error) => console.warn('[updater] could not monitor app activity', error))
  window.addEventListener('online', () => checkInBackground(true))
  window.setInterval(() => {
    if (!document.hidden) checkInBackground()
  }, CHECK_INTERVAL_MS)
}
