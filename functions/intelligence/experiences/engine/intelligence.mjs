// MARK: - Scoped authoring and event-bound creative help using the existing runtime.
import { check, fingerprint, id } from '../../contracts.mjs'
import { inference } from '../../runtime/provider.mjs'
import { parseResult } from '../../runtime/results.mjs'
import { knowledgeView } from '../../knowledge/view.mjs'
import { reserve, descriptor } from '../../knowledge/ledger.mjs'
import { creativeRound, composedCard } from './composition.mjs'
import { compile } from './compile.mjs'
import { row, list, label } from './types.mjs'
import { adapt, cardAt, ruleAt, start } from './play.mjs'
import { aiEpoch, scope, session, publish } from './store.mjs'
import { guardWindow, announce } from './offers.mjs'
import { canGenerate } from './generation.mjs'
import { instantiate } from './library.mjs'
import { discover, grow } from './catalog.mjs'

// Keep puzzle keys, asset briefs, unplayed branches and unused rounds in the
// authoritative version. Replays can draw on the prompts actually encountered.
function replayContext({bundle,state}) {
  const {assets,...definition}=bundle.definition
  const played=state.events.slice(-12).map(({stage,round})=>({
    stage,round,prompt:cardAt({stage,round},bundle).prompt
  }))
  return {definition,mechanic:bundle.mechanic,theme:bundle.content.theme,played}
}

// An index alone means little to the host. Resolve the meaning of the
// revealed move against its own card, without attaching the whole card.
function contribution(bundle,state,r) {
  const {author,player,control,value,stage,round}=r
  const card=composedCard(state,bundle,r)
  const fields=r.parts && Object.entries(r.parts).map(([key,v])=>{
    const f=card.parts[Number(key.slice(1))]
    const meaning=f.choices?[v].flat().map(i=>f.choices[i]):f.scene?
      f.scene.nodes[f.control==='move'?v.node:v].label:null
    return {control:f.control,prompt:f.prompt,value:v,...(meaning && {meaning})}
  })
  let meaning
  if (control==='move' || control==='select') meaning=card.scene.nodes[control==='move'?value.node:value].label
  else if (control==='match') meaning=value.map((j,i)=>[card.choices[i],card.pairs[j]])
  else if (card.choices && author==='human') meaning=[value].flat().map(i=>card.choices[i])
  return {author,role:author==='human'?player:'Staie',stage,round,control,value,prompt:card.prompt,
    ...(r.idea && {idea:r.idea}),...(fields?.length && {parts:fields}),...(r.assisted && {assisted:true}),...(meaning!==undefined && {meaning})}
}

async function context(db,tx,policy,uid,input,at,automatic) {
  const access=await scope(db,tx,uid,input,policy)
  const {s,prior}=access
  if (prior) return {prior}
  const sequence=automatic?await guardWindow(db,tx,policy,automatic,at):null
  const epoch=aiEpoch(s)
  check(policy.enabled && epoch,'permission-denied')
  const {payload:p,action}=input
  let body,previousSteps,lineage={}
  if (action==='design') {
    row(p,'request','base evolve creation')
    check(label(p.request,800) && (!p.base || id(p.base)) && (!p.evolve || p.base && p.evolve===true))
    const {knowledge}=policy.knowledge ? await knowledgeView(db,tx,s,uid,at,{focus:p.request}):{}
    const catalog=await discover(db,tx,p.request)
    const base=p.base && await session(tx,access,p.base)
    if (base) check(base.epoch===epoch,'permission-denied')
    const previous=base?replayContext(base):null
    if (base) previousSteps=fingerprint(base.bundle.content.steps)
    let creation=null
    check(!p.creation || !p.base)
    if (p.creation || base?.from) {
      const artifact=(await tx.get(access.ref('creations',p.creation || base.from))).data()
      check(artifact && !artifact.deleted && artifact.epoch===epoch,'stale')
      const {state}=await session(tx,access,artifact.id)
      lineage={...artifact.lineage,[artifact.id]:artifact.version}
      check(Object.keys(lineage).length<=6,'context-limit')
      // No media payload, URL or media key reaches inference. The client
      // resolves the same authorized original from its version reference.
      const layers=state.rows.filter(r=>r.public && !r.removed).slice(-12)
        .map(r=>({by:r.author==='ai'?'Staie':r.player,control:r.control,
          ...(['text','line','colour'].includes(r.control) && {value:r.value})}))
      creation={id:artifact.id,version:artifact.version,scene:artifact.scene,layers}
    }
    body={request:p.request,...(automatic && {opening:sequence.opening}),knowledge:knowledge||null,catalog,previous,creation,
      intent:p.evolve?'evolve':previous?'fresh replay':automatic?'shared offer':'create'}
  } else {
    row(p,'key expected')
    const {bundle,state,epoch:sourceEpoch,exchangePaused}=await session(tx,access,p.key)
    check(!exchangePaused && sourceEpoch===epoch,'permission-denied')
    const rule=ruleAt(state,bundle)
    check(state.status==='playing' && state.revision===p.expected && state.available<=at &&
      (!state.deadline || state.deadline>at) && !state.rows.some(r=>r.author==='human' && r.stage===state.stage && r.round===state.round),'stale')
    if (action==='host') check(state.hostAt>0 && state.hostAt===state.events.length,'stale')
    else check(action==='join' && ['fixed','editable'].includes(rule.participant)
      && !(rule.participant==='fixed' && state.rows.some(r=>r.stage===state.stage && r.round===state.round)),'permission-denied')
    check(creativeRound(bundle,state,action==='host'),'permission-denied')
    const card=composedCard(state,bundle)
    const host=state.hosts.find(h=>h.stage===state.stage && h.round===state.round)
    body={...(host && {host:host.text}),title:bundle.definition.title,objective:bundle.definition.objective,prompt:card.prompt,control:rule.control,
      parts:card.parts||[],...(card.scene && {scene:card.scene}),roles:bundle.definition.roles,stage:state.stage,round:state.round,
      ...(rule.min!==undefined && {min:rule.min,max:rule.max}),...(card.choices && {choices:card.choices}),...(card.pairs && {pairs:card.pairs}),
      contributions:state.rows.filter(r=>r.public && !r.media && !r.removed && (r.author==='ai'||r.epoch===epoch))
        .slice(-12).map(r=>contribution(bundle,state,r))}
    if (action==='host') check(body.contributions.length,'permission-denied')
  }
  return {body,epoch,access,lineage,previousSteps,seal:fingerprint([body,epoch,sequence,previousSteps??null])}
}

// The public callable cannot set automatic, bypass semantic selection, supply
// arbitrary previous prompts, or choose a model, audience, result or recipient.
export async function designOrAssist(db,policy,uid,input,automatic=false) {
  const now=policy.now || Date.now
  const designing=input.action==='design'
  const load=tx=>context(db,tx,policy,uid,input,now(),automatic)
  const initial=await db.runTransaction(load)
  if (initial.prior) return initial.prior
  if (designing) await grow(db,policy,now())
  const snapshot=designing?await db.runTransaction(load):initial
  if (snapshot.prior) return snapshot.prior
  async function current(tx) {
    const fresh=await load(tx)
    check(fresh.seal===snapshot.seal,'stale')
    return fresh.access
  }
  const name=designing?automatic?'offerPlay':'createPlay':input.action==='host'?'hostPlay':'joinPlay'
  const generate=inference({policy,name,now,validate:()=>db.runTransaction(current)})
  const result=parseResult(await generate(JSON.stringify({
    contents:[{role:'user',parts:[{text:JSON.stringify(snapshot.body)}]}],
    generationConfig:{responseMimeType:'application/json',maxOutputTokens:designing?7500:2800}
  })))
  if (!designing) {
    row(result,'text',input.action==='host'?'challenge':'idea')
    if (result.text===null) row(result,'text')
    check(result.text===null || label(result.text,600),'invalid-result')
    return db.runTransaction(async tx=>{
      const a=await current(tx)
      const {bundle,state,ref}=await session(tx,a,input.payload.key)
      const updated=result.text===null?{...state,revision:state.revision+1,...(input.action==='host' && {hostAt:null})}:
        adapt(state,bundle,{kind:input.action==='host'?'host':'participant',...result},now())
      tx.update(ref,{state:updated})
      a.signal()
      return a.commit({key:state.key,quiet:result.text===null})
    })
  }
  row(result,'offers')
  check(list(result.offers,3),'invalid-result')
  const {previous,creation}=snapshot.body
  const ids=new Set()
  const offers=result.offers.filter(candidate=>{
    row(candidate,'bundle premise')
    const {bundle,premise}=candidate
    instantiate(bundle,snapshot.body.catalog)
    compile(bundle)
    descriptor(premise)
    check(!ids.has(premise.id),'invalid-result')
    ids.add(premise.id)
    const {needs}=bundle.definition
    if (automatic && bundle.definition.assets?.some(a=>a.required && !canGenerate(policy,a))) return false
    if (needs.includes('together') && premise.requires!=='together') return false
    if (automatic && (needs.some(n=>['materials','outside','together'].includes(n)) || bundle.definition.mode==='live')) return false
    if (previous && !input.payload.evolve && fingerprint(previous.mechanic)!==fingerprint(bundle.mechanic)) return false
    if (previous && snapshot.previousSteps===fingerprint(bundle.content.steps)) return false
    if (creation?.scene && !bundle.content.steps.some(step=>step.cards.some(c=>c.scene && fingerprint(c.scene)===fingerprint(creation.scene)))) return false
    return true
  })
  if (!offers.length) return {quiet:true}
  const key=snapshot.access.key
  const at=now()
  const winner=await reserve(db,uid,{contactUid:input.contactUid,generation:input.generation,
    feature:'game',visibility:'shared',sharedRound:true,requested:!automatic,explicit:!automatic,
    learning:!!policy.knowledge,decision:key,guard:async tx=>{
      const a=await current(tx)
      return {binding:{sharedRound:true,task:name},claim:(reservationId,expiresAt,idea)=>{
        const {bundle}=offers.find(o=>o.premise.id===idea)
        const state=start(bundle,key,at)
        if (automatic) announce(db,tx,a,automatic,expiresAt,at)
        publish(tx,a,bundle,state,at,{origin:automatic?'offer':'direct',reservationId,expiresAt,
          epoch:snapshot.epoch,lineage:snapshot.lineage,from:creation?.id||null,fromVersion:creation?.version||null})
      }}
    }},offers.map(o=>o.premise),at)
  return winner?{key}:{quiet:true}
}
