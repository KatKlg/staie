import { Network } from '@capacitor/network'
import { useBridgeStore } from '../stores/useBridgeStore'

// Media + data preferences in one place: auto-download rules per network,
// data-saver behavior, and auto-save to gallery. Roaming can't be told apart
// from cellular by any web or native API, so mobile-network rules cover it.

export async function networkType() {
  try {
    const status = await Network.getStatus()
    return status.connectionType // 'wifi' | 'cellular' | 'none' | 'unknown'
  } catch {
    return 'unknown'
  }
}

export async function shouldAutoDownload() {
  const prefs = useBridgeStore.getState().notifPrefs
  const type = await networkType()
  if (type === 'wifi') return prefs.autoDownload?.wifi !== false
  if (type === 'cellular') {
    if (prefs.dataSaver) return false
    return !!prefs.autoDownload?.mobile
  }
  return true // unknown: behave like wifi
}

export async function shouldSaveData() {
  const prefs = useBridgeStore.getState().notifPrefs
  return !!prefs.dataSaver && (await networkType()) === 'cellular'
}

// Called when partner media turns arrive: prefetch images per the network
// rules, and drop them into the gallery when the user opted in.
export async function maybePrefetchMedia(turns) {
  const s = useBridgeStore.getState()
  const me = s.currentUserId
  const media = (turns || []).filter(
    (t) => t.user && t.user !== me && t.mediaUrl && (t.mediaType || '').startsWith('image/')
  )
  if (media.length === 0) return
  if (!(await shouldAutoDownload())) return
  for (const t of media) {
    const img = new Image()
    img.src = t.mediaUrl
  }
  if (s.notifPrefs.autoSaveGallery) {
    const type = await networkType()
    if (s.notifPrefs.dataSaver && type === 'cellular') return
    const { registerPlugin, Capacitor } = await import('@capacitor/core')
    if (!Capacitor.isNativePlatform()) return
    const Gallery = registerPlugin('Gallery')
    for (const t of media) {
      Gallery.saveImage({ url: t.mediaUrl }).catch(() => {})
    }
  }
}
