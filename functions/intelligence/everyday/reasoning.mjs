// MARK: - Evidence-linked observation and specialist proposals
import { check, id, only, text, Fault } from '../contracts.mjs'
import { descriptor } from '../knowledge/ledger.mjs'
import { authorizedSources, readStages } from '../../assistance/pipeline.mjs'
import { opportunity, wordingText } from '../../assistance/contract.mjs'

const valid = ok=>check(ok,'invalid-result')
const plain=(v,n)=>text(v,n) && !/[<>\u0000-\u0008]/u.test(v)
const list=(v,n,test)=>Array.isArray(v) && v.length<=n && v.every(test)
function evidence(ctx) {
  const turns=[...ctx.earlier,...ctx.messages,ctx.replyContext?.target,ctx.focus]
  const sources=new Map(turns.filter(t=>t?.text && !t.contentUnavailable).map(t=>[t.id,t]))
  for (const key of ['request','originalRequest','draft','situationCorrection'])
    if (ctx[key]) sources.set(key,{text:ctx[key],from:'me'})
  return sources
}
function cited(ref,sources,from) {
  const source=sources.get(ref?.source)
  return only(ref,['source','quote']) && text(ref.quote,240) && source?.text.includes(ref.quote)
    && (!from || source.from===from)
}
function contribution(c,sources) {
  valid(only(c,['contribution','delivery','recipient','senderFact','invitation']) && plain(c.contribution,300))
  valid(['text','space','physical','nonverbal'].includes(c.delivery) && ['free','directed'].includes(c.recipient))
  valid(['none','needs_input'].includes(c.senderFact) || cited(c.senderFact,sources,'me'))
  if (c.recipient==='directed' || c.invitation) valid(cited(c.invitation,sources,'partner'))
}

function observe(raw,ctx,sources) {
  valid(only(raw,['moment','points']) && ['open','closing','space','settled','wait'].includes(raw.moment))
  const points=new Map()
  valid(list(raw.points,12,p=>{
    if (!only(p,['id','source','quote','move','state','by']) || !id(p.id) || points.has(p.id)
      || !plain(p.move,80) || !['open','addressed','uncertain','closed'].includes(p.state)
      || !cited({source:p.source,quote:p.quote},sources)) return false
    if (p.by || p.state==='addressed') {
      const order=ctx.exchange.order
      const source=sources.get(p.source), later=sources.get(p.by)
      if (!source?.id || !later?.id || !(order.includes(source.id) && order.includes(later.id)
        ? order.indexOf(later.id)>order.indexOf(source.id)
        : Date.parse(later.at)>Date.parse(source.at))) return false
    }
    points.set(p.id,p)
    return true
  }))
  return points
}

function proposal(c,index,points,ctx,sources) {
  valid(only(c,['role','points','recognise','personalise','connection','guide','premise','clarification']))
  valid(['A03','A05','A06'].includes(c.role) && list(c.points,5,key=>points.has(key)))
  const {guide:g,personalise:p,recognise:r,premise:m,clarification:q,connection}=c
  valid(only(r,['purpose','references']) && plain(r.purpose,120) && list(r.references,5,k=>sources.get(k)?.id===k))
  valid(c.points.every(k=>!sources.get(points.get(k).source)?.id || r.references.includes(points.get(k).source)))
  valid(only(p,['sources','adaptation']) && plain(p.adaptation,220)
    && list(p.sources,10,k=>authorizedSources(ctx).includes(k)))
  valid(only(g,['skill','semanticId','approach','reflection','canWord','actions']) && plain(g.approach,600)
    && typeof g.canWord==='boolean' && (g.actions===undefined || list(g.actions,4,a=>plain(a,40))))
  if (g.reflection) valid(plain(g.reflection,280) && /[?？;;]$/u.test(g.reflection.trim())
    && !g.approach.includes(g.reflection.trim()) && !/[?？;]/u.test(g.approach))
  if (c.role==='A03') {
    valid(only(q,['point','readings']) && c.points.includes(q.point) && list(q.readings,2,v=>plain(v,220)))
  } else valid(q===undefined)
  contribution(connection,sources)
  valid(only(m,['action','concepts','topic','format','source','evidence','benefit','fit','timing','uncertainty','useful']))
  valid(['now','later'].includes(m.timing) && ['direct','compatible'].includes(m.fit)
    && ['low','medium','high'].includes(m.uncertainty))
  const idea=readStages({available:true,...c},ctx)
  valid(idea?.available && idea.approach!==ctx.focus?.text)
  if (connection.delivery!=='text' || idea.skill==='give_space') idea.canWord=false
  const candidate={...m,id:'option'+index,requires:connection.delivery==='physical'?'together':'remote'}
  const key=descriptor(candidate)
  const known=['K01','K02','K03','K04','K08'].flatMap(k=>ctx.knowledge?.[k] || [])
  valid(m.evidence.every(k=>known.some(row=>row.id===k)))
  valid(!['S02','S03'].includes(m.source) || m.evidence.length>0)
  if (m.source==='S01') valid(c.points.length)
  if (ctx.operation==='different' && (idea.approach===ctx.selected.approach ||
    idea.semanticId===ctx.selected.semanticId || key===ctx.selected.premiseKey)) return null
  // A move aimed at an already resolved point needs fresh evidence.
  if (c.points.length && c.points.every(k=>['closed','addressed'].includes(points.get(k).state))) return null
  const {evidence:internal,...card}=idea
  return {role:c.role,card:{...card,premiseKey:key,...(q?.readings.length && {readings:q.readings})},
    candidate,medium:connection.delivery}
}

export function evaluate(raw,ctx,automatic) {
  valid(only(raw,['observation','candidates']) && Array.isArray(raw.candidates) && raw.candidates.length<=3)
  const sources=evidence(ctx)
  const points=observe(raw.observation,ctx,sources)
  const moment=raw.observation.moment
  let invalid=0
  const proposals=[]
  raw.candidates.forEach((c,i)=>{
    try {
      const validProposal=proposal(c,i,points,ctx,sources)
      if (validProposal) proposals.push(validProposal)
    } catch (error) {
      if (!(error instanceof Fault)) throw error
      invalid++
    }
  })
  valid(!invalid || invalid<raw.candidates.length)
  const waiting=automatic && moment==='wait'
  const allowed=proposals.filter(p=>!automatic || moment==='open')
    .filter(p=>moment!=='space' || p.medium==='space')
    .filter(p=>p.candidate.timing==='now')
  const later=proposals.some(p=>p.candidate.timing==='later')
  return {moment,points,invalid,proposals:allowed,
    deferred:waiting || (!allowed.length && later && moment==='open')}
}

// MARK: - Explicit expression. No unrelated coaching required for a direct edit.
export function express(raw,ctx) {
  if (raw?.available===false) {
    valid(only(raw,['available','question']) && (raw.question===undefined || plain(raw.question,240)))
    return raw
  }
  valid(only(raw,['available','express','connection']) && raw.available===true)
  const e=raw.express
  valid(only(e,['wording','intent','angle']) && wordingText(e.wording) && plain(e.intent,220) && plain(e.angle,120))
  contribution(raw.connection,evidence(ctx))
  valid(raw.connection.delivery==='text' && raw.connection.senderFact!=='needs_input')
  if (ctx.operation==='rewrite') valid(ctx.previousWording!==e.wording &&
    !ctx.trail?.examples.some(x=>x.wording===e.wording || x.angle===e.angle))
  const selected=ctx.selected || {available:true,standalone:true,skill:'express',semanticId:'express',
    references:ctx.focus?[ctx.focus.id]:[],canWord:true}
  const history=ctx.operation==='rewrite'?ctx.trail?.examples || []:[]
  const card=opportunity({...selected,wording:e.wording,
    trail:{intent:e.intent,examples:[...history,{wording:e.wording,angle:e.angle}]}},undefined,true,ctx.language)
  valid(card)
  return card
}
