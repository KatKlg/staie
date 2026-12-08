function openNativeHandoff() {
  if (!window.androidBridge) return
  const marker = document.getElementById('root')
  // Previously installed Android shells use this element as their readiness signal.
  if (marker && !marker.firstElementChild) marker.append(document.createElement('span'))
}

export function prepareNativeStartup() {
  const startup = document.getElementById('staie-startup')
  const logo = startup?.querySelector('img')
  if (!logo) return

  const syncNativeWordmark = () => {
    const aligned = startup.style.getPropertyValue('--startup-shift-y') && logo.naturalWidth
    if (aligned) {
      startup.setAttribute('data-native-aligned', '')
      openNativeHandoff()
    } else if (!startup.hasAttribute('data-finished')) {
      return
    }
    observer.disconnect()
    logo.removeEventListener('load', syncNativeWordmark)
  }
  const observer = new MutationObserver(syncNativeWordmark)
  observer.observe(startup, { attributes: true, attributeFilter: ['style', 'data-finished'] })
  logo.addEventListener('load', syncNativeWordmark)
  syncNativeWordmark()
}

export function showStartup(loading) {
  const startup = document.getElementById('staie-startup')
  startup?.toggleAttribute('data-finished', !loading)
  startup?.setAttribute('aria-hidden', String(!loading))
  if (!loading) openNativeHandoff()
}
