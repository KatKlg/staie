// Android's share sheet hands control to the active Staie workspace.
// Review uses its own text state so nothing in a chat draft is overwritten.
import { useEffect, useRef, useState } from 'react'
import { App } from '@capacitor/app'
import ThreadTargetDrawer from '../ThreadTargetDrawer'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { observeShares } from '../../lib/sharing/incoming'
import { sendShare } from '../../lib/sharing/sendShare'

export default function IncomingShare({ contact, demo }) {
  const uid = useBridgeStore(s => s.currentUserId)
  const [share, setShare] = useState(null)
  const inbox = useRef(null)
  useEffect(() => {
    const subscription = observeShares(setShare)
    inbox.current = subscription
    return subscription.stop
  }, [])
  if (!share || !uid) return null
  return <ShareReview key={share.id} share={share} owner={{uid, contactUid:contact?.uid || null, demo}}
    recipient={demo ? 'Demo' : contact?.name || 'My space'} finish={() => inbox.current.finish(share.id)} />
}

function ShareReview({ share, owner, recipient, finish }) {
  const [target, setTarget] = useState(null)
  const [text, setText] = useState(share.text)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const prepared = useRef(new Map())
  const sending = useRef(false)
  const space = useBridgeStore(s => s.spaces.find(item => item.id === target?.spaceId))
  const thread = useBridgeStore(s => s.threads.find(item => item.id === target?.threadId))
  const back = () => {
    if (sending.current) return
    setError('')
    if (target) setTarget(null)
    else finish()
  }
  useEffect(() => {
    const listener = App.addListener('backButton', back)
    return () => { listener.then(handle => handle.remove()).catch(() => {}) }
  }, [target])

  async function send() {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setError('')
    try {
      await sendShare({ owner, destination:target, text, files:share.files, prepared:prepared.current })
    } catch {
      setError('Couldn’t send this share. Check the destination and try again.')
      sending.current = false
      setBusy(false)
      return
    }
    await finish()
  }

  return (
    <ThreadTargetDrawer
      title={'Share to ' + recipient}
      subtitle={target ? 'Review before sending' : 'Choose a room and thread'}
      action="Next"
      onClose={busy ? undefined : finish}
      onPick={setTarget}
    >
      {share.error ? <p role="alert" className="app-text-secondary text-sm">{share.error}</p> : target ? (
        <div className="space-y-4">
          <button type="button" onClick={back} disabled={busy}
            className="flex items-center gap-2 w-full text-left text-sm font-semibold app-text-primary">
            <span aria-hidden="true">‹</span>
            <span className="truncate">{space?.name} · {thread?.name || target.name}</span>
          </button>
          {share.files.length > 0 && (
            <div className="flex gap-2 overflow-x-auto app-scrollbar">
              {share.files.map(item => (
                <div key={item.uri} className="shrink-0 rounded-2xl overflow-hidden app-surface-secondary">
                  {item.type.startsWith('image/') ? <img src={item.url} alt={item.name} className="h-28 max-w-48 object-contain" />
                    : item.type.startsWith('video/') ? <video src={item.url} aria-label={item.name} controls playsInline preload="metadata" className="h-32 w-56" />
                    : <audio src={item.url} aria-label={item.name} controls preload="metadata" className="w-56" />}
                </div>
              ))}
            </div>
          )}
          <textarea value={text} onChange={event => setText(event.target.value)} disabled={busy}
            placeholder="Add a message…" aria-label="Shared message" rows={3}
            className="block w-full resize-none rounded-2xl border border-[var(--border)] app-surface-secondary p-3 text-[15px] app-text-primary outline-none focus:border-[var(--accent)]" />
          {error && <p role="alert" className="text-sm app-text-secondary">{error}</p>}
          <button type="button" onClick={send} disabled={busy || (!text.trim() && !share.files.length)}
            className="w-full rounded-full app-accent-bg text-sm font-semibold py-3 disabled:opacity-50 press-scale">
            {busy ? 'Sending…' : 'Send'}
          </button>
        </div>
      ) : null}
    </ThreadTargetDrawer>
  )
}
