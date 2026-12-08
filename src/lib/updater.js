import { LiveUpdate } from '@capawesome/capacitor-live-update'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'
import { useCallStore } from '../stores/useCallStore'

const UPDATE_URL = 'https://getstaie.web.app/updates/update.json'
const CHECK_INTERVAL_MS = 15 * 60 * 1000
const LAUNCH_UPGRADE_VERSION = 24
const LAUNCH_UPGRADE_KEY = 'staie-launch-upgrade-24'
const LAUNCH_UPGRADE_URL = 'https://getstaie.web.app/downloads/staie-android-v24.apk'
const ApkInstaller = registerPlugin('ApkInstaller')

let activeCheck = null
let lastSuccessfulCheck = 0
let launchUpgradeInProgress = false

export async function notifyReady() {
  if (Capacitor.isNativePlatform()) await LiveUpdate.ready()
}

export async function offerBrandedAndroidUpgrade() {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('ApkInstaller')
      || launchUpgradeInProgress || document.hidden) return

  launchUpgradeInProgress = true
  try {
    const installedBuild = Number((await App.getInfo()).build)
    if (!installedBuild || installedBuild >= LAUNCH_UPGRADE_VERSION || document.hidden
        || useCallStore.getState().phase !== 'idle' || localStorage.getItem(LAUNCH_UPGRADE_KEY)) return

    // Record the offer before handing control to Android so dismissing the
    // system confirmation or relaunching Staie cannot bring it back.
    localStorage.setItem(LAUNCH_UPGRADE_KEY, 'offered')
    await ApkInstaller.install({ url: LAUNCH_UPGRADE_URL })
  } catch (error) {
    if (['DOWNLOAD_START_FAILED', 'DOWNLOAD_MISSING', 'DOWNLOAD_FAILED', 'DOWNLOAD_STALLED', 'DOWNLOAD_QUERY_FAILED'].includes(error?.code)) {
      localStorage.removeItem(LAUNCH_UPGRADE_KEY)
    }
    console.warn('[updater] Android launch upgrade could not open', error)
  } finally {
    launchUpgradeInProgress = false
  }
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
