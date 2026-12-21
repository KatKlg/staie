// Android supplies temporary content grants. Keep the payload out of
// the persisted store and never open untrusted network URLs as files.
import { Capacitor, registerPlugin } from '@capacitor/core'
import { mediaLimitError } from '../mediaUpload'

const incoming = registerPlugin('IncomingShare')

function localFile(item) {
  if (!item.uri?.startsWith('content://')) throw new Error('Unsupported source')
  const url = new URL(Capacitor.convertFileSrc(item.uri))
  if (url.origin !== location.origin || !url.pathname.startsWith('/_capacitor_content_/')) {
    throw new Error('Unsupported source')
  }
  return { ...item, url:url.href, name:item.name || 'Shared media' }
}

export function observeShares(show) {
  let stopped = false
  let revision = 0
  async function refresh() {
    const current = ++revision
    const share = await incoming.current()
    if (stopped || current !== revision) return
    if (!share.id) return show(null)
    try {
      if (share.unavailable) throw new Error()
      const files = share.files.map(localFile)
      const error = files.map(file => mediaLimitError(file.type, file.size)).find(Boolean)
      show({ id:share.id, files, text:share.text || '', error })
    } catch {
      show({ id:share.id, error:'Staie couldn’t read this share.', files:[], text:'' })
    }
  }
  const listen = () => refresh().catch(() => {})
  const listener = incoming.addListener('available', listen)
  listener.then(listen).catch(() => {})
  return {
    finish: async id => {
      await incoming.finish({id})
      await refresh()
    },
    stop: () => {
      stopped = true
      listener.then(handle => handle.remove()).catch(() => {})
    },
  }
}

// A cloud gallery may not report a size until the stream is opened.
// Stop reading as soon as the existing chat media limit is crossed.
export async function readSharedFile(item) {
  const response = await fetch(item.url)
  if (!response.ok || !response.body) throw new Error('Media unavailable')
  const reader = response.body.getReader()
  const pieces = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      const error = mediaLimitError(item.type, size)
      if (error) {
        await reader.cancel()
        throw new Error(error)
      }
      pieces.push(value)
    }
  } finally { reader.releaseLock() }
  if (!size) throw new Error('Empty media')
  return new File(pieces, item.name, {type:item.type})
}
