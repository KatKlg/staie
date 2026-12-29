// The same rules serve authenticated room transactions and the local demo.
// The caller supplies the verified participants, clock and original record.
export const TIERS = ['light','medium','deep']
export const TIER_COST = { light:1, medium:2, deep:3 }
export const DECLINE_COST = 1
export const ASK_COST = 1
export const WEEKLY_GRANT = 3

export function currentWeekKey(now = new Date()) {
  const start = new Date(now.getFullYear(),0,1)
  const week = Math.ceil((((now-start)/86400000)+start.getDay()+1)/7)
  return now.getFullYear()+'-W'+String(week).padStart(2,'0')
}

export function requireAction(condition) {
  if (!condition) throw new RangeError('Invalid experience change')
}
export function line(value,limit=1600) {
  requireAction(typeof value==='string' && value.trim() && value.length<=limit)
  return value.trim()
}
export const ongoing = ex => ['pending','countered','negotiating','accepted','paused'].includes(ex.status)
export const expired = (ex,now) => ex.expiresAt && Date.parse(ex.expiresAt)<=now &&
  ['pending','negotiating','countered'].includes(ex.status)

export function refreshAccount(original,members,now) {
  const week=currentWeekKey(new Date(now))
  const state={...original,tokenBalances:{...original.tokenBalances},exchanges:[...(original.exchanges || [])]}
  if (state.lastAllowanceWeek!==week) {
    for (const uid of members) state.tokenBalances[uid]=Math.max(state.tokenBalances[uid]||0,WEEKLY_GRANT)
    state.lastAllowanceWeek=week
  }
  if (state.declineAllowance?.week!==week) state.declineAllowance={week,used:[]}
  state.exchanges=state.exchanges.map(ex=>{
    if (!expired(ex,now) || !members.includes(ex.fromId)) return ex
    refund(state,ex)
    return {...ex,status:'expired',revision:(ex.revision||0)+1,updatedAt:new Date(now).toISOString()}
  })
  return state
}

function credit(state,uid,amount) {
  const total=(state.tokenBalances[uid]||0)+amount
  requireAction(Number.isSafeInteger(amount) && Number.isSafeInteger(total) && total>=0)
  state.tokenBalances[uid]=total
}
function refund(state,ex) {
  const amount=ex.price ?? ex.cost ?? 0
  requireAction(amount>=0 && amount<=TIER_COST.deep)
  credit(state,ex.fromId,amount)
}

function invitation(actor,other,input,at) {
  const {options,tier,content,expiresAt}=input
  const bundle=options!=null
  requireAction(bundle || TIERS.includes(tier))
  if (expiresAt) requireAction(Number.isFinite(Date.parse(expiresAt)) && Date.parse(expiresAt)>Date.parse(at))
  return {id:input.id,fromId:actor,toId:other,revision:1,terms:1,
    options:bundle?Object.fromEntries(TIERS.map(t=>[t,line(options[t])])):null,
    tier:bundle?null:tier,content:bundle?'':line(content),
    price:ASK_COST,cost:bundle?null:TIER_COST[tier],status:'pending',
    counter:null,reply:null,createdAt:at,updatedAt:at,
    ...(expiresAt && {expiresAt:new Date(expiresAt).toISOString()}),
    assent:{[actor]:1},negotiation:[]}
}

// An invitation offers all three terms. Choosing one accepts those exact
// terms. Writing in the negotiation field never implies agreement, even
// when a message sounds enthusiastic. Only explicit assent can restart it.
export function changeExchange(original,members,actor,input,now) {
  const state=refreshAccount(original,members,now)
  const {action,id,tier}=input
  const other=members.find(u=>u!==actor)
  requireAction(members.includes(actor) && other && typeof id==='string' && id.length>0)
  const at=new Date(now).toISOString()
  const index=state.exchanges.findIndex(ex=>ex.id===id)
  if (action==='invite') {
    requireAction(index<0)
    const created=invitation(actor,other,input,at)
    credit(state,actor,-ASK_COST)
    state.exchanges.push(created)
    return state
  }
  const old=state.exchanges[index]
  requireAction(old && ongoing(old) && (old.revision||0)===input.expected &&
    old.toId!==old.fromId && members.includes(old.toId) && members.includes(old.fromId))
  const recipient=actor===old.toId
  const ex={...old,revision:input.expected+1,updatedAt:at,lastActor:actor}
  state.exchanges[index]=ex
  const activate=(chosen,content)=>{
    requireAction(TIERS.includes(chosen))
    Object.assign(ex,{tier:chosen,content:line(content),cost:TIER_COST[chosen],status:'accepted',
      acceptedBy:actor,assent:{[actor]:ex.terms||1,[other]:ex.terms||1},expiresAt:null})
  }
  switch(action) {
    case 'accept':
      requireAction(recipient && old.status==='pending')
      if (old.options) activate(tier,old.options[tier])
      else activate(old.tier,old.content)
      break
    case 'decline': {
      requireAction(recipient && old.status==='pending')
      const used=state.declineAllowance.used
      const amount=used.includes(actor)?DECLINE_COST:0
      // An intervening decline on another device cannot silently charge a fee.
      requireAction(input.expectedCharge===amount)
      if (amount) credit(state,actor,-amount)
      else state.declineAllowance={...state.declineAllowance,used:[...used,actor]}
      ex.status='declined'
      refund(state,old)
      break
    }
    case 'negotiate': {
      requireAction(old.status!=='pending' || recipient)
      const terms=(old.terms||1)+1
      const note={by:actor,text:line(input.text),at,terms}
      // A legacy tier-priced ask keeps the actual debit even if people
      // choose a different effort for the new activity.
      Object.assign(ex,{status:'negotiating',terms,assent:{},agreedTier:null,
        price:old.price ?? old.cost ?? 0,counter:null,
        negotiation:[...(old.negotiation||[]),note]})
      break
    }
    case 'agree': {
      requireAction(old.status==='negotiating' && !old.assent?.[actor] && TIERS.includes(tier))
      requireAction(!old.agreedTier || old.agreedTier===tier)
      ex.agreedTier=tier
      ex.assent={...old.assent,[actor]:old.terms}
      if (ex.assent[other]===old.terms) activate(tier,old.negotiation.at(-1).text)
      break
    }
    case 'acceptCounter': {
      // Only already-issued legacy counters can settle the old price difference.
      requireAction(!recipient && old.status==='countered' && TIERS.includes(old.counter?.tier))
      const cost=TIER_COST[old.counter.tier]
      if (old.price==null) credit(state,actor,old.cost-cost)
      activate(old.counter.tier,old.counter.content)
      ex.counter=null
      break
    }
    case 'close':
      requireAction(old.status!=='pending' || !recipient)
      ex.status=recipient?'withdrawn':'cancelled'
      refund(state,old)
      break
    case 'pause':
      requireAction(old.status==='accepted')
      ex.status='paused'
      ex.pausedBy=actor
      break
    case 'resume':
      requireAction(old.status==='paused' && old.pausedBy===actor)
      ex.status='accepted'
      break
    case 'contribute':
      requireAction(old.status==='accepted')
      ex.progress=[...(old.progress||[]),{text:line(input.text),by:actor,at,terms:old.terms||1}]
      break
    case 'complete':
      requireAction(recipient && old.status==='accepted' && TIERS.includes(old.tier) && old.cost===TIER_COST[old.tier])
      ex.status='completed'
      ex.reply=input.text?line(input.text):''
      credit(state,actor,old.cost)
      break
    default: requireAction(false)
  }
  return state
}
