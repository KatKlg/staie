// MARK: - Everyday path. The current surface is an output consumer only.
// Neither the shared task router nor risk, learning or games depend on this path.
import { check } from '../contracts.mjs'
import { clock } from '../knowledge/scope.mjs'
import { parseResult } from '../runtime/results.mjs'
import { authorizedSources } from '../../assistance/pipeline.mjs'
import { evaluate, express } from './reasoning.mjs'
import { choose, admit } from './delivery.mjs'

export async function everyday({db,policy,actor,input,ctx,task,generate}) {
  const automatic=task.lane==='everyday'
  const writing=task.role==='A04'
  const now=clock(policy)
  const decide=(decision,reason,fields={})=>policy.observe?.({lane:task.lane,decision,reason,...fields})
  const defer=reason=>{
    decide('deferred',reason)
    return {available:false,deferred:true,reconsider:'context-change'}
  }
  let lease
  if (automatic) {
    const head=ctx.focus?.id===input.headId ? ctx.focus : ctx.messages.at(-1)
    if (input.mode!=='draft') {
      check(head && input.headId===head.id,'stale')
      const age=now-Date.parse(head.at)
      if (age>(input.mode==='pause'?600000:86400000)) return defer('outside-window')
      if (input.mode==='sent' && head.from!=='me') return defer('wrong-direction')
    }
    lease=await admit(db,policy,actor,input,ctx,now)
    if (!lease) return defer('occupied')
  }
  let result
  try {
    result=await assess({db,policy,actor,input,ctx,generate,automatic,writing,decide,defer,decision:lease?.decision})
    return result
  } finally {
    // A selected reservation atomically replaces the evaluation lease.
    // If release fails, expiry permits recovery without replacing the result.
    if (!result?.delivery && lease?.release) await lease.release().catch(()=>decide('deferred','lease-expiry'))
  }
}

async function assess({db,policy,actor,input,ctx,generate,automatic,writing,decide,defer,decision}) {
  const context={...ctx,authorizedSourceKeys:authorizedSources(ctx)}
  if (ctx.selected) {
    const {skill,semanticId,approach,reflection,references,readings}=ctx.selected
    context.selected={skill,semanticId,approach,reflection,references,readings}
  }
  const response=await generate(JSON.stringify({contents:[{role:'user',parts:[{text:JSON.stringify(context)}]}],
    generationConfig:{responseMimeType:'application/json',maxOutputTokens:writing?1800:3200}}))
  const raw=parseResult(response)
  check(policy.everyday,'unavailable')
  if (writing) {
    const card=express(raw,ctx)
    decide(card.available?'selected':card.question?'needs-input':'quiet','expression')
    return card
  }
  const assessment=evaluate(raw,ctx,automatic)
  const {proposals,moment,points,invalid}=assessment
  policy.observe?.({role:'A01',task:'observation',status:'validated',invalid,
    unresolved:[...points.values()].filter(p=>p.state==='open').length})
  if (assessment.deferred) return defer('timing')
  if (!proposals.length) {
    decide('quiet',moment)
    return {available:false,...(automatic && moment!=='open' && {reconsider:'context-change'})}
  }
  const chosen=await choose(db,policy,actor,input,ctx,proposals,automatic,decision)
  if (!chosen) return defer('no-eligible-choice')
  decide('selected',automatic?'moment-fit':'deliberate',{role:chosen.role})
  return {...chosen.card,...(chosen.delivery && {delivery:chosen.delivery})}
}
