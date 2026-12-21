// Read metadata from a sent message's public link. The service never
// accepts a client-supplied lookup target outside that message.
import { Parser } from 'htmlparser2'
import { linkPlayer, messageLinks } from './messageLinks.mjs'
import { readPublic } from './publicPage.mjs'
import access from '../contactAccess.cjs'

const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)
const clean = (text, max) => (text || '').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g,' ').trim().slice(0, max)

// MARK: - Document head
export function pageInfo(page) {
  if (page.type === 'application/json') {
    try {
      const { title, author_name } = JSON.parse(page.body.toString('utf8'))
      return { title:clean(title, 140), description:clean(author_name, 100) }
    } catch { return {} }
  }
  const values = new Map()
  let title = ''
  let inTitle = false
  let done = false
  const parser = new Parser({
    onopentag(name, attrs) {
      if (name === 'body') done = true
      if (done) return
      inTitle = name === 'title'
      if (name !== 'meta') return
      const key = (attrs.property || attrs.name || '').toLowerCase()
      if (attrs.content && !values.has(key)) values.set(key, attrs.content)
    },
    ontext(text) { if (inTitle && !done) title += text },
    onclosetag(name) {
      if (name === 'title') inTitle = false
      if (name === 'head') done = true
    },
  })
  parser.end(page.body.toString('utf8'))
  const image = values.get('og:image:secure_url') || values.get('og:image') || values.get('twitter:image')
  let imageUrl
  try { if (image) imageUrl = new URL(image, page.href).href } catch { /* title is still useful */ }
  return {
    title:clean(values.get('og:title') || values.get('twitter:title') || title, 140),
    description:clean(values.get('og:description') || values.get('twitter:description') || values.get('description'), 230),
    imageUrl,
  }
}

function thumbnail(page) {
  if (!page?.body?.length) return ''
  const { type, body } = page
  const magic = body.subarray(0, 12).toString('hex')
  if ((type === 'image/jpeg' && magic.startsWith('ffd8ff'))
    || (type === 'image/png' && magic.startsWith('89504e470d0a1a0a'))
    || (type === 'image/webp' && magic.startsWith('52494646') && magic.endsWith('57454250'))) {
    return 'data:' + type + ';base64,' + body.toString('base64')
  }
  return ''
}

export async function previewPage(href, read = readPublic) {
  const signal = AbortSignal.timeout(6000)
  const player = linkPlayer(href)
  if (player && !player.provider) return {}
  const source = player?.provider === 'YouTube'
    ? 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + player.id)
    : href
  const page = await read(source, signal).catch(() => null)
  if (page?.type.startsWith('image/')) return { image:thumbnail(page) }
  const { title, description, imageUrl } = page ? pageInfo(page) : {}
  const info = { title:title || '', description:description || '' }
  // Resolve short sharing URLs for official players only. The original
  // link remains visible and is always the user's navigation target.
  if (!player && page && linkPlayer(page.href)?.provider) info.resolved = page.href
  const artwork = player?.provider === 'YouTube'
    ? 'https://i.ytimg.com/vi/' + player.id + '/hqdefault.jpg' : imageUrl
  if (artwork) info.image = thumbnail(await read(artwork, signal).catch(() => null))
  return info
}

// MARK: - Room access
export async function messagePreview({ db, uid, input, fail, fetchPreview = previewPage }) {
  if (!uid) throw fail('unauthenticated')
  const { turnId, contactUid, href } = input
  if (!validId(uid) || !validId(turnId) || typeof href !== 'string' || href.length > 4096
    || (contactUid != null && (!validId(contactUid) || uid === contactUid))) throw fail('invalid-argument')
  const members = contactUid ? [uid, contactUid].sort() : [uid]
  const scope = contactUid ? 'rooms/' + members.join('_') : 'users/' + uid
  if (contactUid) {
    const [room, me, them] = await db.getAll(db.doc(scope), db.doc('users/' + uid + '/meta/profile'),
      db.doc('users/' + contactUid + '/meta/profile'))
    const stored = room.data()?.members
    if (!Array.isArray(stored) || stored.length !== 2 || !members.every(id => stored.includes(id))
        || !access.hasCurrentLink(me.data(), contactUid) || !access.hasCurrentLink(them.data(), uid)) {
      throw fail('permission-denied')
    }
  }
  const turn = (await db.doc(scope + '/turns/' + turnId).get()).data()
  // The local bubble can appear before room sync has committed a send/edit.
  if (!turn || !members.includes(turn.user) || !messageLinks(turn.text).some(link => link.card && link.href === href)) {
    return { pending:true }
  }
  return fetchPreview(href)
}
