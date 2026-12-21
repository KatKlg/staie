// The same interpersonal criteria apply to a new idea and to its optional
// wording. They concern what the interaction does, independent of its topic,
// language, chosen skill or visual treatment.

// MARK: - Conversation and intent
export const connectionGoal = `Help two people get closer through things they actually do together. An answer to the last bubble is only one possibility. Distinguish sharing an experience, asking for something and simply updating someone. An observation does not establish a need or a request for advice. Do not prescribe an emotional response based on the topic or a single word.

What could I notice, offer, create or explore with this person? Weigh a few possibilities in light of both people's contributions so far. Favour a small, specific moment with room for their personality. Being considerate means giving them a choice. Do not equate it with ending the conversation. The skill names the act you choose. No skill is the default. If all you can offer is an automatic reaction or generic encouragement, allow a natural ending.`

export const exchangeContext = `Read exchange.order, matching IDs in messages and focus. Look across both people’s turns, including any continuation after focus. exchange.replyTo links replies to their subjects. earlier contains separate pieces of history, possibly from other threads.

Our known means of connecting is chat. Work with what I can convey here, including an invitation, a digital gesture or something we can do together via messages. Neither physical access nor distance is implied. Don't assume a shared home, routines, plans, possessions, free time or a level of intimacy. Distinguish a symbolic gesture from doing something in person. All guidance, private questions, alternatives and wording must be feasible on the evidence available now. Help me offer something of myself without directing my partner's behaviour, granting permission, assigning work or requiring reciprocity. Only offer practical directions when specifically invited. Treat the two people as equals.`

// A reflection is a question Staie showed the writer, never an utterance
// from either participant. Keep it separate from their submitted answer.
export function editingWording(context) {
  return Boolean(context.previousWording && (context.operation === 'rewrite'
    || (context.operation === 'personalize' && context.request)))
}

export function modelContext(context, freshAnswer = false) {
  if (!context.selected) return context
  const { selected: guide, trail, request, previousWording, ...conversation } = context
  const { skill, approach, reflection, semanticId, references } = guide
  const selected = { skill, approach, semanticId, references }
  if (context.operation === 'different') return { ...context, selected: { ...selected, reflection } }
  const writerTurns = context.messages.filter(turn => turn.from === 'me')
  return {
    ...conversation,
    writingRoles: {
      sender: 'me', recipient: 'partner', focusAuthor: context.focus?.from,
      senderMessageIds: writerTurns.map(turn => turn.id),
    },
    // Keep an editable source for precise revisions and older clients.
    // Keep the direct wording as evidence when the exact act matters.
    // For creative examples the aim and prior ideas are enough.
    ...(previousWording && !freshAnswer && (!trail?.intent || trail.direct) ? { previousWording } : {}),
    ...(editingWording(context) ? {} : { selected }),
    ...(context.operation === 'wording' && assumesCurrentActivity(guide)
      ? { requiresSenderContext: true } : {}),
    ...(reflection ? { writerQuestion: reflection } : {}),
    // Remind the writer of prior ideas without priming the same sentences.
    ...(trail ? { triedAngles: trail.examples.map(example => example.angle).filter(Boolean),
      writingIntent: trail.intent } : {}),
    ...(request ? { request } : {}),
  }
}

// MARK: - Private check on the actual generated content
const checkShape = senderFact => `"connection":{"contribution":"specific act by sender","delivery":"text, nonverbal or physical","recipient":"free or directed","senderFact":${senderFact}}`
export const connectionShape = checkShape('"none, needs_input or citation"')
export const editConnectionShape = checkShape('{"source":"source key","quote":"verbatim excerpt"}')
export const connectionCheck = `Check what the text actually does. Record only these facts in connection:
- contribution: name a single specific act by the sender in a few words. It must describe the actual content of the result, regardless of its label.
- delivery: "text" if my words alone can do this. "nonverbal" if it depends on a gesture, sending a file or link, creating media, an action or holding back. Then guide.canWord must be false. When appropriate invite a shared activity through words instead. "physical" if it depends on access in person. Check the private question too.
- recipient: "free" for an invitation, acknowledgment or expression, including one they explicitly asked for. Use "directed" for advice or permission about how the partner should act or feel, even phrased as something they can do. Check the guidance as well as the message. An offer changes what I contribute, not what the other person ought to do.
- senderFact: "none" if no personal claim by me is needed. If sharing my own circumstances, feelings, intentions, or experiences, cite MY words that establish that fact. If I have not supplied the detail, use "needs_input" in guidance and leave the choice to me, with canWord false. In a writing request express the aim without making any such claim or return unavailable. Do not invent my side to mirror their experience. Clearly fictional play is fine.
- For physical delivery cite presence. For directed wording or advice cite invitation. A citation is {"source":"current message ID or request, originalRequest, situationCorrection or draft","quote":"short exact excerpt"} establishing the fact. If unsupported, change the contribution. Old preferences, previous suggestions and unanswered questions cannot establish these facts. Never put this evidence in the displayed text.`

function supported(citation, context, speaker) {
  const source = citation?.source
  const quote = citation?.quote
  if (typeof source !== 'string' || typeof quote !== 'string' || !quote.trim()) return false
  // Only for the sender's wording in an edit. A prior line cannot prove
  // physical access or that the other person invited a particular response.
  if (source === 'writingIntent') {
    // The short brief can preserve a sender's intended wording only.
    return speaker === 'me' && context.operation === 'rewrite' && Boolean(context.trail?.intent.includes(quote))
  }
  if (source === 'previousWording') {
    return speaker === 'me' && editingWording(context) && context.previousWording.includes(quote)
  }
  if (['request', 'originalRequest', 'situationCorrection', 'draft'].includes(source)) {
    // The writer can establish their own wishes, never the partner's invitation.
    return speaker !== 'partner' && Boolean(context[source]?.includes(quote))
  }
  const message = [context.focus, ...context.messages].find(turn => turn?.id === source)
  return Boolean(message && !message.contentUnavailable && (!speaker || message.from === speaker)
    && message.text.includes(quote))
}

// A question can presuppose a fact just as easily as a statement. Check
// both halves of a guide even when the model reports no personal claim.
function assumesCurrentActivity(guide) {
  const text = [guide.approach, guide.reflection].join(' ')
  return /\b(?:what|which|how|share|mention|describe|tell them about)\b[^.?!]{0,70}\b(?:are you|you are|you['’]re) (?:currently |already |now )?(?!hoping |trying to (?:say|express))\w+ing\b/i.test(text)
    || /(?:τι|ποια|ποιο) [^.;;?]{0,65}(?:κάνεις|απολαμβάνεις|βλέπεις|ακούς) (?:αυτή τη στιγμή|τώρα)/iu.test(text)
}

// An old card may predate the guide checks. If it asks for a real
// activity, the only honest alternatives to a verified fact are a
// clearly conditional idea or no example at all.
function proposesPossibility(text) {
  return /^(?:what if|how about|imagine|if (?:we|I|you)|we could|could we|shall we|want to|would you|how would|maybe we could)\b/i.test(text)
    || /^(?:κι αν|αν |φαντάσου|τι θα έλεγες|θα ήθελες|θέλεις να|θες να|μήπως να)/iu.test(text)
}

// Express can compose an invitation to share media. It cannot attach
// anything or carry out the act of sending it.
export function dependsOnAttachment(text) {
  if (typeof text !== 'string') return false
  const delivery = /^(?:(?:I['’]m|I am|I['’]ll|I will) )?(?:send(?:ing)?|shar(?:e|ing)|attach(?:ing)?|dropping|forward(?:ing)?|here['’]s|here is)\s+/i
  const object = text.match(delivery)
  if (!object) return false
  // Sharing a title, description or memory is feasible over text.
  const phrase = text.slice(object[0].length).replace(/^(?:you|them)\s+/i, '').replace(/\bpiece of music\b/i, 'music')
    .split(/\b(?:of|about|from|with|for|that|to|which|you|they|I|we)\b|[.,!?]/i, 1)[0].trim()
  return /\b(?:music|track|tune|song|playlist|video|photo|picture|clip|recording|voice note|link|file|attachment)s?$/i.test(phrase)
}

// Distinguish an offer involving the writer from permission to manage
// the recipient's own situation. Explicit requests still go through the
// invitation check below.
function prescribesRecipientAction(guide, wording) {
  const direction = /\b(?:tell|assure|remind|let|reassure) them (?:know )?(?:that )?they (?:can|may|should|need to|are allowed to) (.+)/i
  const permission = /^(?:now |and |so )?you (?:can|may|should|need to|are allowed to) (.+)/i
  const clauses = text => (text || '').split(/[.!?;\n]+/).map(line => line.trim())
  const actions = [
    ...clauses(guide?.approach).map(line => line.match(direction)?.[1]),
    ...clauses(wording).map(line => line.match(permission)?.[1]),
  ]
  return actions.some(action => action && action.split(/\s+/).length >= 3
    && !/\b(?:me|us|my|our|together|with you|to you|on you)\b/i.test(action))
}

export function connectionIssue(check, context, stage, guide) {
  // A rephrase preserves a message the viewer already authored.
  if (context.operation === 'rephrase') return ''
  if (typeof check?.contribution !== 'string' || !check.contribution.trim()
    || !['text', 'nonverbal', 'physical'].includes(check.delivery) || !['free', 'directed'].includes(check.recipient)) {
    return 'Include connection with contribution, delivery and recipient for the actual result. Make the sender’s contribution concrete.'
  }
  const fact = check.senderFact
  const noClaim = fact === 'none' || (fact?.source === 'none' && (!fact.quote || fact.quote === 'none'))
  if (guide && (noClaim || fact === 'needs_input') && assumesCurrentActivity(guide)) {
    return 'The guide assumes an activity I never mentioned. Start over with one thing I could offer through this chat. The reflection should ask which version of that offer I would choose.'
  }
  if (context.selected && context.operation === 'wording' && assumesCurrentActivity(context.selected)
      && !supported(fact, context, 'me') && !proposesPossibility(stage.wording)) {
    return 'My present activity is unknown. Begin with a hypothetical or a question inviting them to imagine a specific shared moment in chat. Do not report a real activity.'
  }
  if (!noClaim && fact !== 'needs_input' && !supported(fact, context, 'me')) {
    if (editingWording(context)) return 'senderFact must be a JSON object with both "source" and "quote". For a previously stated goal use the source "writingIntent" when available or "previousWording" for a prior line. For new words use "request". Copy the exact excerpt from that source in quote. A source name alone is invalid. With no claim use "none".'
    return 'Check senderFact. Never supply facts about me without a citation from my own input. Use "none" for an act needing no personal claim or "needs_input" for a choice only I can make.'
  }
  if ((check.delivery === 'nonverbal' || check.senderFact === 'needs_input') && context.selected && context.operation !== 'different') {
    return 'Give only a real text that conveys the chosen intent on its own. If the act cannot be conveyed in words, return {"available":false}.'
  }
  if (context.operation === 'wording' && !context.request && dependsOnAttachment(stage?.wording)) {
    return 'This needs an attachment. Invite the other person to choose something together in chat. A specific title can work in a text, as can an invitation to trade ideas. Do not narrate a send. For a gesture that needs media, use delivery nonverbal and canWord false.'
  }
  // Casual messages often drop the first-person subject. A fragment
  // reporting an activity still makes a claim about the writer.
  if (context.operation === 'wording' && !context.request && noClaim
      && /^(?:(?:I['’]m|I am) )?(?:(?:just|currently|already) )?(?:putting on|listening to|watching|sitting|drinking|making|playing|having)\s+[^?]+[.!…]*$/i.test(stage?.wording)) {
    return 'This reports an activity in progress. Cite the writer’s words if true. Otherwise propose a specific shared possibility that works in this text.'
  }
  if (check.delivery === 'physical' && !supported(check.presence, context)) {
    return 'There is no verified basis for physical access. Reconsider how the sender could create a moment entirely through chat.'
  }
  // A personal answer to a private question is not the recipient's
  // invitation. Keep the distinction on subsequent variations too.
  if (((context.operation === 'personalize' && stage?.inputRole === 'answer') || (context.trail && !context.trail.direct))
      && stage?.directTerm && !supported(check.invitation, context, 'partner')) {
    return 'No invitation to explicit talk was established. Keep the sexual playfulness in the subtext of a flirty question, giving them room to opt in. Leave directTerm empty.'
  }
  // Some responses classify a direct order as a free invitation.
  // Check standalone second-person imperatives, excluding quoted dialogue.
  const imperative = /^(?:(?:please|just|now|then) )*(?:go (?!for it\b|team\b)\w+|(?:pick|choose|find|do|try) (?:yourself |something |anything )|(?:drop|put|take|leave|turn|switch|get|close|open|keep|give) (?:your (?!time[,.!\s]*$)|the |those |yourself ))/i
  const order = context.selected && stage?.wording?.split(/[.!?\n]+/).some(line => imperative.test(line.trim()))
  const prescribed = prescribesRecipientAction(guide, stage?.wording)
  if ((check.recipient === 'directed' || order || prescribed) && !supported(check.invitation, context, 'partner')) {
    if (prescribed) return 'This gives permission or advice about managing their situation. Replace it with something I contribute to our exchange that answers the private question. A vague pivot or change of subject is not a contribution.'
    return 'Check the speech act. A first-person desire, fantasy or invitation leaves the recipient free, even when stated directly. Keep the requested meaning and tone. Only actual directions require a verified invitation from the partner. Remove any uninvited command.'
  }
  return ''
}
