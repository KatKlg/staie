// Shared by the composer, sent messages and the callable. Keep the exact
// character offsets so editing, copying and quoting still use the original.
import LinkifyIt from 'linkify-it'

const parser = new LinkifyIt({ fuzzyEmail: false })
  .tlds(['app','dev','ai','xyz','online','site','tech','video','music','live','link','social','shop','news','world','cloud','art','design','page','blog','store','space','studio','digital'], true)
export const MAX_CARDS = 3

// MARK: - Extract web addresses without interpreting HTML or custom schemes
export function messageLinks(text) {
  if (typeof text !== 'string' || !text.includes('.')) return []
  const links = []
  const cards = new Set()
  for (const { schema, index, lastIndex, raw } of parser.match(text) || []) {
    if (!['', 'https:', 'http:', '//'].includes(schema)) continue
    let url
    try {
      url = new URL(schema === '' ? 'https://' + raw : schema === '//' ? 'https:' + raw : raw)
    } catch { continue }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) continue
    const { href, host } = url
    const card = cards.size < MAX_CARDS && !cards.has(href)
    if (card) cards.add(href)
    links.push({ href, host, index, lastIndex, raw, card })
  }
  return links
}

// MARK: - Playback routes
// Only construct embeds from known origins and validated identifiers.
// Open Graph HTML, arbitrary player URLs and scripts never become UI.
function youtubeTime(value = '') {
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(\d*)s?$/.exec(value || '')
  if (!match) return 0
  const seconds = Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3])
  return Number.isSafeInteger(seconds) ? seconds : 0
}

export function linkPlayer(href) {
  const url = new URL(href)
  if (url.port || url.username || url.password) return null
  const host = url.hostname.replace(/^www\./, '')
  const path = url.pathname
  const query = url.searchParams
  if (['youtu.be','youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)) {
    const id = host === 'youtu.be' ? path.split('/')[1] : path === '/watch' ? query.get('v')
      : path.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1]
    if (/^[\w-]{11}$/.test(id || '')) {
      const start = youtubeTime(query.get('t') || query.get('start'))
      return { kind:'video', provider:'YouTube', id,
        src:'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1' + (start ? '&start=' + start : '') }
    }
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = path.match(/^\/(?:video\/|channels\/[^/]+\/)?(\d+)(?:\/([a-z0-9]+))?\/?$/i)
    const hash = match?.[2] || query.get('h')
    if (match) return { kind:'video', provider:'Vimeo', src:'https://player.vimeo.com/video/' + match[1]
      + '?autoplay=1&dnt=1' + (hash && /^[a-z0-9]+$/i.test(hash) ? '&h=' + hash : '') }
  }
  if (host === 'open.spotify.com') {
    const match = path.match(/^\/(?:intl-[\w-]+\/)?(?:embed\/)?(track|episode|album|playlist|show|artist)\/([a-zA-Z0-9]+)\/?$/)
    if (match) return { kind:'music', provider:'Spotify', src:'https://open.spotify.com/embed/' + match[1] + '/' + match[2] }
  }
  if (host === 'soundcloud.com' && /^\/[\w-]+\/[\w-]+/.test(path)) {
    return { kind:'music', provider:'SoundCloud', src:'https://w.soundcloud.com/player/?auto_play=true&url=' + encodeURIComponent('https://soundcloud.com' + path) }
  }
  if (host === 'tiktok.com' || host === 'm.tiktok.com') {
    const id = path.match(/^\/(?:@[^/]+\/video|player\/v1)\/(\d+)(?:\/|$)/)?.[1]
    if (id) return { kind:'portrait', provider:'TikTok', src:'https://www.tiktok.com/player/v1/' + id + '?autoplay=1' }
  }
  if (url.protocol !== 'https:') return null
  if (/\.(mp4|m4v|webm|mov|ogv)$/i.test(path)) return { kind:'video', src:href }
  if (/\.(mp3|m4a|ogg|oga|aac|wav|flac|opus)$/i.test(path)) return { kind:'audio', src:href }
  return null
}
