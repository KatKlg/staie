// Compile an allowlisted snapshot of one linked room. No client-supplied messages,
// raw user profiles, solo memory, private workspaces or cached analyses go to Gemini.
import { contextConversation, contextDuoAnswers, contextTurn } from './conversation.mjs'
import { skillIds } from './skills.mjs'
import { clean, operations, opportunity, wordingText, wordingTrail } from './contract.mjs'

const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value)
const items = value => Array.isArray(value) ? value : []
const shared = record => record && !record.private && (!record.visibility || record.visibility === 'shared')
const words = text => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [])

// Prefer details distinctive to one exchange over vocabulary repeated throughout
// the room. Keep recency as the tie-breaker, including for unrelated subjects.
function relevant(records, subject, limit) {
  const keys = words(subject)
  const frequency = new Map()
  const candidates = records.filter(item => item.text).map(item => {
    const shared = [...words(item.text)].filter(key => keys.has(key))
    for (const key of shared) frequency.set(key, (frequency.get(key) || 0) + 1)
    return { item, shared }
  })
  for (const candidate of candidates) {
    candidate.score = candidate.shared.reduce((total, key) => total + 1 / frequency.get(key), 0)
  }
  return candidates.sort((a, b) => b.score - a.score).slice(0, limit).map(entry => entry.item)
}

function observations(memory, subject) {
  const notes = items(memory.sharedNotes).filter(note => shared(note) && note.agreed === true)
    .map(note => ({ text: clean(note.text, 300), source: 'shared note' }))
  const learnings = items(memory.learnings).filter(shared)
    .map(note => ({ text: clean(note.text, 300), source: 'shared learning' }))
  const history = items(memory.facts).filter(fact => shared(fact) && !['past', 'done', 'resolved'].includes(fact.status)
    && !/joke/i.test(fact.kind)).map(fact => ({
      text: clean(fact.text, 300), date: clean(fact.dateText, 60), source: 'tentative shared summary',
    }))
  return relevant([...notes.reverse(), ...learnings.reverse(), ...history.reverse()], subject, 8)
}

function completedAnswers(play, people) {
  // A single answer to a hidden two-sided question is never context.
  const allowed = question => shared(question) && typeof question.text === 'string'
    && question.kind !== 'twoTruths' && people.every(({ id }) =>
      shared(question.answers?.[id]) && typeof question.answers[id].text === 'string')
  const archive = items(play.archive).filter(allowed)
  if (allowed(play.question)) archive.push(play.question)
  const ball = play.passBall
  const passBall = shared(ball) && people.some(p => p.id === ball.toUid)
    && typeof ball.question === 'string' && typeof ball.answer === 'string' ? ball : null
  return contextDuoAnswers({ archive, passBall }, people, 4)
    .map(entry => ({ ...entry, question: clean(entry.question, 240), answers: entry.answers.filter(a => a.from !== 'Partner') }))
}

// Calendar words belong to the day a person spoke. Supply only the day
// relation, without exposing a device's time zone or location to the model.
function calendar(turns, now) {
  const hints = {}
  const day = 86400000
  for (const turn of turns) {
    const instant = Date.parse(turn.createdAt)
    if (!Number.isFinite(instant)) continue
    const offset = turn.offset * 60000
    const elapsed = Math.floor((now + offset) / day) - Math.floor((instant + offset) / day)
    if (elapsed < 1) continue
    hints[turn.id] = {
      saidDaysAgo: elapsed,
      tomorrowAtTheTime: elapsed === 1 ? 'today' : elapsed === 2 ? 'yesterday' : (elapsed - 1) + ' days ago',
    }
  }
  return hints
}

// Read only the fields that can safely represent an observed shared utterance.
function message(doc, members) {
  const data = doc.data()
  if (!shared(data) || !members.includes(data.user) || !validId(doc.id)) return null
  return {
    id: doc.id, user: data.user, threadId: String(data.threadId),
    createdAt: clean(data.createdAt, 40), kind: ['image', 'video', 'voice'].includes(data.kind) ? data.kind : 'text',
    text: clean(data.text, 1600), transcript: clean(data.transcript, 1600),
    replyToId: validId(String(data.replyToId ?? '')) ? String(data.replyToId) : null,
    sequence: data.authority?.sequence, revision: data.authority?.revision ?? items(data.versions).length,
    offset: Number.isInteger(data.senderUtcOffsetMinutes) && Math.abs(data.senderUtcOffsetMinutes) <= 840 ? data.senderUtcOffsetMinutes : 0,
  }
}

async function conversation(members, input, view) {
  const recent = view.query.orderBy('createdAt', 'desc')
  const known = new Map()
  const add = doc => {
    if (known.has(doc.id)) return known.get(doc.id)
    const turn = message(doc, members)
    if (turn) known.set(turn.id, turn)
    return turn
  }
  const read = async id => {
    if (!id || known.has(id)) return known.get(id) || null
    const doc = await view.single(id)
    return doc ? add(doc) : null
  }
  const page = await view.read(recent.limit(36))
  page.docs.forEach(add)
  const head = await read(input.headId)
  const focus = await read(input.focusId || input.headId)
  const belongs = turn => turn && turn.threadId === input.threadId
  if (input.threadId && (!belongs(head) || !belongs(focus)
    || (input.revision != null && head.revision !== input.revision)
    || (input.focusRevision != null && focus.revision !== input.focusRevision))) return null
  if (['incoming','pause'].includes(input.mode) && view.watermark != null && !(head?.sequence > view.watermark)) return null
  if (head && [...known.values()].some(t => belongs(t) && t.createdAt > head.createdAt)) return null

  // Old messages selected by swipe may be well outside the recent room window.
  for (const anchor of new Set([head, focus])) {
    if (anchor?.createdAt && !page.docs.some(doc => doc.id === anchor.id)) {
      const nearby = await view.read(recent.startAt(anchor.createdAt).limit(12))
      nearby.docs.forEach(add)
    }
  }
  const ordered = [...known.values()].filter(belongs).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const index = ordered.indexOf(focus)
  const thread = ordered.filter((_, i) => i >= ordered.length - 14 || Math.abs(i - index) <= 3)
  const quotes = [...new Set([focus?.replyToId, ...thread.slice(-6).map(t => t.replyToId)].filter(Boolean))]
  const earlierIds = items(input.earlierIds).slice(0, 4).filter(validId)
  await Promise.all([...new Set([...quotes, ...earlierIds])].map(read))
  return { thread, focus, known: [...known.values()], earlierIds }
}

export async function assistanceContext({ uid, input, fail, authorize }) {
  if (!uid) throw fail('unauthenticated')
  const { contactUid, threadId, headId, focusId, mode } = input
  if (!validId(contactUid) || contactUid === uid || !['incoming', 'pause', 'draft', 'manual', 'refine'].includes(mode)
    || (threadId != null && (!validId(threadId) || !validId(headId)))
    || (threadId == null && (headId != null || focusId != null))
    || (focusId != null && !validId(focusId))) throw fail('invalid-argument')

  const members = [uid, contactUid].sort()
  if (!authorize) throw fail('permission-denied')
  const view = await authorize()
  const { settings, receiving } = view
  const automatic = ['incoming', 'pause', 'draft'].includes(mode)
  if (!settings.reviewed || (automatic && !settings.proactive)
    || (!settings.drafts && (input.draft != null || mode === 'draft'))) throw fail('permission-denied')

  // Older clients send only a trigger mode. Their initial request also receives
  // guidance. Their explicit follow-up carries the former suggestion as text.
  const legacy = input.operation == null
  const operation = legacy ? (mode === 'refine' ? 'wording' : 'guide') : input.operation
  const request = automatic ? '' : clean(input.instruction, 800)
  const originalRequest = mode === 'refine' ? clean(input.original, 800) : ''
  const previousWording = mode === 'refine' ? wordingText(input.previous) : ''
  const trail = operation === 'rewrite' && mode === 'refine' ? wordingTrail(input.trail) : undefined
  const followup = ['different', 'rewrite', 'personalize'].includes(operation)
  const draft = settings.drafts ? clean(input.draft, 1600) : ''
  if (!operations.includes(operation) || (automatic && operation !== 'guide') || (mode === 'draft' && !draft)
    || (mode === 'refine' && !followup && operation !== 'wording')
    || (followup && mode !== 'refine') || (operation === 'rephrase' && (mode !== 'manual' || !focusId))
    || (['rewrite', 'personalize'].includes(operation) && !previousWording)
    || (operation === 'wording' && mode === 'manual' && !request)
    || (!threadId && !draft && !request && !originalRequest)) throw fail('invalid-argument')
  // Only an explicit, per-contact export can enter the partner's context.
  // Never read their private assistance settings, reflections or corrections.
  const current = view.own ? { thread:[], focus:null, known:[], earlierIds:[] }
    : await conversation(members, input, view)
  if (!current) return null
  const people = [{ id: uid, name: 'me' }, { id: contactUid, name: 'partner' }]
  const { thread, focus, known, earlierIds } = current
  if (operation === 'rephrase' && focus?.user !== uid) throw fail('invalid-argument')
  const { messages, replyContext } = contextConversation(thread, people, focus, known)
  // The selected message can be much older than the last few bubbles. Retrieve
  // by its actual exchange, including the quoted subject and voice transcripts.
  const position = thread.indexOf(focus)
  const adjacent = thread.slice(Math.max(0, position - 3), position + 3)
  const subject = [replyContext?.target?.text, ...adjacent.map(turn => contextTurn(turn, people).text),
    draft, originalRequest, request].join(' ')
  const past = known.filter(t => !thread.includes(t)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(t => contextTurn(t, people))
  const anchors = past.filter(t => earlierIds.includes(t.id))
  const ranked = relevant(past.filter(t => !earlierIds.includes(t.id)), subject, 5)
  // Keep the response to an earlier detail alongside it. An already answered
  // question or a correction changes what would be worth exploring now.
  const priority = new Set([...anchors, ...ranked.slice(0, 2)].map(t => t.id))
  const replies = new Set(known.filter(t => priority.has(t.replyToId)).map(t => t.id))
  const earlier = [...new Set([...anchors, ...ranked.slice(0, 2), ...past.filter(t => replies.has(t.id)), ...ranked])].slice(0, 7)
  const visible = new Set([...thread, ...earlier, replyContext?.target].filter(Boolean).map(turn => turn.id))
  const replyTo = Object.fromEntries(known.filter(t => visible.has(t.id) && visible.has(t.replyToId))
    .map(t => [t.id, t.replyToId]))
  const shown = new Set(earlier.map(item => item.id))
  const calendarById = calendar(known.filter(t => thread.includes(t) || shown.has(t.id)), Date.now())
  // During a lull, give the model a subject to evaluate independently of a
  // reply to the last bubble. These are candidates, never assumed open plans.
  const recentSkills = automatic ? items(input.recentSkills).filter(id => skillIds.includes(id)).slice(0, 5) : []
  const lookBack = mode === 'pause' && !recentSkills.includes('remember')
    ? [...earlier, ...messages].filter(turn => turn.from === 'partner' &&
      calendarById[turn.id]?.saidDaysAgo <= 14 && turn.text?.trim().length >= 16)
      .sort((a,b) => calendarById[a.id].saidDaysAgo - calendarById[b.id].saidDaysAgo)
      .slice(0, 4).map(turn => ({
        id: turn.id, shared: turn.text, ...calendarById[turn.id],
        laterReplies: known.filter(item => item.replyToId === turn.id).slice(-3).map(item => item.id),
      })) : []
  let selected
  if (mode === 'refine' && !legacy) {
    const sources = new Set([...messages, ...earlier, focus, replyContext?.target].filter(Boolean).map(turn => turn.id))
    selected = opportunity(input.selected, sources, false, settings.language)
    if (!selected?.available || (operation !== 'different' && !selected.canWord)) throw fail('invalid-argument')
  }
  return {
    ...(automatic ? { recentSkills } : {}),
    ...(lookBack.length ? { lookBack } : {}),
    mode, operation, language: settings.language, now: new Date().toISOString(), calendarById,
    exchange: { channel: 'chat', order: thread.map(t => t.id), replyTo },
    me: { confirmedVoiceAndHelp: settings.voice || null },
    partner: { confirmedByPartner: receiving || null, reportedByMe: settings.partnerNotes || null },
    messages, focus: focus ? contextTurn(focus, people) : null, replyContext, earlier,
    sharedMemory: observations(view.memory || {}, subject),
    sharedActivities: completedAnswers(view.play || {}, people),
    ...(settings.situation?.id === focus?.id && settings.situation ? { situationCorrection: settings.situation.text } : {}),
    ...(draft ? { draft } : {}),
    ...(request ? { request } : {}),
    ...(selected ? { selected } : {}),
    ...(originalRequest ? { originalRequest } : {}),
    ...(previousWording ? { previousWording } : {}),
    ...(trail && trail.examples.at(-1).wording === previousWording ? { trail } : {}),
  }
}
