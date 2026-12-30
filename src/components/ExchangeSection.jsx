import { playCall } from './experiences/useExperiencePlay'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { KIND_META } from './TimeCapsule'
import NotifBadge from './NotifBadge'
import { activityAttributes } from '../hooks/useVisibleActivity'
import { exchangeEvent } from '../../functions/activityEvents.mjs'
import {
  TIERS,
  TIER_COST,
  TIER_LABEL,
  TIER_EMOJI,
  DECLINE_COST,
  ASK_COST,
  currentWeekKey,
  ongoing,
} from '../lib/exchangeEngine'
import { callActivity } from '../lib/gemini'
import { useExperience, acknowledge } from '../hooks/useExperience'

const Experience=lazy(()=>import('./experiences/Experience'))

function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function TokenIcon({ size }) {
  return (
    <img
      src="/diamond-heart.png"
      alt="diamond"
      className="inline-block select-none"
      style={{
        width: size ? `${size}px` : '1.6em',
        height: size ? `${size}px` : '1.6em',
        verticalAlign: '-0.3em',
        filter: 'drop-shadow(0 0 5px rgba(168, 150, 255, 0.45))',
      }}
      draggable="false"
    />
  )
}

export default function ExchangeSection({ activityTarget }) {
  const {
    participants, currentUserId, tokenBalances, exchanges,
  } = useBridgeStore()

  const partner = participants.find((p) => p.id !== currentUserId)
  const balance = tokenBalances[currentUserId] || 0

  const [tab, setTab] = useState('inbox')

  const incoming = useMemo(
    () => exchanges
      .filter((e) => e.toId === currentUserId && (ongoing(e) || e.id === activityTarget?.id))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [exchanges, currentUserId, activityTarget?.id]
  )

  const outgoing = useMemo(
    () => exchanges
      .filter((e) => e.fromId === currentUserId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [exchanges, currentUserId]
  )
  const requestedExchange = activityTarget && exchanges.find((exchange) => exchange.id === activityTarget.id)
  useEffect(() => {
    if (requestedExchange) setTab(requestedExchange.fromId === currentUserId ? 'sent' : 'inbox')
  }, [activityTarget, requestedExchange, currentUserId])

  // NOTE: early return stays below the hooks — a partner linking mid-session
  // flips this branch, and hooks before/after must stay in the same order.
  if (!partner) {
    return (
      <section className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5">
        <div className="font-display text-[16px] sm:text-[17px] app-text-primary mb-2">The Exchange</div>
        <p className="text-[13px] app-text-secondary text-center py-4">
          Invite someone to share an experience once you’re linked.
        </p>
      </section>
    )
  }

  const actionableCount = incoming.filter((e) => e.status === 'pending').length

  const tabs = [
    { key: 'inbox', label: `For you${actionableCount ? ` · ${actionableCount}` : ''}` },
    { key: 'ask', label: 'Ask' },
    { key: 'sent', label: `Sent${outgoing.some((e) => ['countered','negotiating'].includes(e.status) && e.lastActor !== currentUserId) ? ' · !' : ''}` },
  ]

  return (
    <section className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="font-display text-[16px] sm:text-[17px] app-text-primary">The Exchange</span>
          <NotifBadge count={actionableCount + outgoing.filter((e) => ['countered','negotiating'].includes(e.status) && e.lastActor !== currentUserId).length} />
        </div>
        <div
          className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-1 rounded-full app-surface-secondary border border-[var(--border)] app-text-primary"
          title="Your diamonds. Earn by doing asks; refills to 3 every week"
        >
          <TokenIcon size={26} /> {balance}
        </div>
      </div>

      <div className="flex gap-1 mb-4 app-surface-secondary rounded-full p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
              tab === t.key ? 'app-accent-bg app-shadow-sm' : 'app-text-secondary hover:app-text-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'ask' ? <Invite balance={balance} partner={partner} /> :
        <Invitations items={tab === 'sent' ? outgoing : incoming} partner={partner} />}
    </section>
  )
}

function exchangeActivityAttributes(exchange, participants, currentUserId) {
  const event = exchangeEvent(exchange, participants)
  return event?.to === currentUserId ? activityAttributes(event.id, event.at) : {}
}

const field = 'w-full app-surface-tertiary app-text-primary rounded-[var(--radius-sm)] px-3 py-2 text-[13px] focus:ring-1 focus:ring-[var(--accent)] outline-none'
const button = 'rounded-full px-3 py-2 text-[12px] press-scale disabled:opacity-50 '
const primary = button+'app-accent-bg'
const secondary = button+'app-surface-tertiary app-text-primary'

function Invitations({items,partner}) {
  if (!items.length) return <p className="text-center text-[13px] app-text-meta py-5">No invitations here yet.</p>
  return <div className="space-y-3">
    {items.map(ex=><Invitation key={ex.id} ex={ex} partner={partner} />)}
  </div>
}

function Effort({tier}) {
  return <span className="text-[12px] font-medium app-text-primary">
    {TIER_EMOJI[tier]} {TIER_LABEL[tier]} · {TIER_COST[tier]} <TokenIcon size={16} />
  </span>
}

function Invitation({ex,partner}) {
  const {participants,currentUserId:me,tokenBalances,performExchange,declineAllowance,experienceSession} = useBridgeStore()
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [progress,setProgress] = useState('')
  const [tier,setTier] = useState('')
  const recipient = ex.toId === me
  const charge = (experienceSession || declineAllowance?.week===currentWeekKey()) && declineAllowance?.used?.includes(me) ? DECLINE_COST : 0
  const pending = ex.status==='pending'
  const negotiating = ex.status==='negotiating'
  const proposed = ex.agreedTier || tier
  const who = id => id===me?'You':partner.name

  async function act(action,details={}) {
    if (busy) return false
    setBusy(true)
    const ok = await performExchange(action,{id:ex.id,expected:ex.revision||0,...details})
    setBusy(false)
    setError(ok?'':'Couldn’t save this change. Check the latest invitation and try again.')
    if (ok) setTier('')
    return ok
  }

  return <article data-activity-target={ex.id} {...exchangeActivityAttributes(ex,participants,me)}
    className="rounded-[var(--radius)] app-surface-secondary p-3.5 space-y-3 text-[13px] app-text-secondary break-words">
    <div className="flex items-center justify-between gap-2 text-[11px] app-text-meta">
      <span>{recipient?'From':'To'} {partner.name} · {ex.status}</span>
      <time dateTime={ex.updatedAt}>{timeAgo(ex.updatedAt || ex.createdAt)}</time>
    </div>
    {ex.expiresAt && ongoing(ex) && <p>Open until {new Date(ex.expiresAt).toLocaleString()}</p>}
    {ex.options && (pending || negotiating) ? TIERS.map(t=><div key={t} className="space-y-1">
      <Effort tier={t} />
      <p className="whitespace-pre-wrap">{ex.options[t]}</p>
      {pending && recipient && <button className={secondary} disabled={busy} onClick={()=>act('accept',{tier:t})}>
        Accept {TIER_LABEL[t]}
      </button>}
    </div>) : <div className="space-y-1">
      {ex.tier && <Effort tier={ex.tier} />}
      <p className="app-text-primary whitespace-pre-wrap">{ex.content}</p>
      {pending && recipient && <button className={primary} disabled={busy} onClick={()=>act('accept')}>Accept</button>}
    </div>}
    {ex.counter && <div>
      <Effort tier={ex.counter.tier} /> {ex.counter.content}
      {!recipient && ex.status==='countered' && <button disabled={busy} className={secondary} onClick={()=>act('acceptCounter')}>Accept counter-offer</button>}
    </div>}
    {[...(ex.negotiation||[]),...(ex.progress||[])].sort((a,b)=>a.at.localeCompare(b.at)).map((item,i)=>
      <p className="whitespace-pre-wrap" key={i}><strong>{who(item.by)}</strong> · {item.text}</p>)}
    {ex.reply && <p className="whitespace-pre-wrap app-text-primary">{ex.reply}</p>}
    {ongoing(ex) && (!pending || recipient) && <Response key={JSON.stringify([me,partner.id,ex.generation,ex.id,ex.revision,experienceSession?.assistanceKey])} ex={ex} busy={busy} act={act} />}
    {negotiating && <div className="space-y-2">
      {ex.assent?.[me] ? <p>Waiting for {partner.name} to agree to the new terms.</p> :
        <div className="flex flex-wrap gap-2 items-center">
          {ex.agreedTier ? <Effort tier={ex.agreedTier} /> :
            <select className={field} aria-label="Effort for the new terms" value={tier} onChange={e=>setTier(e.target.value)}>
              <option value="">Effort for the new terms</option>
              {TIERS.map(t=><option key={t} value={t}>{TIER_LABEL[t]} · {TIER_COST[t]} diamonds</option>)}
            </select>}
          <button disabled={busy || !proposed} className={secondary} onClick={()=>act('agree',{tier:proposed})}>Agree to these terms</button>
        </div>}
    </div>}
    {ex.playKey && ['accepted','completed'].includes(ex.status) && <Suspense fallback={<p role="status">Opening…</p>}>
      <Experience initial={ex.playKey} embedded readOnly={ex.status==='completed'}
        settle={recipient && ex.status==='accepted' && <button className={primary} disabled={busy}
          onClick={()=>act('complete')}>Mark complete · +{ex.cost} <TokenIcon size={15}/></button>}/>
      {ex.status==='accepted' && <button className={secondary} disabled={busy} onClick={()=>act('pause')}>Pause exchange</button>}
    </Suspense>}
    {ex.status==='accepted' && !ex.playKey && <div className="space-y-2">
      <textarea className={field} rows={2} maxLength={1600} placeholder="Share progress or a reply (optional)"
        value={progress} onChange={e=>setProgress(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {progress.trim() && <button className={secondary} disabled={busy}
          onClick={async()=>{if (await act('contribute',{text:progress.trim()})) setProgress('')}}>Share progress</button>}
        {recipient && <button className={primary} disabled={busy} onClick={()=>act('complete',{text:progress.trim()})}>
          Mark complete · +{ex.cost} <TokenIcon size={15} />
        </button>}
        <button className={secondary} disabled={busy} onClick={()=>act('pause')}>Pause</button>
      </div>
    </div>}
    {ex.status==='paused' && ex.pausedBy===me &&
      <button className={secondary} disabled={busy} onClick={()=>act('resume')}>Resume</button>}
    {pending && recipient ?
      <button className={secondary} disabled={busy || (tokenBalances[me]||0)<charge}
        onClick={()=>act('decline',{expectedCharge:charge})}>Decline · {charge?'1 diamond':'Free this week'}</button>
      : ongoing(ex) && <button className={secondary} disabled={busy} onClick={()=>act('close')}>
        {pending?'Cancel invitation':'Close exchange'} · Refund {ex.price??ex.cost} <TokenIcon size={15} />
      </button>}
    {error && <p role="status">{error}</p>}
  </article>
}

function Response({ex,act,busy}) {
  const [text,setText] = useState('')
  const [history,setHistory] = useState([])
  const [original,setOriginal] = useState(null)
  const [failed,setFailed] = useState(false)
  const privateMode=original!==null
  function leave(draft) {
    setText(draft)
    setHistory([])
    setOriginal(null)
    setFailed(false)
  }
  const [waiting,setWaiting] = useState(false)
  const request = async () => {
    if (!privateMode) setOriginal(text)
    setWaiting(true)
    const question=text.trim() || null
    const result = await callActivity('negotiation',useBridgeStore.getState(),{
      exchangeId:ex.id,expected:ex.revision,...(question && {instruction:question}),
      ...(history.length && {history}),
    }).catch(()=>null)
    setFailed(!result)
    if (result) {
      setHistory([...history,{question,...result}].slice(-6))
      if (history.length) setText('')
    }
    setWaiting(false)
  }
  const help=history.at(-1)
  return <div className="space-y-1.5">
    <div className="relative">
      <textarea className={field+' pr-12'} rows={2} maxLength={1600} value={text}
        aria-label="Your response" readOnly={waiting} onFocus={e=>{if (privateMode) e.target.select()}}
        placeholder={privateMode?'Ask a private follow-up or refine your draft…':'How would you like to respond?'} onChange={e=>setText(e.target.value)} />
      {ex.generation && <button type="button" className="absolute right-1 top-1 w-9 h-9 app-accent text-xl press-scale"
        aria-label="Get private AI help with this invitation and my text" disabled={waiting || busy || (!!history.length && !text.trim())} onClick={request}>
        {waiting?'…':'✧'}
      </button>}
    </div>
    {ex.generation && <p className="text-[11px] app-text-meta">{privateMode
      ? 'Private · Ask a follow-up here with ✧. Dismiss to return to your original draft.'
      : '✧ uses this invitation and your text for private AI help.'}</p>}
    {privateMode ? <div className="space-y-2">
      <div role="log" className="max-h-48 overflow-y-auto space-y-2">
        {history.map((turn,i)=><div key={i} ref={node=>{if (node && i===history.length-1) node.parentElement.scrollTop=node.offsetTop-node.parentElement.offsetTop}}>
          {turn.question && <p className="app-text-meta">{turn.question}</p>}
          <p>{turn.guidance}</p>
          {turn.wording && <p className="app-text-primary">{turn.wording}</p>}
        </div>)}
      </div>
      {failed && <p role="status">Help is unavailable right now.</p>}
      {help?.wording && <button className={secondary} disabled={waiting} onClick={()=>leave(help.wording)}>Use as draft</button>}
      <button className={secondary} onClick={()=>leave(original)} disabled={waiting}>Dismiss</button>
    </div> : <button className={primary} disabled={!text.trim() || busy}
      onClick={async()=>{if (await act('negotiate',{text:text.trim()})) setText('')}}>
      Send response · Free
    </button>}
    <p className="text-[11px] app-text-meta">A response leaves participation open. Either of you can stop.</p>
  </div>
}

function describe(offer) {
  if (offer.format==='question') return offer.steps
  return [offer.goal,offer.steps,offer.roles.join(' · '),
    [offer.duration,offer.mode,offer.materials].join(' · '),offer.choice,
    offer.stretch?.aim,offer.stretch?.alternative,offer.completion].filter(Boolean).join('\n')
}

function Preview({offer,choose,dismiss}) {
  const ref = useExperience(offer.ticket)
  return <div ref={ref} className="space-y-1">
    <p className="text-[12px] app-text-meta">Staie idea · Private preview</p>
    <p className="whitespace-pre-wrap">{describe(offer)}</p>
    <div className="flex flex-wrap gap-1">
      <button className={secondary} onClick={choose}>Use this idea</button>
      <button className={button} onClick={()=>dismiss('deferred')}>Later</button>
      <button className={button} onClick={()=>dismiss('declined')}>Not for me</button>
    </div>
  </div>
}

function Invite({balance,partner}) {
  const owner=useBridgeStore(s=>s.experienceSession)
  const [available,setAvailable]=useState([])
  const [cursor,setCursor]=useState(null)
  const [playKeys,setPlayKeys]=useState({})
  const [loadError,setLoadError]=useState(false)
  const load=async after=>{
    try {
      const page=await playCall(owner,'list',after?{cursor:after}:{})
      setAvailable(old=>[...(after?old:[]),...page.items.filter(item=>item.status==='ready')])
      setCursor(page.cursor)
      setLoadError(false)
    } catch {setLoadError(true)}
  }
  useEffect(()=>{ if (owner?.engine) load(null) },[owner])
  function choose(t,key) {
    const next={...playKeys}
    if (key) next[t]=key
    else delete next[t]
    setPlayKeys(next)
  }
  const [options,setOptions] = useState({light:'',medium:'',deep:''})
  const [chosen,setChosen] = useState({})
  const [request,setRequest] = useState('')
  const [format,setFormat] = useState('')
  const [ideas,setIdeas] = useState([])
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const [deadline,setDeadline] = useState('')
  const [attachCapsule,setAttachCapsule] = useState(false)
  const [capsuleKind,setCapsuleKind] = useState('message')
  const [capsuleText,setCapsuleText] = useState('')
  const ready = TIERS.every(t=>playKeys[t] || options[t].trim() && options[t].length<=1600) &&
    balance>=ASK_COST && (!attachCapsule || capsuleText.trim())

  async function suggest() {
    setBusy(true)
    const result = await callActivity('exchangeGenerator',useBridgeStore.getState(),
      {...(request.trim() && {topic:request.trim()}),...(format && {format})}).catch(()=>null)
    setIdeas(result?.offers||[])
    setMessage(result?.offers?.length?'':'No ideas available right now. You can still write your own.')
    setBusy(false)
  }
  async function send() {
    setBusy(true)
    const ok = await useBridgeStore.getState().performExchange('invite',{
      options:Object.fromEntries(TIERS.map(t=>[t,available.find(i=>i.key===playKeys[t])?.title||options[t]])),
      ...(Object.keys(playKeys).length && {playKeys}),...(deadline && {expiresAt:new Date(deadline).toISOString()}),
      ...(attachCapsule && {capsule:{kind:capsuleKind,text:capsuleText.trim()}}),
    })
    setBusy(false)
    if (!ok) return setMessage('Couldn’t send this invitation. Your choices are still here.')
    for (const tier of TIERS) {
      const idea=chosen[tier]
      if (!playKeys[tier] && idea && options[tier]===describe(idea)) acknowledge(idea.ticket,'accepted')
    }
    setPlayKeys({})
    setChosen({})
    setOptions({light:'',medium:'',deep:''})
    setIdeas([])
    setMessage('')
    setAttachCapsule(false)
    setCapsuleText('')
    setDeadline('')
  }
  return <div className="space-y-3 text-[13px] app-text-secondary">
    <p>Offer {partner.name} three ways to take part. Choose the effort, from a quick question to a shared project.</p>
    <select className={field} aria-label="Experience format" value={format} onChange={e=>setFormat(e.target.value)}>
      <option value="">Mix of experiences</option>
      <option value="question">Questions</option>
      <option value="collaboration">Creative collaboration</option>
      <option value="challenge">Challenge or dare</option>
      <option value="discovery">Discovery</option>
    </select>
    <input className={field} value={request} maxLength={280} onChange={e=>setRequest(e.target.value)}
      placeholder="Topic to explore or revisit (optional)" aria-label="Topic to explore or revisit" />
    <button className={secondary} disabled={busy} onClick={suggest}>{ideas.length?'Other ideas':'Suggest ideas'}</button>
    {cursor && <button className={secondary} onClick={()=>load(cursor)}>More playable experiences</button>}
    {loadError && <button className={secondary} onClick={()=>load(cursor)}>Retry loading games</button>}
    {TIERS.map(t=>{
      const offer=ideas.find(o=>o.slot===t)
      return <div className="space-y-2" key={t}>
        <Effort tier={t} />
        {available.length>0 && <select className={field} aria-label={TIER_LABEL[t]+' playable experience'}
          value={playKeys[t]||''} onChange={e=>choose(t,e.target.value)}>
          <option value="">Write an invitation</option>
          {available.map(item=><option key={item.key} value={item.key}>{item.title} · {item.minutes} min</option>)}
        </select>}
        {playKeys[t]?<p>{available.find(i=>i.key===playKeys[t])?.premise}</p>:<>
        {offer && <Preview offer={offer} choose={()=>{
          setOptions({...options,[t]:describe(offer)})
          setChosen({...chosen,[t]:offer})
          acknowledge(offer.ticket,'opened')
          setIdeas(ideas.filter(o=>o!==offer))
        }} dismiss={stage=>{
          acknowledge(offer.ticket,stage)
          setIdeas(ideas.filter(o=>o!==offer))
        }} />}
        <textarea className={field} rows={3} value={options[t]} maxLength={1600}
          aria-label={TIER_LABEL[t]+' invitation'} placeholder="What could you do together?"
          onChange={e=>setOptions({...options,[t]:e.target.value})} /></>}
      </div>
    })}
    <label className="block text-[12px] app-text-meta">Open until (optional)
      <input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)} className={field} />
    </label>
      {/* Optional capsule reward */}
      {!attachCapsule ? (
        <button
          onClick={() => setAttachCapsule(true)}
          className="mt-2 self-start text-[11px] app-text-meta hover:app-text-secondary transition-colors press-scale"
        >
          + Attach a time capsule as a reward
        </button>
      ) : (
        <div className="mt-2 rounded-[var(--radius)] app-surface-secondary p-3 flex flex-col gap-2 float-up">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider app-text-meta">🔒 Capsule reward</span>
            <button
              onClick={() => { setAttachCapsule(false); setCapsuleText('') }}
              className="text-[11px] app-text-meta hover:app-text-secondary press-scale"
            >
              Remove
            </button>
          </div>
          <div className="flex gap-1.5">
            {Object.entries(KIND_META).map(([k, meta]) => (
              <button
                key={k}
                onClick={() => setCapsuleKind(k)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-all press-scale ${
                  capsuleKind === k ? 'app-accent-bg' : 'app-surface-tertiary app-text-secondary'
                }`}
              >
                {meta.emoji} {meta.label}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            maxLength={4000} value={capsuleText}
            onChange={(e) => setCapsuleText(e.target.value)}
            placeholder={KIND_META[capsuleKind].placeholder}
            className="w-full text-[13px] app-text-primary app-surface-tertiary rounded-[var(--radius-sm)] px-3 py-2.5 outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none placeholder:app-text-meta"
          />
          <p className="text-[11px] app-text-meta">Sealed now. Opens for {partner?.name} the moment they complete this ask.</p>
        </div>
      )}


    <button disabled={busy || !ready} className={primary} onClick={send}>Send invitation · {ASK_COST} <TokenIcon size={16} /></button>
    {message && <p role="status">{message}</p>}
  </div>
}
