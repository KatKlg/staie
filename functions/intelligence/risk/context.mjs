// MARK: - Evidence for one attributed revision
import { check, fingerprint, id } from '../contracts.mjs'
import { stamp } from '../auth/access.mjs'

const windowSize = 12
const fields = ['text','user','kind','authority','createdAt','threadId','replyToId','promptSource']
export const riskStamp = s => fingerprint([stamp(s,'risk'),stamp(s,'transcripts'),
  s.records.map(r=>r.boundaryRevision || 0)])

// Fixed at the target sequence so another rapid send cannot starve this
// assessment. Delivery separately checks the latest thread head.
export async function riskContext(db,tx,s,view,input,now) {
  const draft = input.draft != null
  const grant = stamp(s,'risk')
  const shared = view.effective.risk
  const author = s.members[s.index]
  const peer = s.members[1-s.index]
  const sequence = []
  const languages = {}
  const boundaries = []
  const ids = shared ? [author,peer] : [author]
  const prefs = await tx.getAll(...ids.map((uid,i) =>
    db.doc(`aiViews/${uid}/preferences/${i ? author : peer}`)),{fieldMask:['generation','language','riskBoundary']})
  prefs.forEach((snap,i) => {
    const role = i ? 'recipient' : 'author'
    const record = snap.data()?.generation === view.generation ? snap.data() : {}
    if (!draft || !i) languages[role] = record.language === 'el' ? 'el' : 'en'
    if (shared && record.riskBoundary) boundaries.push({from:role,text:record.riskBoundary})
  })

  const turns = s.room.collection('turns')
  const voice = stamp(s,'transcripts')
  const floor = kind => kind === 'voice' ? Math.max(voice.watermark,grant.watermark) : grant.watermark
  const allowed = turn => turn?.authority?.generation === view.generation && turn.authority.sequence > floor(turn.kind)
    && (turn.kind !== 'voice' || (view.effective.transcripts && turn.authority.transcribed === true))
  function describe(doc,exact=false) {
    const t = doc.data()
    return { id:doc.id, revision:t.authority.revision, from:t.user === author ? 'author' : 'recipient',
      text:exact ? t.text : t.text.slice(0,800), at:t.authority.at ? new Date(t.authority.at).toISOString() : t.createdAt, kind:t.kind,
      replyToId:t.replyToId || null, origin:t.promptSource ? 'shared-prompt' : 'message' }
  }
  async function single(turnId) {
    if (!id(turnId)) return
    const ref = turns.doc(turnId)
    const [meta] = await tx.getAll(ref,{fieldMask:['authority','kind','threadId','user']})
    if (!allowed(meta.data()) || !s.members.includes(meta.data().user)
      || (thread && meta.data().threadId !== thread) || meta.data().authority.sequence > upper) return
    const [doc] = await tx.getAll(ref,{fieldMask:fields})
    return doc
  }
  let target, thread = input.threadId, upper = s.state.sequence
  if (draft) {
    target = {id:'draft',revision:input.draftRevision,from:'author',kind:'draft',text:input.draft,replyToId:input.replyToId || null}
  } else {
    check(id(input.eventId))
    const [source,work] = (await tx.getAll(db.doc('aiEvents/'+input.eventId),db.doc('aiWork/'+input.eventId))).map(d=>d.data())
    check(source?.actor === author && source.generation === view.generation && source.status === 'pending'
      && work?.status === 'leased' && work.lease === input.lease && work.nextEligibleAt > now && work.expiresAt > now
      && fingerprint(source.grant) === fingerprint(grant)
      && (!source.voice || fingerprint(source.voiceGrant) === fingerprint(voice)), 'stale')
    thread = source.threadId
    upper = source.sequence
    const doc = await single(source.turnId)
    check(doc?.data().authority.eventId === input.eventId && doc.data().user === author,'stale')
    target = describe(doc,true)
  }
  if (shared && thread) {
    const kinds = ['text','image','video']
    if (view.effective.transcripts) kinds.push('voice')
    const rows = await tx.get(turns.where('authority.generation','==',view.generation)
      .where('threadId','==',thread).where('kind','in',kinds)
      .where('authority.sequence','>',grant.watermark).where('authority.sequence','<=',upper)
      .orderBy('authority.sequence','desc').limit(windowSize+1).select('authority','kind'))
    const refs = rows.docs.filter(d=>d.id !== target.id && allowed(d.data())).slice(0,windowSize).reverse()
    if (refs.length) for (const doc of await tx.getAll(...refs.map(d=>d.ref),{fieldMask:fields})) {
      if (doc.data().text?.trim()) sequence.push(describe(doc))
    }
  }
  let quote
  if (shared && thread && target.replyToId && !sequence.some(row=>row.id === target.replyToId)) {
    const doc = await single(target.replyToId)
    if (doc && doc.data().threadId === thread && doc.data().authority.sequence <= upper) quote = describe(doc)
  }
  const visible = new Set([...sequence,quote].filter(Boolean).map(m=>m.id))
  for (const row of [...sequence,quote,target].filter(Boolean)) if (!visible.has(row.replyToId)) row.replyToId = null
  // The current task reviews recent earlier turns whether or not a private
  // cue exists. Never disclose another participant's decisions to the model.
  const review = draft ? [] : sequence.filter(m=>Date.parse(target.at)-Date.parse(m.at)<30000).map(m=>m.id)
  return { target, sequence, ...(review.length && {review}), ...(quote && {quote}), boundaries, languages, mode:draft ? 'draft' : 'committed',
    relationship:'unknown' }
}
