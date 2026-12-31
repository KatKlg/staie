// Three separate outputs from one contextual evaluation. Only a deliberate
// writing request adds Express. The callable keeps personalisation internal.
import { skillFor } from './skills.mjs'
import { clean, opportunity, requestsWording, wordingText } from './contract.mjs'
import { dependsOnAttachment, editingWording } from './connection.mjs'

export function authorizedSources(context) {
  return Object.entries({
    focus: context.focus, request: context.request || context.originalRequest, voice: context.me.confirmedVoiceAndHelp,
    sharedPreference: context.partner.confirmedByPartner, reportedPreference: context.partner.reportedByMe,
    correction: context.situationCorrection, memory: context.sharedMemory.length ||
      ['K01','K02','K03','K04','K08'].some(key=>context.knowledge?.[key]?.length),
    activity: context.sharedActivities.length || context.knowledge?.K05?.length,
    history: context.messages.length || context.earlier.length,
    quote: context.replyContext, draft: context.draft,
  }).filter(([, present]) => present).map(([key]) => key)
}

function recognise(stage, context) {
  const purpose = clean(stage?.purpose, 120)
  if (!purpose) return null
  const ids = new Set([...context.messages, ...context.earlier, context.focus, context.replyContext?.target]
    .filter(Boolean).map(turn => turn.id))
  const references = (Array.isArray(stage.references) ? stage.references : []).filter(id => ids.has(id))
  if (context.focus && !references.includes(context.focus.id)) return null
  return { purpose, references }
}

function personalise(stage, context) {
  const adaptation = clean(stage?.adaptation, 220)
  if (!adaptation || !Array.isArray(stage.sources)) return null
  const sources = authorizedSources(context).filter(key => stage.sources.includes(key))
  if (!sources.length) return null
  return { sources, adaptation }
}

function guide(stage, purpose, language, connection) {
  if (!stage?.approach || stage.wording || stage.suggestion || stage.insertable) return null
  const { approach, reflection, canWord, actions, semanticId } = stage
  const skill = skillFor(stage.skill)
  if (!skill) return null
  const needsReader = connection?.delivery === 'nonverbal' || connection?.senderFact === 'needs_input'
    || dependsOnAttachment(approach)
  return opportunity({ available: true, semanticId, skill, references: purpose.references,
    approach, canWord: needsReader ? false : canWord, actions, reflection }, undefined, false, language)
}

function express(stage, selected, context) {
  if (!selected?.canWord) return null
  const wording = wordingText(stage?.wording)
  const prior = context.operation === 'rewrite' ? context.trail : null
  const trail = {
    intent: prior?.intent || stage?.intent,
    direct: Boolean(editingWording(context) && typeof stage?.directTerm === 'string' && stage.directTerm.trim()),
    examples: [...(prior?.examples || []), { wording, angle: stage?.angle }],
  }
  return opportunity({ ...selected, wording, trail }, undefined, true)
}

// Check the model's chosen term against whole words, independent of language.
// The check stays private and never becomes part of the stored opportunity.
export function editIssue(stage, context) {
  if (!editingWording(context)) return ''
  if (typeof stage?.directTerm !== 'string') return 'Include express.directTerm. Use an empty string for ordinary wording.'
  const term = stage.directTerm.trim()
  if (!term && context.trail?.direct) return 'Keep the explicit wording the writer chose and include its directTerm. Respect a withdrawal by returning unavailable.'
  if (!term) return ''
  const words = text => text.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)?.join(' ') || ''
  const key = words(term)
  const contains = text => (' ' + words(text) + ' ').includes(' ' + key + ' ')
  if (!key || !contains(stage.wording)) {
    return 'Keep the chosen direct term verbatim in the message. Preserve the requested level of intimacy without substituting a euphemism.'
  }
  return ''
}

export function readStages(raw, context) {
  if (raw?.available === false) return { available: false }
  if (raw?.available !== true || raw.suggestion || raw.wording) return null
  const requested = requestsWording(context.operation)
  if (requested && context.selected) return express(raw.express, context.selected, context)
  if (!requested && raw.express != null) return null
  const purpose = recognise(raw.recognise, context)
  if (!purpose) return null
  const evidence = personalise(raw.personalise, context)
  if (!evidence) return null
  const approach = guide(raw.guide, purpose, context.language, raw.connection)
  const result = requested ? express(raw.express, approach, context) : approach
  return result ? { ...result, evidence: { purpose: purpose.purpose, ...evidence } } : null
}
