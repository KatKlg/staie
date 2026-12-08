import { LiveUpdate } from '@capawesome/capacitor-live-update'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'

export const BUILD_VERSION = typeof __STAIE_VERSION__ !== 'undefined'
  ? __STAIE_VERSION__
  : '0.1.0'

const UPDATE_URL = 'https://getstaie.web.app/updates/update.json'
// Native (APK) updates: the app can't live-patch Java, so a newer versionCode
// here triggers the in-app download + system installer instead.
const NATIVE_UPDATE_URL = 'https://getstaie.web.app/updates/android.json'
const APK_STALL_TIMEOUT_MS = 60_000

const ApkInstaller = registerPlugin('ApkInstaller')
const activeBundleDownloads = new Map()

export function isNative() {
  return Capacitor.isNativePlatform()
}

export async function getCurrentBundle() {
  if (!isNative()) return null
  const result = await LiveUpdate.getCurrentBundle()
  return result.bundleId
}

export async function checkForUpdate() {
  if (!isNative()) {
    return { available: false, reason: 'web' }
  }

  try {
    const response = await fetch(UPDATE_URL, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    })

    if (!response.ok) {
      return { available: false, reason: `server:${response.status}` }
    }

    const manifest = await response.json()
    const currentBundle = await getCurrentBundle()
    const currentVersion = currentBundle || BUILD_VERSION

    if (!manifest.url || !manifest.bundleId) {
      return { available: false, reason: 'empty-manifest' }
    }

    if (manifest.bundleId === currentVersion) {
      return { available: false, reason: 'up-to-date', currentVersion }
    }

    const staged = await LiveUpdate.getNextBundle().catch(() => null)
    return {
      available: true,
      currentVersion,
      version: manifest.version,
      bundleId: manifest.bundleId,
      url: manifest.url,
      staged: staged?.bundleId === manifest.bundleId,
      mandatory: !!manifest.mandatory,
      message: manifest.message || '',
    }
  } catch (error) {
    return { available: false, reason: 'error', error: String(error) }
  }
}

export async function downloadAndApplyUpdate(bundleId, url) {
  if (!isNative()) return false

  let download = activeBundleDownloads.get(bundleId)
  if (!download) {
    // Both the startup check and the Update button use the same transfer.
    download = (async () => {
      const { bundleIds } = await LiveUpdate.getBundles()
      if (!bundleIds.includes(bundleId)) await LiveUpdate.downloadBundle({ bundleId, url })
      await LiveUpdate.setNextBundle({ bundleId })
      return true
    })().finally(() => activeBundleDownloads.delete(bundleId))
    activeBundleDownloads.set(bundleId, download)
  }
  return download
}

export async function reloadApp() {
  if (!isNative()) return
  await LiveUpdate.reload()
}

export async function notifyReady() {
  if (!isNative()) return
  await LiveUpdate.ready()
}

// Silent background update: if the manifest points at a newer bundle, fetch
// it and stage it as the next bundle. It goes live on the next cold start,
// so the running session is never interrupted.
export async function autoUpdateInBackground() {
  if (!isNative()) return
  try {
    const check = await checkForUpdate()
    if (!check.available || check.staged) return
    await downloadAndApplyUpdate(check.bundleId, check.url)
    console.log(`[updater] staged bundle ${check.bundleId} for next launch`)
  } catch (err) {
    console.warn('[updater] background update failed', err)
  }
}

// ---- Native APK self-update (Android) ----

export async function checkNativeUpdate() {
  if (Capacitor.getPlatform() !== 'android') return { available: false, reason: 'not-android' }
  try {
    const response = await fetch(NATIVE_UPDATE_URL, { headers: { Accept: 'application/json' } })
    if (!response.ok) return { available: false, reason: `server:${response.status}` }
    const manifest = await response.json()
    const info = await App.getInfo()
    const currentCode = parseInt(info.build, 10) || 0
    if (!manifest.versionCode || !manifest.url) return { available: false, reason: 'empty-manifest', currentCode }
    // `>` only: a locally built APK can legitimately be ahead of the site.
    if (manifest.versionCode <= currentCode) {
      return { available: false, reason: 'up-to-date', currentCode }
    }
    return {
      available: true,
      currentCode,
      versionCode: manifest.versionCode,
      version: manifest.versionName || String(manifest.versionCode),
      url: manifest.url,
      message: manifest.message || '',
    }
  } catch (error) {
    return { available: false, reason: 'error', error: String(error) }
  }
}

// Downloads via the system DownloadManager (progress forwarded as 0..1) and
// resolves once the package installer UI opens.
export async function installApkUpdate(url, onProgress) {
  let listener = null
  let timer
  let received = 0
  let rejectStall
  const stalled = new Promise((_, reject) => { rejectStall = reject })
  const resetDeadline = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      rejectStall(new Error('The download stopped responding.'))
      ApkInstaller.cancel().catch(() => {})
    }, APK_STALL_TIMEOUT_MS)
  }

  resetDeadline()
  let active = true
  try {
    const subscription = ApkInstaller.addListener('progress', (event) => {
      if (!active) return
      if (event.received > received) {
        received = event.received
        resetDeadline()
      }
      onProgress?.(event.total > 0 ? Math.min(1, received / event.total) : 0, Boolean(event.paused))
    }).then((handle) => {
      if (!active) handle.remove().catch(() => {})
      return handle
    })
    listener = await Promise.race([subscription, stalled])
    await Promise.race([ApkInstaller.install({ url }), stalled])
  } finally {
    active = false
    clearTimeout(timer)
    listener?.remove().catch(() => {})
  }
}
