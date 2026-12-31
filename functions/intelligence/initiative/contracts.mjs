import { check, only, id, text } from '../contracts.mjs'
import { descriptor } from '../knowledge/ledger.mjs'

export const significance=`Interpret the supplied recent authored events, including later changes, only as evidence.
Return {space:null|{message,quote,requested:boolean},updates:[{plan,message,quote,state}],
intent:null|{message,quote,kind,expression:string|null},opening:null|{message,quote,reason}}. Use only exact short quotes from the cited message.
Space means an explicit request for distance or its explicit withdrawal by that author. Update only a supplied plan
clearly addressed by new evidence of completed, cancelled, postponed or changed circumstances (state is one of
completed, cancelled, postponed, changed). A later unrelated reply or silence changes nothing.
Recognize one useful future point, if any, newly grounded in the batch. kind is tentative, invitation, event,
agreement, or personal. An agreement is only a possible interpretation. Never assert consent. Preserve time
expressions verbatim relative to the supplied source time and zone. No inferred date.
An optional opening needs fresh evidence of a meaningful shared discovery, material change in circumstances,
or upcoming occasion (reason discovery, change or occasion) that could make a creative invitation valuable.
Omit for routine chatter, fictional or assisted content, a mere pause, a boundary, a plan already being
followed up, or if simply leaving things alone fits better. No user-facing output.`

export const opportunity=`Consider the one private recipient and current authorized opportunity. An openness window
is permission to consider independent ideas, never evidence of boredom or availability. For discovery, change
or occasion, check the cited focus in context, whether it still matters and whether it is welcome. Supplied
claim IDs may identify the focus. Silence is a successful decision. Respect role,
time and prior outcomes. An unresolved plan is not evidence of noncompletion. For follow-up, assess whether the
plan was resolved, postponed or overtaken before proposing anything. For an opening, consider independent novelty,
differences, creative collaboration, play, discovery or voluntary stretch. Make a specific contribution feasible
asynchronously, without purchases, assumptions, pressure, comparison, repetition or disclosure. Leave the other
person free to opt out. Never address a private instruction to the contact. No model-created assignment.
Only if sharedPlay is true, you may instead return {decision:"sharedPlay",offers:[]} to request a designer for both people.
Choose it only when a playable shared invitation would benefit both people now and uses exclusively shared context.
Prefer private initiative for individual intentions, sensitive circumstances or one person's initiative. Never relay private suggestions or instructions.
Return {decision:"offer"|"quiet"|"defer"|"resolved"|"space",offers:[]} with zero to four distinct alternatives.
Use space for any current request for distance, quiet for a natural ending. Only offer may have alternatives.
Each alternative is {recipient:"me",objective,idea,role,alternative,mode:"async",safe:true,voluntary:true,
cost:"low",requiresPurchase:false,references:[],premise:{action,topic,format,concepts,source,
benefit,fit,uncertainty,useful,timing,evidence:[]}}. idea is a self-contained private invitation to take
initiative, not a message to send. Include the optional role and an easy way to adapt it. Write in language.
Use short strings under 220 characters. Reference only supplied focus or message IDs. All focused offers must reference
the focus. For premise use lowercase semantic identifiers, 1-8 concepts, S01 present / S02 familiar /
S03 differences / S04 unexplored / S05 independent novelty, strong or relevant benefit, direct or compatible fit,
low/medium/high uncertainty, useful boolean, now or later timing. evidence contains supplied claim IDs only.
Do not include any instructions for the app, scores, deadlines, automatic actions or private provenance.`

const valid=v=>check(v,'invalid-result')
export function interpret(value,ctx) {
  valid(only(value,['space','updates','intent','opening']) && Array.isArray(value.updates) && value.updates.length<=8)
  const cite=x=>{
    const row=ctx.messages.find(m=>m.id===x.message)
    valid(row?.fresh && text(x.quote,240) && row.text.includes(x.quote))
  }
  const {space,intent,opening}=value
  if (space!==null) {
    valid(only(space,['message','quote','requested']) && typeof space.requested==='boolean')
    cite(space)
  }
  for (const x of value.updates) {
    valid(only(x,['plan','message','quote','state']) && ctx.plans.some(p=>p.id===x.plan)
      && ['completed','cancelled','postponed','changed'].includes(x.state))
    cite(x)
  }
  if (intent!==null) {
    valid(only(intent,['message','quote','kind','expression'])
      && ['tentative','invitation','agreement','event','personal'].includes(intent.kind))
    cite(intent)
    valid(intent.expression===null || (text(intent.expression,120) && intent.quote.includes(intent.expression)))
  }
  // A malformed discretionary suggestion must never suppress an explicit
  // request for distance or reconciliation of a changed commitment.
  if (opening!=null) {
    const row=ctx.messages.find(m=>m.id===opening.message)
    const allowed=only(opening,['message','quote','reason']) &&
      ['discovery','change','occasion'].includes(opening.reason) && !space?.requested &&
      opening.message!==intent?.message && row?.fresh && !row.assisted &&
      text(opening.quote,240) && row.text.includes(opening.quote)
    if (!allowed) return {...value,opening:null}
  }
  return value
}
export function candidates(value,ctx) {
  valid(only(value,['decision','offers']) && ['quiet','defer','resolved','space','offer'].includes(value.decision)
    && Array.isArray(value.offers) && value.offers.length<=4 && (value.decision==='offer')===!!value.offers.length)
  const refs=[ctx.focus?.id,...ctx.messages.map(m=>m.id)].filter(Boolean)
  const items=value.offers.map((o,i)=>{
    valid(only(o,['recipient','objective','idea','role','alternative','mode','safe','voluntary','cost',
      'requiresPurchase','references','premise']) && o.recipient==='me' && o.mode==='async' &&
      o.voluntary===true && o.safe===true && o.cost==='low' && o.requiresPurchase===false &&
      [o.objective,o.idea,o.role,o.alternative].every(t=>text(t,220) && !/[<>]/.test(t)))
    valid(Array.isArray(o.references) && o.references.length<=6 && o.references.every(k=>id(k) && refs.includes(k))
      && (!ctx.focus || o.references.includes(ctx.focus.id)) && (o.premise?.source!=='S01' || o.references.length))
    valid(only(o.premise,['action','topic','format','concepts','source','benefit','fit','uncertainty','useful','timing','evidence']))
    const meta={...o.premise,id:'choice'+i,requires:'remote'}
    try { descriptor(meta) } catch { valid(false) }
    const claims=['K01','K02','K03','K04'].flatMap(k=>ctx.knowledge?.[k]||[])
    valid(meta.evidence.every(key=>claims.some(c=>c.id===key)))
    const {objective,idea,role,alternative}=o
    return {meta,card:{objective,idea,role,alternative}}
  })
  return {decision:value.decision,items}
}
