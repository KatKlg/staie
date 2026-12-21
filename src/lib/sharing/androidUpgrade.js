// Only this Android build has been authorised for an installer prompt.
// A future web bundle or version published on the site cannot opt users
// into another installation through this offer.
const BUILD = 25
const HOST = 'https://getstaie.web.app'
const KEY = 'staie-share-upgrade-' + BUILD

export async function offerShareUpgrade({ app, installer, canOffer, storage, request }) {
  if (!canOffer() || storage.getItem(KEY)) return
  const installed = Number((await app.getInfo()).build)
  if (!Number.isInteger(installed) || installed < 1 || installed >= BUILD) return
  const response = await request(HOST + '/updates/android.json', { cache:'no-store' })
  if (!response.ok) return
  const { versionCode, url } = await response.json()
  if (versionCode !== BUILD || url !== HOST + '/downloads/staie-android-v' + BUILD + '.apk') return
  if (!canOffer() || storage.getItem(KEY)) return

  // The native call resolves when Android takes over. A cancellation in
  // Android is final. A failed transfer never reached the confirmation.
  storage.setItem(KEY, 'offered')
  try {
    await installer.install({ url })
  } catch (error) {
    if (error?.code?.startsWith('DOWNLOAD_') || error?.code === 'INSTALLER_UNAVAILABLE') {
      storage.removeItem(KEY)
    }
    throw error
  }
}
