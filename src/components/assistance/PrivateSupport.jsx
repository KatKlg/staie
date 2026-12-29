// MARK: - Temporary private help, separate from the everyday orb
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { draftSupport, watchSupport } from '../../lib/intelligence/privateSupport'

const copy = {
  en:{
    label:'Private support',draft:'Before sending',dismiss:'Dismiss',urgent:'Support now',
    pause:'You can pause here. Leave room for distance and respect any request to stop.',
    distance:'You don’t owe a reply. You can step away or set a limit if that feels right for you.',
    safety:'Your safety comes first. You can leave this conversation and reach out to someone you trust or local emergency services if you’re in immediate danger.',
  },
  el:{
    label:'Ιδιωτική υποστήριξη',draft:'Πριν το στείλεις',dismiss:'Κλείσιμο',urgent:'Υποστήριξη τώρα',
    pause:'Μπορείς να κάνεις μια παύση. Δώσε χώρο και σεβάσου τυχόν αίτημα να σταματήσει η συζήτηση.',
    distance:'Δεν χρειάζεται να απαντήσεις. Μπορείς να απομακρυνθείς ή να βάλεις ένα όριο, αν το θέλεις.',
    safety:'Προέχει η ασφάλειά σου. Μπορείς να αποχωρήσεις από τη συζήτηση και να ζητήσεις βοήθεια από κάποιον που εμπιστεύεσαι ή, αν κινδυνεύεις άμεσα, από τις τοπικές υπηρεσίες έκτακτης ανάγκης.',
  },
}

export default function PrivateSupport(view) {
  const {settings,threadId,draft,replyId,busy} = view
  const words = copy[settings.language] || copy.en
  const [visible,setVisible] = useState(!document.hidden)
  const [offer,setOffer] = useState(null)
  const [preview,setPreview] = useState(null)
  const [detail,setDetail] = useState(null)
  const [presented,setPresented] = useState(null)
  const revision = useRef(0)
  const trigger = useRef(null)
  const active = offer || preview
  const suppressed = useRef(false)
  const {onVisible} = view
  useLayoutEffect(()=>{
    onVisible(Boolean(active))
    return ()=>onVisible(false)
  },[active,onVisible])
  useLayoutEffect(()=>{ suppressed.current = false },[draft,replyId])
  const ready = visible && !busy

  useEffect(()=>{
    const update = ()=>setVisible(!document.hidden)
    document.addEventListener('visibilitychange',update)
    return ()=>document.removeEventListener('visibilitychange',update)
  },[])

  useEffect(()=>{
    if (!ready || !settings.effective.risk || !threadId) return
    let token, timer, stopped = false
    const stop = watchSupport(view,async send=>{
      token = send
      clearTimeout(timer)
      setOffer(null)
      setDetail(null)
      setPresented(null)
      if (!send) return
      const start = performance.now()
      const claim = await send('claim').catch(()=>null)
      if (!claim || stopped || token !== send) return
      const remaining = claim.duration - (performance.now()-start)
      if (remaining <= 0) return
      const next = {send,urgency:claim.urgency}
      if (claim.resume) setPresented(next)
      setOffer(next)
      timer = setTimeout(()=>{ setOffer(null); setDetail(null) },remaining)
    })
    return ()=>{ stopped = true; stop(); clearTimeout(timer); setOffer(null); setDetail(null) }
  },[visible,threadId,settings.effective.risk,busy])

  useEffect(()=>{
    if (!offer || !ready || presented === offer) return
    let cancelled = false
    const frame = requestAnimationFrame(async ()=>{
      if (document.hidden || !trigger.current?.getClientRects().length) return
      const result = await offer.send('presented').catch(()=>null)
      if (!cancelled) {
        if (result?.ok) setPresented(offer)
        else setOffer(null)
      }
    })
    return ()=>{ cancelled = true; cancelAnimationFrame(frame) }
  },[offer,ready,presented])

  useLayoutEffect(()=>{
    setPreview(null)
    if (!ready || offer || suppressed.current || !settings.drafts || !settings.effective.draftRisk || !draft.trim() || draft.length>10000) return
    let current = true, expiry
    const ticket = ++revision.current
    const delay = setTimeout(async ()=>{
      const cue = await draftSupport(view,ticket,()=>current && !document.hidden).catch(()=>null)
      if (!current || !cue) return
      setPreview({cue,urgency:cue.urgency})
      expiry = setTimeout(()=>setPreview(null),15000)
    },600)
    return ()=>{ current = false; clearTimeout(delay); clearTimeout(expiry) }
  },[draft,replyId,view.head,ready,offer,settings.drafts,settings.effective.draftRisk])

  if (!ready || !active) return null
  const cue = detail?.source === active && detail.cue
  const label = active.urgency === 'now' ? words.urgent : offer ? words.label : words.draft
  async function toggle() {
    if (cue) return setDetail(null)
    const content = offer ? (await offer.send('open').catch(()=>null))?.cue : preview.cue
    if (content) setDetail({source:active,cue:content})
    else setOffer(null)
  }
  function dismiss() {
    suppressed.current = true
    if (offer) offer.send('dismiss').catch(()=>{})
    setDetail(null)
    setOffer(null)
    setPreview(null)
  }
  return <aside className="private-support app-text-primary text-[13px]" data-no-swipe aria-label={label}
    onKeyDown={event=>{ if (event.key === 'Escape') dismiss() }}>
    {cue && <p className="glass-card-strong rounded-[var(--radius-lg)] p-3" role="status">{cue.guidance || words[cue.kind]}</p>}
    <div className="flex items-center gap-1" aria-live="polite">
      <button ref={trigger} type="button" className="assist-chip" disabled={!!offer && presented !== offer}
        aria-expanded={!!cue} onClick={toggle}>{label}</button>
      <button type="button" className="assist-link" disabled={!!offer && presented !== offer} onClick={dismiss}>{words.dismiss}</button>
    </div>
  </aside>
}
