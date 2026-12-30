// The composer owns the draft. This temporary panel can only offer it text.
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import { usePerspective } from '../perspective/PerspectiveHost'
import { useCommunicationAssistance } from '../../hooks/useCommunicationAssistance'
import LivingOrb, { AssistanceIcon } from './LivingOrb'
import AssistanceSettings from './AssistanceSettings'
import PrivateSupport from './PrivateSupport'
import IdeaPanel from './IdeaPanel'
import ActivitySymbol from '../ActivitySymbol'
import ConversationMemory from './ConversationMemory'

const ChatAssistance = forwardRef(function ChatAssistance({ partner, onTransfer, onJump, ...props }, ref) {
  const {open:perspective}=usePerspective()
  const panelId = useId()
  const [privateCue,setPrivateCue] = useState(false)
  const anchor = useRef(null)
  const controller = useCommunicationAssistance({ ...props, anchor, privateCue })
  const { page, settings, offline, idea, focus, status, show, close, dismiss } = controller
  const connected = props.owner.uid && props.owner.contactUid
  const setup = settings && !settings.reviewed
  const options = page === 'settings' || setup
  const notes = page === 'notes'
  const title = notes ? 'Conversation memory' : options ? 'Chat assistance' : idea?.label || 'Chat assistance'

  useImperativeHandle(ref, () => ({
    forMessage: controller.openFor,
    notes: () => show('notes'),
  }))

  useEffect(() => {
    if (!page) return
    const away = e => { if (!anchor.current?.contains(e.target)) close() }
    const escape = e => {
      if (e.key !== 'Escape') return
      close()
      anchor.current?.querySelector('.living-orb')?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [page, close])

  return (
    <div className="chat-assistance" data-colour={idea?.colour} ref={anchor}>
      {page && (
        <section id={panelId} role="dialog" aria-label={title} className="assistance-panel assist-stack app-scrollbar glass-card-strong rounded-[var(--radius-lg)] app-text-primary text-[13px]" data-no-swipe>
          <div className="assist-heading">
            <AssistanceIcon name={idea?.icon} />
            <span className="font-display text-[17px] leading-tight">{title}</span>
            {!notes && (
              <button type="button" aria-label="Notes &amp; memory" title="Notes &amp; memory" onClick={() => show('notes')}>
                <ActivitySymbol name="answers" className="w-[18px] h-[18px]" />
              </button>
            )}
            {!options && connected && settings && (
              <button type="button" aria-label="Preferences" title="Preferences" onClick={() => show('settings')}>
                <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                  <path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>
                </svg>
              </button>
            )}
            <button type="button" aria-label="Close assistance" onClick={close}>×</button>
          </div>
          {notes ? <ConversationMemory /> : !connected ? (
            <p className="assist-secondary">Live assistance is available in a linked chat.</p>
          ) : !settings ? (
            <p role="status">{offline ? 'Chat preferences are unavailable.' : 'Loading preferences…'}</p>
          ) : options ? (
            <AssistanceSettings owner={props.owner} settings={settings} save={controller.save} partner={partner} focus={focus} />
          ) : (
            <IdeaPanel key={controller.revision ?? 'new'} idea={idea} status={status} focus={focus}
              question={controller.question} canAsk={settings.everyday && settings.effective.conversation}
              ownWords={controller.ownWords} ask={controller.ask} dismiss={dismiss}
              jump={id => { close(); onJump(id) }}
              hasDraft={Boolean(props.draft.trim())}
              showSource={focus?.id !== props.turns.at(-1)?.id}
              transfer={(text, append) => { dismiss('accepted'); onTransfer(text, append) }} />
          )}
          {perspective && !notes && !options && idea?.approach && focus && !props.draft && (
            <button className="assist-link min-h-[44px]" onClick={()=>{
              close()
              perspective(focus,idea.approach)
            }}>Explore in Perspective</button>
          )}
          {(notes || (page === 'settings' && !setup)) && (
            <button className="assist-link" onClick={() => show('idea')}>Back</button>
          )}
        </section>
      )}
      {connected && props.enabled && settings?.immediate && (
        <PrivateSupport key={JSON.stringify([props.owner.uid,props.owner.contactUid,props.threadId,
          settings.scopeRevision])} head={props.turns.at(-1)?.id}
          uid={props.owner.uid} contactUid={props.owner.contactUid} threadId={props.threadId}
          draft={props.draft} replyId={props.replyId} settings={settings} busy={Boolean(page)} onVisible={setPrivateCue} />
      )}
      <LivingOrb idea={privateCue && !page ? null : idea} expanded={Boolean(page)} panelId={panelId} onClick={controller.toggle} />
    </div>
  )
})

export default ChatAssistance
