import { LiveUpdate } from '@capawesome/capacitor-live-update'
import { Capacitor } from '@capacitor/core'

export const BUILD_VERSION = typeof __STAIE_VERSION__ !== 'undefined'
  ? __STAIE_VERSION__
  : '0.1.0'

const UPDATE_URL = 'https://getstaie.web.app/updates/update.json'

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

    return {
      available: true,
      currentVersion,
      version: manifest.version,
      bundleId: manifest.bundleId,
      url: manifest.url,
      mandatory: !!manifest.mandatory,
      message: manifest.message || '',
    }
  } catch (error) {
    return { available: false, reason: 'error', error: String(error) }
  }
}

export async function downloadAndApplyUpdate(bundleId, url) {
  if (!isNative()) return false

  try {
    await LiveUpdate.downloadBundle({ bundleId, url })
  } catch (err) {
    // The silent background updater often downloads the same bundle first;
    // a duplicate download fails even though the bundle is already on disk.
    // Staging is enough in that case. If the copy really is missing,
    // setNextBundle fails and the caller still sees an honest error.
    console.warn('[updater] download failed, trying to stage existing copy', err)
  }
  await LiveUpdate.setNextBundle({ bundleId })
  return true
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
    if (!check.available) return
    await downloadAndApplyUpdate(check.bundleId, check.url)
    console.log(`[updater] staged bundle ${check.bundleId} for next launch`)
  } catch (err) {
    console.warn('[updater] background update failed', err)
  }
}
