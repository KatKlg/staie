// One player per transcript. Opening another link stops the previous
// player. The outlet sits under its message so narrow bubbles don't crop
// provider controls or steal swipe gestures from the video timeline.
import { createContext, useContext, useEffect, useRef, useState } from 'react'

const Playback = createContext(null)

export function ChatPlayback({ children }) {
  const state = useState(null)
  return <Playback.Provider value={state}>{children}</Playback.Provider>
}

export function useLinkPlayback(turnId, href) {
  const [active, setActive] = useContext(Playback)
  const playing = active?.turnId === turnId && active?.href === href
  useEffect(() => {
    if (playing) return () => setActive(current => current === active ? null : current)
  }, [playing, active, setActive])
  return {
    playing,
    play: (player, title) => setActive({turnId, href, player, title}),
    close: () => setActive(null),
  }
}

function InlinePlayer({ player, title, href }) {
  const [failed, setFailed] = useState(false)
  const host = useRef(null)
  useEffect(() => {
    host.current?.scrollIntoView({ block:'nearest', behavior:'smooth' })
  }, [])
  const Media = player.kind === 'audio' ? 'audio' : 'video'
  return (
    <div ref={host} className="overflow-hidden rounded-2xl app-surface-secondary">
      {player.provider ? (
        <iframe title={title} className={'chat-player chat-player-' + player.kind} src={player.src}
          referrerPolicy="strict-origin-when-cross-origin" allowFullScreen
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox" />
      ) : failed ? (
        <a href={href} target="_blank" rel="noopener noreferrer ugc" className="block p-3 text-xs underline">
          Playback unavailable. Open the link instead.
        </a>
      ) : (
        <Media className="block w-full max-h-80" aria-label={title} src={player.src} controls autoPlay playsInline onError={() => setFailed(true)} />
      )}
    </div>
  )
}

export function LinkPlayerSlot({ turnId, isOwn }) {
  const [active] = useContext(Playback)
  if (active?.turnId !== turnId) return null
  return (
    <div data-no-swipe data-room-swipe-exclude className={'chat-link-player w-full max-w-lg ' + (isOwn ? 'ml-auto' : 'mr-auto')}>
      <InlinePlayer key={active.href} {...active} />
    </div>
  )
}
