// MARK: - Secondary controls share the primary move's authorship and reveal.
import { check } from '../../contracts.mjs'
import { bytes, label, list, row, validValue, integer, choices } from './types.mjs'
import { sceneBudget } from './scene.mjs'

const supported=['line','colour','slider','draw','move','select','choice','tiles','order','connect']
export function components(parts,optional=false) {
  check(list(parts,3,1))
  bytes(parts,14000)
  for(const field of parts) {
    row(field,'control prompt','choices scene min max optional')
    check(supported.includes(field.control) && label(field.prompt,180))
    if (optional || field.optional!==undefined) check(field.optional===true)
    if (choices.includes(field.control)) check(list(field.choices,8,2) &&
      field.choices.every(c=>label(c,60)) && new Set(field.choices).size===field.choices.length)
    else check(field.choices===undefined)
    if (field.control==='slider') check(integer(field.min,0,99) && integer(field.max,field.min+1,100))
    else check(field.min===undefined && field.max===undefined)
    if (['move','select'].includes(field.control)) {
      sceneBudget(field.scene)
      check(field.scene.nodes.length<=12 && field.scene.nodes.some(n=>n.interactive) &&
        !field.scene.nodes.some(n=>n.hidden))
    } else check(field.scene===undefined)
  }
}

export function validateParts(parts,values) {
  if (!parts?.length) return check(values===undefined)
  const fields=values??{}
  check(values!==null && typeof fields==='object' && !Array.isArray(fields) &&
    Object.keys(fields).every(k=>parts.some((_,i)=>k==='p'+i)))
  parts.forEach((f,i)=>{
    const value=fields['p'+i]
    check(value===undefined ? f.optional : validValue(f,f,value))
  })
  bytes(fields,5000)
}

export function composedCard(state,bundle,at=state) {
  const card=bundle.content.steps[at.stage].cards[at.round]
  const host=state.hosts.find(h=>h.stage===at.stage && h.round===at.round)
  if (!host?.challenge) return card
  return {...card,parts:[...card.parts||[],...host.challenge]}
}

// New challenges are optional side contributions, never a new score,
// additional required move, substitution of an accepted rule or a hidden hint.
export function creativeRound(bundle,at,clue=false) {
  const rule=bundle.mechanic.stages[at.stage]
  const card=bundle.content.steps[at.stage].cards[at.round]
  return bundle.mechanic.result!=='race' && !rule.evidence && !rule.branch &&
    !rule.effects.length && (clue || card.solution===undefined) && !card.scene?.nodes.some(n=>n.hidden)
}

export function validateChallenge(s,bundle,challenge) {
  check(creativeRound(bundle,s))
  components(challenge,true)
  const card=composedCard(s,bundle)
  check(!['photo','audio'].includes(bundle.mechanic.stages[s.stage].control) &&
    (card.parts?.length||0)+challenge.length<=3)
}

export function validateIdea(state,bundle,idea) {
  check(creativeRound(bundle,state))
  row(idea,'value','parts')
  const rule=bundle.mechanic.stages[state.stage]
  const card=composedCard(state,bundle)
  check([...supported,'text'].includes(rule.control) && validValue(rule,card,idea.value))
  validateParts(card.parts,idea.parts)
  bytes(idea,7000)
}
