// Native Android releases use a separate version code from live app content.
// This state lives for a single session. Only the installed build decides
// whether a package is still needed, even after an interrupted download.
import { createStore } from 'zustand/vanilla'

const HOST = 'https://getstaie.web.app'
const MANIFEST = HOST + '/updates/android.json'
const STALL_MS = 60_000

// MARK: - Only accept versioned Staie packages from our release script
function availablePackage(build, manifest) {
  const installed = Number(build)
  const { versionCode, url } = manifest || {}
  if (!Number.isSafeInteger(installed) || installed < 1 ||
      !Number.isSafeInteger(versionCode) || versionCode <= installed ||
      url !== HOST + '/downloads/staie-android-v' + versionCode + '.apk') return null
  return { versionCode, url }
}

// MARK: - Android DownloadManager and installer
// Older wrappers can miss the completion broadcast. Measure bytes received
// so repeated callbacks with zero progress cannot keep the card busy forever.
async function installPackage(installer, url, progress) {
  let timer, listener, rejectTimeout
  let received = 0
  let active = true
  const timeout = new Promise((_, reject) => { rejectTimeout = reject })
  const restartDeadline = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      rejectTimeout(new Error('Android download stalled'))
      installer.cancel?.().catch(() => {})
    }, STALL_MS)
  }
  restartDeadline()
  try {
    const subscription = installer.addListener('progress', event => {
      if (!active) return
      if (event.received > received) {
        received = event.received
        restartDeadline()
      }
      progress(event.total > 0 ? Math.min(100, Math.floor(100 * received / event.total)) : null)
    }).then(handle => {
      if (!active) handle.remove().catch(() => {})
      return handle
    })
    listener = await Promise.race([subscription, timeout])
    await Promise.race([installer.install({url}), timeout])
  } finally {
    active = false
    clearTimeout(timer)
    listener?.remove().catch(() => {})
  }
}

// MARK: - Recheck on launch, foreground and ordinary update checks
export function createAndroidUpdate({ app, installer, request }) {
  let checking = null
  let deferred = null
  return createStore((set, get) => ({
    update: null, visible: false, downloading: false, percent: null, failed: false,
    check(resumed = false) {
      if (resumed) deferred = null
      if (get().downloading) return
      if (checking) return checking
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 15000)
      checking = Promise.all([
        app.getInfo(),
        request(MANIFEST, { cache: 'no-store', signal: controller.signal }),
      ]).then(async ([info, response]) => {
        if (!response.ok) return
        const update = availablePackage(info.build, await response.json())
        if (get().downloading) return
        const changed = update?.versionCode !== get().update?.versionCode
        set({
          update,
          visible: !!update && deferred !== update.versionCode,
          failed: !changed && get().failed,
        })
      }).catch(() => {
        // Keep the last known offer during a network interruption.
      }).finally(() => {
        clearTimeout(timer)
        checking = null
      })
      return checking
    },
    dismiss() {
      if (get().downloading) return
      deferred = get().update?.versionCode
      set({ visible: false, failed: false })
    },
    async install() {
      const { visible, update, downloading } = get()
      if (!visible || !update || downloading) return
      set({ downloading: true, percent: null, failed: false })
      try {
        await installPackage(installer, update.url, percent => set({ percent }))
      } catch {
        set({ failed: true })
      } finally {
        // Opening Android's installer is not proof of installation. If the
        // user comes back without updating, the same button can try again.
        set({ downloading: false, percent: null })
      }
    },
  }))
}
