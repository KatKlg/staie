// Brand surfaces and typography come from the chat. The player is only
// mounted in response to a deliberate tap, never during a preview fetch.
import { useEffect, useRef, useState } from 'react'
import { linkPlayer } from '../../../functions/links/messageLinks.mjs'
import { previewForTurn } from '../../lib/chatLinkPreview'
import { useLinkPlayback } from './LinkPlayback'
import './links.css'

const stopTap = event => event.stopPropagation()

function LinkIcon({ play = false, external = false }) {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      {play ? <path d="M7 4 20 12 7 20Z" fill="currentColor" /> : external
        ? <path d="M6 18 18 6M7 6h11v11" />
        : <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" />}
    </svg>
  )
}

// MARK: - Draft and destination labels
function fallback(link, player) {
  if (player?.provider) return player.provider
  const path = new URL(link.href).pathname.split('/').filter(Boolean).at(-1)
  if (path) {
    try { return decodeURIComponent(path).replace(/[-_]+/g,' ') } catch { return path }
  }
  return link.host
}

export function DraftPreview({ link }) {
  const player = linkPlayer(link.href)
  const title = fallback(link, player)
  return (
    <div className="mx-2 mt-1 flex min-w-0 items-center gap-2 rounded-2xl app-surface-secondary px-3 py-2 text-xs app-text-primary">
      <LinkIcon play={Boolean(player)} />
      <span className="truncate font-semibold">{title}</span>
      {title !== link.host && <span className="truncate app-text-secondary">{link.host}</span>}
    </div>
  )
}

// MARK: - Sent message
export default function LinkPreview({ link, turnId }) {
  const host = useRef(null)
  const [metadata, setMetadata] = useState(null)
  const { playing, play, close } = useLinkPlayback(turnId, link.href)
  const direct = linkPlayer(link.href)
  const redirected = metadata?.resolved && linkPlayer(metadata.resolved)
  const player = direct || (redirected?.provider ? redirected : null)
  const title = metadata?.title || fallback(link, player)
  const artwork = metadata?.image
  const mediaOnly = Boolean(direct && !direct.provider)

  useEffect(() => {
    if (mediaOnly) return
    let current = true
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      previewForTurn(turnId, link.href).then(data => {
        if (current) setMetadata(data)
      })
    })
    observer.observe(host.current)
    return () => { current = false; observer.disconnect() }
  }, [link.href, turnId, mediaOnly])

  const open = { href:link.href, target:'_blank', rel:'noopener noreferrer ugc', referrerPolicy:'no-referrer' }
  const label = player?.provider || (player?.kind === 'audio' ? 'audio' : 'video')
  return (
    <div ref={host} className="chat-link-card app-surface-secondary" onClick={stopTap}>
      {!playing && player ? (
        <button type="button" className="chat-link-play" aria-label={'Play ' + label + ' in chat'} onClick={() => play(player, title)}>
          {artwork && <img alt="" src={artwork} />}
          <span className="app-surface-popover app-text-primary app-shadow"><LinkIcon play /></span>
        </button>
      ) : null}
      <div className="flex items-center">
        <a {...open} aria-label={'Open ' + link.host} className="flex min-w-0 flex-1 items-center gap-2 p-2.5 hover:underline">
          {!player && (artwork
            ? <img alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" src={artwork} />
            : <LinkIcon />)}
          <span className="min-w-0 flex-1">
            <bdi className="line-clamp-2 text-[13px] leading-snug font-semibold" dir="auto">{title}</bdi>
            {!player && metadata?.description && (
              <bdi className="line-clamp-2 mt-0.5 text-xs opacity-80" dir="auto">{metadata.description}</bdi>
            )}
            {title !== link.host && <span className="block truncate text-[11px] opacity-75" dir="ltr">{link.host}</span>}
          </span>
          <LinkIcon external />
        </a>
        {playing && <button type="button" aria-label="Close player" onClick={close}
          className="h-10 w-10 shrink-0 rounded-full hover:app-surface-secondary">×</button>}
      </div>
    </div>
  )
}
