// MARK: - Validate complete designs before offering or executing them.
import { components } from './composition.mjs'
import { check } from '../../contracts.mjs'
import { label, row, list, integer, choices, controls, numberControl, validValue, pin, bytes } from './types.mjs'
import { shapes, finishes, motions, sceneBudget } from './scene.mjs'

export function validateAssets(assets,n) {
  check(list(assets,4))
  for (const a of assets) {
    row(a,'type quality purpose brief stage required')
    check(['image','sound'].includes(a.type) && ['light','rich'].includes(a.quality)
      && ['illustration','cover','clue','object','background','ambience','effect','cue'].includes(a.purpose)
      && (a.type==='sound')===['ambience','effect','cue'].includes(a.purpose)
      && label(a.brief,300) && integer(a.stage,0,n-1) && typeof a.required==='boolean')
  }
}

function effect(e,vars,solved) {
  row(e,'op','slot amount when choice')
  if (Object.hasOwn(e,'choice')) check(integer(e.choice,0,11))
  check(['always','correct','incorrect','match','different'].includes(e.when??'always'))
  if (['correct','incorrect'].includes(e.when)) check(solved)
  if (e.op==='score') check(e.slot===undefined && integer(e.amount,-100,100))
  else {
    check(integer(e.slot,0,vars.length-1))
    const variable=vars[e.slot]
    if (variable.type==='inventory') check(['collect','drop'].includes(e.op) && integer(e.amount,0,63))
    else if (variable.type==='position') check(e.op==='move' && e.amount===undefined)
    else check(['set','add'].includes(e.op) && integer(e.amount,-1000,1000))
  }
}

function stage(rule,i,stages,vars) {
  row(rule,'control mode count rounds reveal effects','min max host participant delay deadline branch evidence')
  const {mode,control,count,rounds}=rule
  check(controls.includes(control) && ['both','alternate','either','first','second','joint'].includes(mode)
    && integer(count,1,8) && integer(rounds,1,12) && ['live','together'].includes(rule.reveal)
    && list(rule.effects,8) && integer(rule.delay??0,0,60*60*24*28)
    && (rule.deadline===undefined || integer(rule.deadline,10,60*60*24*28))
    && ['none','after','adaptive'].includes(rule.host??'none')
    && ['none','editable','fixed'].includes(rule.participant??'none'))
  if (rule.evidence!==undefined) check(rule.evidence==='literal' && ['line','text'].includes(control))
  if (rule.reveal==='together') check(mode==='both')
  if (['after','adaptive'].includes(rule.host)) check(i+1<stages.length || rounds>1)
  if (numberControl(control)) check(integer(rule.min,-1000,9999) && integer(rule.max,rule.min+1,10000))
  else check(rule.min===undefined && rule.max===undefined)
  if (rule.branch) {
    const {branch:b}=rule
    check(integer(b.to,i+2,stages.length))
    if (['atLeast','contains'].includes(b.if)) {
      row(b,'if to slot amount')
      const variable=vars[b.slot]
      const inventory=b.if==='contains'
      check(integer(b.slot,0,vars.length-1) && variable?.owner==='shared' &&
        variable.type===(inventory?'inventory':'counter') && integer(b.amount,inventory?0:1,inventory?63:80000))
      // Check for a reachable producer. Conditions never read uncommitted inputs.
      let upper=0
      for (const prior of stages.slice(0,i+1)) for (const e of prior.effects) {
        if (e.slot!==b.slot) continue
        if (e.op==='collect' && e.amount===b.amount) upper=1
        if (e.op==='set') upper=Math.max(upper,e.amount)
        if (e.op==='add') upper+=Math.max(0,e.amount)*prior.rounds*prior.count*(['both','alternate'].includes(prior.mode)?2:1)
      }
      check(upper>=(inventory?1:b.amount))
    } else {
      row(b,'if to')
      check(['correct','match','different'].includes(b.if))
    }
  }
  for(const test of [rule.branch?.if,...rule.effects.map(e=>e?.when)]) {
    if (['match','different'].includes(test)) check(mode==='both' && ['choice','cards','tiles','slider','number','colour'].includes(control))
  }
  return count*rounds*(mode==='both'||mode==='alternate'?2:1)
}

export function validateMechanic(mechanic) {
  row(mechanic,'v variables stages result')
  const {variables,stages,result}=mechanic
  check(mechanic.v===1 && list(stages,12,1) && list(variables,12) && ['share','race','create','cooperate'].includes(result))
  for (const v of variables) {
    row(v,'type owner','private')
    if (Object.hasOwn(v,'private')) check(v.private===true && v.owner==='player')
    check(['counter','inventory','position'].includes(v.type) && ['player','shared'].includes(v.owner))
  }
  const limit=stages.reduce((n,r,i)=>n+stage(r,i,stages,variables),0)
  check(limit<=80)
  for(const r of stages) for(const e of r.effects) {
    effect(e,variables,true)
    if (e.choice!==undefined) check(['tiles','cards','choice'].includes(r.control))
    if (e.op==='move') check(r.control==='move')
  }
  if (result==='race') check(stages.some(s=>s.effects.some(e=>e.op==='score' && e.amount>0
    && (e.choice!==undefined || ['correct','incorrect'].includes(e.when) || ['either','first','second','joint'].includes(s.mode)))))
  if (result==='create') check(stages.some(s=>['text','line','move','draw','colour','photo','audio'].includes(s.control)))
  return pin('mechanic',mechanic)
}

function validateCard(card,rule) {
  row(card,'prompt','choices pairs solution scene hint parts publicStudio')
  if (card.publicStudio!==undefined) check(card.publicStudio===true && card.scene && card.solution===undefined && !card.scene.nodes.some(n=>n.hidden))
  if (card.parts!==undefined) {
    check(!['photo','audio'].includes(rule.control) && !rule.evidence)
    components(card.parts)
  }
  check(label(card.prompt,700) && (!Object.hasOwn(card,'hint') || label(card.hint,300)))
  if (choices.includes(rule.control)) check(list(card.choices,12,2) &&
    card.choices.every(c=>label(c,100)) && new Set(card.choices).size===card.choices.length)
  else check(!Object.hasOwn(card,'choices'))
  if (rule.control==='match') check(list(card.pairs,card.choices.length,card.choices.length) && card.pairs.every(c=>label(c,100)))
  else check(!Object.hasOwn(card,'pairs'))
  if (card.scene!==undefined) sceneBudget(card.scene)
  if (['select','move'].includes(rule.control)) check(card.scene?.nodes.some(n=>n.interactive))
  for (const e of rule.effects) if (e.choice!==undefined) check(e.choice<card.choices.length)
  const solved=card.solution!==undefined
  if (solved) check(['choice','tiles','order','match','number','slider','cards','connect','select'].includes(rule.control)
    && validValue(rule,card,card.solution))
  if (rule.branch?.if==='correct' || rule.effects.some(e=>['correct','incorrect'].includes(e.when))) check(solved)
}

// Each step contains one card per round. Runtime tuning is limited to declared intervals.
export function compile(bundle) {
  row(bundle,'v mechanic definition content')
  bytes(bundle,112*1024)
  const {v,mechanic,definition:d,content:c}=bundle
  check(v===1)
  const mechanicId=validateMechanic(mechanic)
  row(d,'v title premise objective roles minutes effort mode needs resultLabel','parameters assets')
  check(d.v===1 && label(d.title,70) && label(d.premise,500) && label(d.objective,350)
    && list(d.roles,2,2) && d.roles.every(r=>label(r,40)) && integer(d.minutes,1,40320)
    && ['light','medium','deep'].includes(d.effort) && ['async','live','either'].includes(d.mode)
    && list(d.needs,6) && d.needs.every(need=>['camera','sound','outside','together','materials'].includes(need))
    && label(d.resultLabel,80))
  validateAssets(d.assets??[],mechanic.stages.length)
  check(list(d.parameters??[],8))
  const keys=new Set()
  for (const param of d.parameters??[]) {
    row(param,'stage field min max label')
    const {stage,field,min,max}=param, key=stage+':'+field
    check(integer(stage,0,mechanic.stages.length-1) && ['count','rounds','deadline'].includes(field)
      && !keys.has(key) && label(param.label,40) && integer(min,field==='deadline'?10:1,max)
      && integer(max,min+1,{count:8,rounds:12,deadline:2419200}[field])
      && integer(mechanic.stages[stage][field],min,max))
    keys.add(key)
  }
  row(c,'v theme steps')
  check(c.v===1 && label(c.theme,150) && list(c.steps,mechanic.stages.length,mechanic.stages.length))
  c.steps.forEach((step,i)=>{
    row(step,'cards')
    const r=mechanic.stages[i]
    const max=d.parameters?.find(p=>p.stage===i && p.field==='rounds')?.max || r.rounds
    check(list(step.cards,max,max))
    step.cards.forEach(card=>validateCard(card,r))
    if (['audio','photo'].includes(r.control)) check(d.needs.includes(r.control==='audio'?'sound':'camera'))
  })
  const definitionId=pin('definition',[mechanicId,d])
  const contentId=pin('content',[definitionId,c])
  return {v,mechanicId,definitionId,contentId}
}

// MARK: - Only revealed or explicitly public art can be customized. Each
// variation compiles from the original once, independent of the edit order.
export function studio(bundle,state) {
  if (bundle.mechanic.result!=='create') return null
  const scenes=[]
  bundle.content.steps.forEach((step,stage)=>step.cards.forEach((card,round)=>{
    const seen=state?.events.some(e=>e.stage===stage && e.round===round)
    if ((stage || round) && !seen && !card.publicStudio) return
    if (!card.scene || card.solution!==undefined || card.scene.nodes.some(n=>n.hidden)) return
    scenes.push({stage,round,scene:card.scene})
  }))
  return scenes.length?{scene:scenes[0].scene,scenes,finishes,motions,shapes:shapes.filter(n=>!['path','sprite'].includes(n))}:null
}

function restyle(kit,scene,style) {
  row(style,'node shape colour scale material motion')
  const {node,shape,colour,scale,material,motion}=style
  check(integer(node,0,scene.nodes.length-1) && integer(scale,50,200))
  const part=scene.nodes[node]
  check(part.shape===shape || kit.shapes.includes(shape) && kit.shapes.includes(part.shape))
  Object.assign(part,{shape,colour,material,motion})
  for (const axis of Object.keys(part.size)) part.size[axis]=Math.min(100,Math.max(1,Math.round(part.size[axis]*scale/100)))
}

export function customize(bundle,values,style,state) {
  const tuned=structuredClone(bundle)
  const settings=tuned.definition.parameters || []
  check(list(values,settings.length,settings.length))
  settings.forEach(({stage,field,min,max},i)=>{
    check(integer(values[i],min,max))
    tuned.mechanic.stages[stage][field]=values[i]
  })
  if (style) {
    const kit=studio(tuned,state)
    check(kit)
    if (!Array.isArray(style)) restyle(kit,kit.scene,style)
    else {
      check(list(style,kit.scenes.length,1))
      const seen=new Set()
      for (const edit of style) {
        row(edit,'stage round parts','environment')
        const {stage,round,parts,environment}=edit
        const scene=kit.scenes.find(e=>e.stage===stage && e.round===round)?.scene
        check(scene && !seen.has(scene) && list(parts,scene.nodes.length,environment?0:1))
        seen.add(scene)
        check(new Set(parts.map(p=>p.node)).size===parts.length)
        for (const change of parts) restyle(kit,scene,change)
        if (environment) {
          row(environment,'sky weather terrain')
          Object.assign(scene,environment)
        }
      }
    }
  }
  compile(tuned)
  return tuned
}
