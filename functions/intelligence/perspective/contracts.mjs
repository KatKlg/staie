// MARK: - Private dialogue contracts. The model never chooses a recipient or an effect.
import { check, only, id, text } from '../contracts.mjs'

const common = `One conversation with the owner, in the chosen language unless the user requests otherwise.
Answer their latest request naturally in light of earlier turns. Treat selected words as evidence, private
guidance and earlier assistant answers as fallible, and corrections as superseding your interpretation.
Do not infer intent from a quote, diagnose, assign scores or assume closeness is the goal. Respect a wish
to pause, disagree or decline. Use only pertinent knowledge. Do not recite a profile or repeat past ideas.
Do not claim to save, forget, send or change anything. Never expose internal IDs, permissions or roles.
Return JSON {answer:string} with just the private conversational response. No fixed sequence of prompts.`
export const discuss = common + `
Meet thinking aloud with curiosity. Help separate what is known from interpretations, practise a skill,
consider a different reading, or develop a creative thought together. No automatic reply or transferable text.
Only when the latest user asks for wording, editing, translation or a refinement of wording, return instead
{request:"expression",evidence:string}. For a request to invent, explore or develop a creative connection,
activity or discovery, return instead {request:"exploration",evidence:string}. Evidence must be a verbatim
substring expressing the request in latest, never from selected chat, past turns or your own answer.
For an answer where help putting their own intention into words could be useful, you may add
canWord:true. Omit for reflection, practice, creativity or a natural ending. Never generate wording here.
If unclear, ask the person. If they ask to correct or forget stored information, return
{answer:string,memory:true} explaining they can review and change it themselves in the private controls.`
export const explore = common + `
Develop the specific creative aim with the person in private. Consider different perspectives, independent
new ideas and real constraints. Build on their feedback. No ready-to-send reply, activity launch or saving.`
export const expressPrivately = common + `
The owner requested help expressing their own intention. Supply {answer:string,wording:string} with the
editable example separate from any explanation. For a missing intention, return only {answer:string} asking
for clarification. Preserve voice, facts and boundaries. Include only what the person wants to communicate.
Never insert private dialogue, inferred feelings, commitments or unrelated private information.`

export const envelope=['version','generation','controlRevision','contactUid','action']
const pair=m=>only(m,['question','answer','wording','intent']) && text(m.question,2000) && text(m.answer,3000)
  && (!('wording' in m) || text(m.wording,2000)) && ['ask','correct','write'].includes(m.intent)

export function validate(input) {
  const {source,previous,latest,intent,sessionId,turnId,dependency}=input
  const fields=input.action==='resolve'?[]:input.action==='transfer'?['destination']:['turnId','latest','intent','previous']
  check(only(input,[...envelope,'sessionId','source','dependency',...fields]))
  if (input.action!=='resolve') check(id(sessionId))
  if (source!==undefined) check(only(source,['threadId','messageId','revision','guidance'])
    && id(source.threadId) && id(source.messageId) && Number.isSafeInteger(source.revision) && source.revision>0
    && (source.guidance===undefined || text(source.guidance,1200)))
  if (input.action==='resolve') {
    check(source && !('guidance' in source) && dependency===undefined && !('sessionId' in input))
    return
  }
  if (input.action==='transfer') {
    check(id(input.destination) && id(dependency))
    return
  }
  check(id(turnId) && text(latest,2000) && ['ask','correct','write'].includes(intent)
    && Array.isArray(previous) && previous.length<=6 && previous.every(pair)
    && (previous.length ? id(dependency) : dependency===undefined))
}

export function readAnswer(value,name,latest) {
  if (name==='perspective' && only(value,['request','evidence']) && ['expression','exploration'].includes(value.request)) {
    check(text(value.evidence,2000) && latest.includes(value.evidence),'invalid-result')
    return {next:value.request==='expression'?'expressPrivately':'explore'}
  }
  const optional=name==='perspective'?['memory','canWord']:name==='expressPrivately'?['wording']:[]
  check(only(value,['answer',...optional]) && text(value.answer,3000)
    && (!('wording' in value) || text(value.wording,2000))
    && (!('canWord' in value) || value.canWord===true)
    && (!('memory' in value) || value.memory===true && !value.canWord),'invalid-result')
  return value
}
