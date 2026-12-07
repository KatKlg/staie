import { useBridgeStore } from '../stores/useBridgeStore'
import { usePersonName } from '../hooks/usePersonName'

function quoteText(turn) {
  if (!turn) return 'Original message unavailable'
  if (turn.kind === 'image' || turn.kind === 'video') {
    return turn.text?.replace(/^\[(Photo|Video)\]\s*/, '').trim() || (turn.kind === 'image' ? 'Photo' : 'Video')
  }
  if (turn.kind === 'voice') return 'Voice message'
  return turn.text?.trim() || 'Message'
}

export default function ReplyQuote({ target, onJump, inComposer = false }) {
  const participantName = useBridgeStore((s) => s.participants.find((p) => p.id === target?.user)?.name)
  const author = usePersonName(target?.user, participantName)
  const className = `block max-w-full min-w-0 rounded-lg border-l-[3px] px-2.5 py-1.5 text-left leading-tight ${
    inComposer ? 'flex-1 app-accent-light border-[var(--accent)] app-text-primary' : 'mb-1.5 bg-black/[0.15] border-current'
  }`
  const preview = (
    <>
      {target && <span className="block truncate text-[11px] font-semibold">{author || 'Message'}</span>}
      <span className="block truncate text-[12px] opacity-80">{quoteText(target)}</span>
    </>
  )

  if (!target) return <div className={className}>{preview}</div>

  return (
    <button
      type="button"
      title="Jump to original message"
      aria-label={`Jump to original message from ${author || 'the sender'}`}
      className={`${className} hover:brightness-110`}
      onClick={(event) => {
        event.stopPropagation()
        onJump(target.id)
      }}
    >
      {preview}
    </button>
  )
}
