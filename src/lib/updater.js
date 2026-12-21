import { LiveUpdate } from '@capawesome/capacitor-live-update'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'
import { useCallStore } from '../stores/useCallStore'
import { offerShareUpgrade } from './sharing/androidUpgrade'

const UPDATE_URL = 'https://getstaie.web.app/updates/update.json'
const CHECK_INTERVAL_MS = 15 * 60 * 1000
const RESUME_CHECK_INTERVAL_MS = 60 * 1000
const BACKGROUND_SETTLE_MS = 1500
const ACTIVATION_KEY = 'staie-live-update-activation'

let activeCheck = null
let lastSuccessfulCheck = 0
let ready = false
let pendingBundleId = null
let activationTimer = null
let activating = false
let offeringUpgrade = false
const apkInstaller = registerPlugin('ApkInstaller')

function checkShareUpgrade() {
  if (!ready || offeringUpgrade || Capacitor.getPlatform() !== 'android'
      || Capacitor.isPluginAvailable('IncomingShare') || !Capacitor.isPluginAvailable('ApkInstaller')) return
  offeringUpgrade = true
  offerShareUpgrade({
    app: App, installer: apkInstaller, storage: localStorage, request: fetch,
    canOffer: () => !activating && !document.hidden && useCallStore.getState().phase === 'idle',
  }).catch(error => console.warn('[updater] Android sharing update unavailable', error))
    .finally(() => {
      offeringUpgrade = false
      scheduleActivation()
    })
}

export async function notifyReady() {
  if (!Capacitor.isNativePlatform()) return
  const { currentBundleId } = await LiveUpdate.ready()
  if (currentBundleId && currentBundleId === localStorage.getItem(ACTIVATION_KEY)) {
    localStorage.removeItem(ACTIVATION_KEY)
  }
  ready = true
  checkShareUpgrade()
  scheduleActivation()
}

function scheduleActivation() {
  if (!ready || !pendingBundleId || !document.hidden || activeCheck || activating || activationTimer !== null) return
  activationTimer = window.setTimeout(() => {
    activationTimer = null
    void activateWhileIdle()
  }, BACKGROUND_SETTLE_MS)
}

async function activateWhileIdle() {
  if (!pendingBundleId || !document.hidden || activeCheck || activating || offeringUpgrade) return
  activating = true
  const bundleId = pendingBundleId
  try {
    const { useBridgeStore } = await import('../stores/useBridgeStore.js')
    const state = useBridgeStore.getState()
    // Chat and open forms can hold recordings, uploads, or edits in memory.
    // A cold launch can still use the staged update when it is unsafe to reload.
    if (!document.hidden || activeCheck || pendingBundleId !== bundleId || state.activeSpace !== 'home'
        || state.draftInput || Object.values(state.pendingMedia).some((items) => items.length)
        || state.peopleOpen || state.settingsOpen || state.workspaceOpen
        || document.querySelector('textarea, input:not([type="hidden"]), [contenteditable="true"], [aria-modal="true"]')
        || useCallStore.getState().phase !== 'idle') return

    // A failed bundle must not cause another automatic reload after rollback.
    if (localStorage.getItem(ACTIVATION_KEY) === bundleId) return
    localStorage.setItem(ACTIVATION_KEY, bundleId)
    await LiveUpdate.reload()
    pendingBundleId = null
  } catch (error) {
    if (localStorage.getItem(ACTIVATION_KEY) === bundleId) localStorage.removeItem(ACTIVATION_KEY)
    console.warn('[updater] could not activate the staged bundle', error)
  } finally {
    activating = false
  }
}

async function stageLatestBundle() {
  const response = await fetch(UPDATE_URL, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Update check failed (${response.status})`)
  const { bundleId, url } = await response.json()
  pendingBundleId = null
  if (!bundleId || !url) return

  const [current, next] = await Promise.all([LiveUpdate.getCurrentBundle(), LiveUpdate.getNextBundle()])
  if (bundleId === current.bundleId || bundleId === localStorage.getItem(ACTIVATION_KEY)) return

  if (bundleId !== next.bundleId) {
    const { bundleIds } = await LiveUpdate.getBundles()
    if (!bundleIds.includes(bundleId)) await LiveUpdate.downloadBundle({ bundleId, url })
    await LiveUpdate.setNextBundle({ bundleId })
  }
  pendingBundleId = bundleId
}

function checkInBackground(minInterval = CHECK_INTERVAL_MS) {
  if (activeCheck || activating || Date.now() - lastSuccessfulCheck < minInterval) return
  checkShareUpgrade()
  activeCheck = stageLatestBundle()
    .then(() => { lastSuccessfulCheck = Date.now() })
    .catch((error) => console.warn('[updater] background update failed', error))
    .finally(() => {
      activeCheck = null
      scheduleActivation()
    })
}

export function startAutomaticUpdates() {
  if (!Capacitor.isNativePlatform()) return

  checkInBackground()
  App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) checkInBackground(RESUME_CHECK_INTERVAL_MS)
    else scheduleActivation()
  }).catch((error) => console.warn('[updater] could not monitor app activity', error))
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) scheduleActivation()
    else checkShareUpgrade()
  })
  window.addEventListener('online', () => checkInBackground(0))
  window.setInterval(() => {
    if (!document.hidden) checkInBackground()
  }, CHECK_INTERVAL_MS)
}
