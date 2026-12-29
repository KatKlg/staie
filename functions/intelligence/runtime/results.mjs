import { validateProposals } from '../knowledge/proposal.mjs'
import { assess } from '../risk/assessment.mjs'
import { check, only, text } from '../contracts.mjs'
const list = (items, max, test = v => text(v, 280)) =>
  Array.isArray(items) && items.length > 0 && items.length <= max && items.every(test)
const card = c => text(c?.emoji,24) && text(c?.text,280)
const validators = {
  'tiers.v1': v => only(v,['light','medium','deep']) && [v.light,v.medium,v.deep].every(t => list(t,4)),
  'question.v1': v => only(v,['question']) && text(v.question,280),
  'deck.v1': v => only(v,['question','deck']) && text(v.question,280) && list(v.deck,7,c =>
    only(c,['emoji','type','text']) && card(c) && ['question','thisOrThat','song','photo','dare'].includes(c.type)),
  'play.v1': v => only(v,['cards']) && list(v.cards,5,c => only(c,['text','emoji']) && card(c)),
  'teach.v1': v => only(v,['prompts']) && list(v.prompts,3),
  'week.v1': v => only(v,['text','highlights','moment','question']) && text(v.text)
    && list(v.highlights,3) && text(v.moment,280) && text(v.question,280),
  'reflection.v1': v => only(v,['reflection']) && text(v.reflection,1600),
  'followup.v1': v => only(v,['references','followup']) && (v.followup === null || text(v.followup)),
}
export function parseResult(data) {
  let value
  try {
    value = JSON.parse(data.candidates[0].content.parts.findLast(p => p.text && !p.thought).text)
  } catch { check(false,'invalid-result') }
  return value
}
export function result(schema, data, context) {
  const value = parseResult(data)
  if (schema === 'proposal.v2') return validateProposals(value,context)
  if (schema === 'assessment.v3') return assess(value,context)
  check(validators[schema]?.(value), 'invalid-result')
  if (context.id) check(list(value.references,1,id => id === context.id),'invalid-result')
  return value
}
