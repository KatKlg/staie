// Render addresses separately from message taps, preserving the original
// text for editing, quoting, accessibility and message selection.
import { useMemo } from 'react'
import { messageLinks } from '../../../functions/links/messageLinks.mjs'
import LinkPreview, { DraftPreview } from './LinkPreview'

export function ComposerLink({ text }) {
  const first = useMemo(() => messageLinks(text)[0], [text])
  return first ? <DraftPreview link={first} /> : null
}

export default function MessageText({ text, turnId, selecting, caption }) {
  const links = useMemo(() => messageLinks(text), [text])
  const parts = []
  let offset = 0
  if (!selecting) {
    for (const link of links) {
      parts.push(text.slice(offset, link.index))
      parts.push(
        <a key={link.index} href={link.href} target="_blank" rel="noopener noreferrer ugc"
          referrerPolicy="no-referrer" dir="ltr" className="chat-link"
          onClick={event => event.stopPropagation()}>{link.raw}</a>
      )
      offset = link.lastIndex
    }
  }
  return (
    <>
      <div className={'whitespace-pre-wrap leading-snug ' + (caption ? 'text-[14px]' : 'text-[15px]')}>
        {parts}{text?.slice(offset)}
      </div>
      {!selecting && links.filter(link => link.card).map(link => (
        <LinkPreview key={link.href} link={link} turnId={turnId} />
      ))}
    </>
  )
}
