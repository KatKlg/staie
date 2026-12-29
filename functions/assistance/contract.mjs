import { presentation, skillFor, skills } from './skills.mjs'

export const operations = ['guide', 'different', 'wording', 'rewrite', 'personalize', 'rephrase']
export const requestsWording = operation => ['wording', 'rewrite', 'personalize', 'rephrase'].includes(operation)

export const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : ''
const plain = (value, limit) => {
  if (typeof value !== 'string' || value.length > limit || /<\/?[a-z][^>]*>|[\u0000-\u0008\u000b-\u001f]/i.test(value)) return ''
  return value.trim()
}

export const wordingText = value => plain(value, 1200)

// Short-lived only. Keep the goal separate from the examples already shown.
// Only generated messages and their creative premises belong here.
export function wordingTrail(value) {
  if (!Array.isArray(value?.examples)) return undefined
  const examples = value.examples.slice(-4).map(example => ({
    wording: wordingText(example?.wording),
    angle: plain(example?.angle, 120),
  })).filter(example => example.wording)
  return examples.length ? { intent: plain(value.intent, 220), ...(value.direct === true ? { direct: true } : {}), examples } : undefined
}

// Guidance and wording are separate contracts. A reply is never transferable
// just because the model returned one or set a flag.
export function opportunity(value, allowedIds, withWording = false, language) {
  if (value?.available === false) return { available: false,
    ...(withWording && value.question && {question:plain(value.question,240)}) }
  if (value?.available !== true) return null
  const skill = skillFor(value.skill) || skillFor(value.label)
  const locale = language || (skill && value.label === skills[skill].el ? 'el' : 'en')
  const approach = plain(value.approach, 600)
  const wording = withWording ? wordingText(value.wording) : ''
  const trail = withWording && wordingTrail(value.trail)
  const semanticId = plain(value.semanticId, 72)
  const standalone=value.standalone===true && skill==='express' && semanticId==='express'
  if ((!approach && !standalone) || !/^[a-z][a-z0-9_-]*$/i.test(semanticId) || typeof value.canWord !== 'boolean') return null
  if (withWording && (!value.canWord || !wording || wording === approach)) return null
  if (!withWording && (value.wording || value.suggestion || value.insertable)) return null
  const refs = Array.isArray(value.references) ? value.references : []
  const references = [...new Set(refs.filter(id => typeof id === 'string' && (!allowedIds || allowedIds.has(id))))].slice(0, 5)
  const readings = Array.isArray(value.readings) ? [...new Set(value.readings.slice(0,2)
    .map(item=>plain(item,220)).filter(item=>item && !approach.includes(item)))] : []
  if (allowedIds?.size && !references.length && !standalone) return null
  return {
    available: true, semanticId, ...presentation(skill, locale), approach, canWord: value.canWord,
    ...(standalone && {standalone:true}),
    ...(readings.length && {readings}),
    ...(/^[a-f0-9]{64}$/.test(value.premiseKey) && {premiseKey:value.premiseKey}),
    ...(withWording ? { wording } : {}),
    ...(trail ? { trail } : {}),
    reflection: plain(value.reflection, 280),
    actions: [...new Set((Array.isArray(value.actions) ? value.actions : []).map(x => plain(x, 40)).filter(Boolean))].slice(0, 4),
    references,
  }
}

// Consent and preferences are per caller, contact and link. A new link starts clean.
export function linkVersion(profile, uid) {
  return profile?.links?.find?.(link => link?.uid === uid)?.linkedAt || 'legacy'
}

export function preferencesFor(record, version) {
  const valid = record?.linkVersion === version && record?.reviewed === true
  return {
    reviewed: valid, proactive: valid && record.proactive === true, drafts: valid && record.drafts === true,
    language: valid && record.language === 'el' ? 'el' : 'en',
    voice: valid ? clean(record.voice, 600) : '',
    partnerNotes: valid ? clean(record.partnerNotes, 600) : '',
    situation: valid && typeof record.situation?.id === 'string'
      ? { id: record.situation.id, text: clean(record.situation.text, 400) } : null,
  }
}
