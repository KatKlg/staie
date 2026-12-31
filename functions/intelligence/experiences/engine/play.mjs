// MARK: - Pure state transition. Only the authenticated service supplies player, time and media.
import { check, id, fingerprint } from '../../contracts.mjs'
import { bytes, integer, list, row, validValue, label, pin } from './types.mjs'
import { composedCard, validateChallenge, validateIdea, validateParts, creativeRound } from './composition.mjs'
import { compile } from './compile.mjs'

const initial=v=>v.type==='inventory'?[]:v.type==='counter'?0:null
export const ruleAt=(state,bundle)=>bundle.mechanic.stages[state.stage]
export const cardAt=(state,bundle)=>bundle.content.steps[state.stage].cards[state.round]
const activeRows=s=>s.rows.filter(r=>r.stage===s.stage && r.round===s.round && r.author==='human')
export const clock=(s,r,now)=>{
  s.available=now+(r.delay||0)*1000
  s.deadline=r.deadline?s.available+r.deadline*1000:null
}

export function start(bundle,key,now) {
  check(id(key) && integer(now,1,Number.MAX_SAFE_INTEGER))
  const state={v:1,key,pins:compile(bundle),revision:1,stage:0,round:0,status:'playing',
    started:now,updated:now,score:[0,0],rows:[],events:[],hosts:[],variables:bundle.mechanic.variables.map(v=>
      v.owner==='player'?{first:initial(v),second:initial(v)}:{shared:initial(v)})}
  clock(state,ruleAt(state,bundle),now)
  return state
}

function slots(state,rule,player) {
  const rows=activeRows(state)
  const mine=rows.filter(r=>r.player===player).length
  if (rule.mode==='joint') return rule.count-rows.length
  if (rule.mode==='alternate' && rows.length%2!==player) return 0
  if (rule.mode==='either' && rows.length!==mine) return 0
  if (rule.mode==='first' && player!==0 || rule.mode==='second' && player!==1) return 0
  return rule.count-mine
}

const equal=(a,b)=>fingerprint(a)===fingerprint(b)
function resolveRound(s,bundle,now) {
  const rule=ruleAt(s,bundle),card=cardAt(s,bundle)
  const moves=activeRows(s)
  if (moves.length!==rule.count*(['both','alternate'].includes(rule.mode)?2:1)) return
  const side=i=>moves.filter(m=>m.player===i).map(m=>m.value)
  const match=equal(side(0),side(1))
  let correct=true
  for (const move of moves) {
    move.public=true
    if (card.solution!==undefined) {
      move.correct=equal(card.solution,move.value)
      correct &&=move.correct
    }
    const yes={always:true,match,different:!match,correct:move.correct,incorrect:!move.correct}
    for (const e of rule.effects) {
      if (!yes[e.when??'always'] || e.choice!==undefined && move.value!==e.choice) continue
      if (e.op==='score') { s.score[move.player]+=e.amount; continue }
      const target=s.variables[e.slot]
      const key='shared' in target?'shared':move.player===0?'first':'second'
      if (e.op==='move') target[key]=move.value
      if (e.op==='set') target[key]=e.amount
      if (e.op==='add') target[key]+=e.amount
      if (e.op==='collect' && !target[key].includes(e.amount)) target[key].push(e.amount)
      if (e.op==='drop') target[key]=target[key].filter(n=>n!==e.amount)
    }
  }
  s.events.push({stage:s.stage,round:s.round,at:now})
  if (++s.round>=rule.rounds) {
    const branch=rule.branch
    const shared=s.variables[branch?.slot]?.shared
    const skip=branch && (branch.if==='atLeast'?shared>=branch.amount:branch.if==='contains'?
      shared.includes(branch.amount):{match,different:!match,correct}[branch.if])
    s.stage=skip?branch.to:s.stage+1
    s.round=0
  }
  if (s.stage===bundle.mechanic.stages.length) {
    s.status='complete'
    s.finished=now
    s.winner=bundle.mechanic.result==='race' && s.score[0]!==s.score[1] ? Number(s.score[1]>s.score[0]):null
    s.deadline=null
    return
  }
  clock(s,ruleAt(s,bundle),now)
  if (['after','adaptive'].includes(rule.host)) s.hostAt=s.events.length
}

function contribute(s,bundle,player,values,now,assets,epoch,learning,assisted,parts) {
  const rule=ruleAt(s,bundle),card=cardAt(s,bundle)
  validateParts(composedCard(s,bundle).parts,parts)
  if (parts) check(values?.length===1)
  check(list(values,rule.mode==='alternate'?Math.min(1,slots(s,rule,player)):slots(s,rule,player),1),'permission-denied')
  for (const value of values) {
    check(validValue(rule,card,value))
    if (['photo','audio'].includes(rule.control)) {
      const file=assets.get(value)
      check(file?.type===rule.control && file.player===player && file.final && file.session===s.key
        && !s.rows.some(r=>r.media===file.digest),'permission-denied')
    }
    const media=assets.get(value)?.digest
    s.rows.push({v:1,id:pin('move',[s.key,s.rows.length]),author:'human',player,control:rule.control,
      value,at:now,stage:s.stage,round:s.round,revision:s.revision+1,public:rule.reveal==='live',
      ...(parts && {parts}),...(media && {media}),...(epoch && {epoch}),...(learning && {learning}),...(assisted && {assisted:true})})
  }
  delete s.hostAt
  resolveRound(s,bundle,now)
}

export function reduce(state,bundle,player,input,now,{assets=new Map(),epoch,learning,assisted}={}) {
  check([0,1].includes(player) && integer(now,state.updated,Number.MAX_SAFE_INTEGER))
  check(equal(state.pins,compile(bundle)),'stale')
  const s=structuredClone(state)
  const {action,expected}=input
  row(input,'action expected',action==='submit'?'values parts':'')
  check(expected===s.revision && ['playing','paused'].includes(s.status),'stale')
  if (action==='withdraw') {
    s.status='withdrawn'
    s.rows=s.rows.filter(r=>r.public)
  } else if (action==='resume') {
    check(s.status==='paused' && s.by===player,'permission-denied')
    const duration=now-s.updated
    if (s.deadline) s.deadline+=duration
    if (s.available>s.updated) s.available+=duration
    delete s.by
    s.status='playing'
  } else {
    check(s.status==='playing' && (!s.deadline || now<s.deadline),'stale')
    if (action==='pause') { s.by=player; s.status='paused' }
    else {
      check(action==='submit' && now>=s.available)
      contribute(s,bundle,player,input.values,now,assets,epoch,learning,assisted,input.parts)
    }
  }
  s.updated=now
  s.revision++
  bytes(s,512*1024)
  return s
}

// Timer expiry never manufactures participation.
export function due(state,now) {
  check(state.status==='playing' && state.deadline && state.deadline<=now,'stale')
  return {...state,status:'expired',updated:now,revision:state.revision+1,rows:state.rows.filter(r=>r.public)}
}

export function adapt(state,bundle,proposal,now) {
  const s=structuredClone(state)
  check(s.status==='playing' && !activeRows(s).length && (!s.deadline || now<s.deadline),'stale')
  const rule=ruleAt(s,bundle)
  row(proposal,'kind text',proposal.kind==='host'?'challenge':'idea')
  check(creativeRound(bundle,s,proposal.kind==='host') && label(proposal.text,600))
  const {challenge,idea}=proposal
  const address={stage:s.stage,round:s.round}
  if (proposal.kind==='host') {
    check(s.hostAt===s.events.length && s.hostAt>0,'stale')
    if (challenge!==undefined) validateChallenge(s,bundle,challenge)
    check(!s.rows.some(r=>r.stage===s.stage && r.round===s.round),'stale')
    s.hosts.push({...address,text:proposal.text,at:now,...(challenge && {challenge})})
    delete s.hostAt
  } else {
    check(proposal.kind==='participant' && ['editable','fixed'].includes(rule.participant),'permission-denied')
    const prior=s.rows.find(r=>r.author==='ai' && r.stage===s.stage && r.round===s.round)
    check(!prior || rule.participant==='editable','permission-denied')
    if (idea!==undefined) validateIdea(s,bundle,idea)
    delete s.hostAt
    const entry={...address,...(idea && {idea:{...idea,control:rule.control}}),id:pin('ai',[s.key,s.stage,s.round]),v:1,author:'ai',control:'text',
      value:proposal.text,public:true,at:now,revision:s.revision+1}
    if (prior) s.rows[s.rows.indexOf(prior)]=entry
    else s.rows.push(entry)
  }
  bytes(s,384*1024)
  s.revision++
  s.updated=now
  return s
}

// MARK: - Explicit public projection. Hidden answers, future prompts and solutions never travel.
export function project(s,bundle,player,now) {
  check([0,1].includes(player))
  const rule=ruleAt(s,bundle)
  const playing=s.status==='playing' && now>=s.available && (!s.deadline || now<s.deadline)
  const count=playing?slots(s,rule,player):0
  const rows=s.rows.filter(r=>r.public || r.player===player)
    .map(({epoch,media,learning,evidence,...row})=>row)
  const show=(card,revealed=false)=>{
    const {solution,...copy}=card
    if (card.scene) copy.scene={...card.scene,nodes:card.scene.nodes.map(n=>n.hidden && !revealed?null:n)}
    return copy
  }
  const recorded=s.events.map(e=>({...e,card:show(composedCard(s,bundle,e),true)}))
  const active=playing?composedCard(s,bundle):null
  const {assets,...definition}=bundle.definition
  return {v:1,key:s.key,revision:s.revision,definition,pins:s.pins,status:s.status,
    stage:s.stage,round:s.round,available:s.available,deadline:s.deadline,finished:s.finished??null,
    winner:s.winner??null,by:s.by??null,score:s.score,variables:s.variables.map((v,i)=>
      bundle.mechanic.variables[i].private ? {yours:v[player===0?'first':'second']}:v),player,rows,recorded,hosts:s.hosts,
    stages:bundle.mechanic.stages.length,objective:bundle.mechanic.result,
    ...(active && {card:show(active),canHost:!!s.hostAt && creativeRound(bundle,s,true),control:rule.control,mode:rule.mode,
      sealed:rule.reveal==='together',rounds:rule.rounds,required:rule.count,
      participant:creativeRound(bundle,s)?rule.participant||'none':'none',remaining:count,min:rule.min??null,max:rule.max??null})}
}
