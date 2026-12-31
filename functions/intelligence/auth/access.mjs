// MARK: - Relationship authority
// Public member lists are a prerequisite. Only authenticated, matching opt-ins
// on this server-issued generation can enable shared processing.
import { journalRoot } from '../perspective/journal.mjs'
import { partition, retire } from '../knowledge/scope.mjs'
import { randomUUID } from 'node:crypto'
import access from '../../contactAccess.cjs'
import { clean, preferencesFor } from '../../assistance/contract.mjs'
import { check, fingerprint, id, only, version } from '../contracts.mjs'

const mutual = ['conversation','automatic','risk','activities','transcripts','sharedLearning','initiative']
const personal = ['own','drafts','draftRisk','transcribe','learning','history','notifications','receiveInitiative']
const purposes = [...mutual, ...personal]
const disclosure='adr029-v1'
function receipt(db,tx,s,i,input,record) {
  const decision=input.acceptance
  const prior=record.consent
  if (decision!==undefined) {
    check(only(decision,['version','locale','action','acknowledged']) &&
      decision.version===disclosure && decision.locale==='en' && ['full','skip'].includes(decision.action))
    const accepted=decision.action==='full'
    check(decision.acknowledged===accepted && purposes.every(k=>input.choices[k]===accepted))
    check(!prior && record.revision===0,'stale')
  } else if(s.state.onboarding && !prior && record.revision===0) {
    check(!Object.values(input.choices).some(Boolean),'permission-denied')
  }
  if(!decision && !s.state.onboarding && !prior)return
  const revision=record.revision+1
  const stamp={version:disclosure,locale:'en',action:decision?.action || 'settings',
    acknowledged:decision?.acknowledged===true,at:new Date(),revision}
  tx.create(s.grants[i].collection('receipts').doc(fingerprint([s.state.generation,revision])),
    {...stamp,owner:s.members[i],generation:s.state.generation,choices:{...record.permissions,...input.choices}})
  record.consent=stamp
}
export const viewPath = (uid, contact) => `aiViews/${uid}/links/${contact}`
export const linkKey = (uid, contact) => fingerprint([uid, contact].sort())
const empty = () => Object.fromEntries(purposes.map(k => [k, false]))
const marker = (profile, peer) => profile?.links?.find(l => l.uid === peer)?.linkedAt
const allowed = (profile, peer) => access.hasCurrentLink(profile, peer) && typeof marker(profile, peer) === 'string' && marker(profile, peer).length > 0

export async function relationship(db, tx, uid, contact) {
  check(id(uid) && id(contact) && uid !== contact)
  const members = [uid, contact].sort()
  const key = linkKey(uid, contact)
  const room = db.doc('rooms/' + members.join('_'))
  const ref = db.doc('aiLinks/' + key)
  const grants = members.map(actor => db.doc('aiGrants/' + fingerprint([key, actor])))
  const [roomDoc, link, first, second] = await tx.getAll(room, ref, ...grants)
  const [a,b] = await tx.getAll(...members.map(actor => db.doc(`users/${actor}/meta/profile`)),
    {fieldMask:['links','partnerUid','blocked','deletionAt']})
  const stored = roomDoc.data()?.members
  const profiles = [a.data(), b.data()]
  check(Array.isArray(stored) && stored.length === 2 && members.every(m => stored.includes(m))
    && profiles.every((p,i) => allowed(p, members[1-i])), 'permission-denied')
  const markers = profiles.map((p,i) => marker(p, members[1-i]))
  const prior = link.data()
  const current = prior?.active && prior.version === version && prior.markers?.length === 2 && prior.markers.every((v,i) => v === markers[i])
  const state = current ? prior : { key, version, members, markers, generation: randomUUID(), active: true, sequence: 0 }
  const records = [first, second].map((snap, i) => {
    const data = snap.data()
    return data?.version === version && data.generation === state.generation && data.owner === members[i] ? data : { generation: state.generation,
      owner: members[i], revision: 0, permissions: empty(), watermarks: {}, revisions: {} }
  })
  const retiring = !current && prior?.active ? {state:prior,members,records:[first,second].map(s=>s.data() || {permissions:{}})} : null
  return { current, state, records, grants, ref, room, index: members.indexOf(uid), members, retiring }
}

function retireKnowledge(db,tx,s) {
  retire(db,tx,partition(db,s))
  for (const i of [0,1]) {
    retire(db,tx,partition(db,s,'private',i))
    retire(db,tx,journalRoot(db,s,s.members[i]))
  }
}

export function projection(scope, i) {
  const { state, records } = scope
  const mine = records[i]
  const effective = { ...mine.permissions }
  for (const k of mutual) effective[k] &&= records[1-i].permissions[k]
  return { version, ...(state.onboarding && {onboarding:disclosure,decision:mine.consent?.action || null}), generation: state.generation, linkVersion: state.markers[i],
    revision: mine.revision, engine:state.engine===true, perspective:state.perspective===true, initiative:state.initiative===true, experiences:state.experiences===true, everyday:state.everyday===true, writer: state.writer === true, knowledge: state.knowledge === true, immediate: state.immediate === true,
    scopeRevision: fingerprint([state.generation, records[1-i].boundaryRevision || 0, mine.revision, records[1-i].exportRevision || 0, mutual.map(k => mine.permissions[k]
      ? records[1-i].revisions[k] || 0 : null)]),
    choices: mine.permissions, effective }
}
function publish(db, tx, scope) {
  scope.members.forEach((uid,i) => {
    if (!scope.current || i === scope.index || scope.publishBoth)
      tx.set(db.doc(viewPath(uid,scope.members[1-i])), projection(scope,i))
  })
}

// MARK: - Compare-and-set control mutation
export function controls(db, uid, input, policy = {}, onOpening) {
  check(only(input, ['contactUid','generation','revision','choices','preferences','linkVersion','acceptance']))
  if(input.acceptance!==undefined)check(policy.onboarding===true && !!input.choices)
  if (input.preferences != null) check(input.choices && only(input.preferences,
    ['voice','receiving','language','partnerNotes','situation','riskBoundary']))
  return db.runTransaction(async tx => {
    const s = await relationship(db, tx, uid, input.contactUid)
    const i = s.index
    const record = s.records[i]
    check(input.linkVersion === s.state.markers[i], 'stale')
    if (s.state.onboarding!==(policy.onboarding===true) && (s.state.onboarding || policy.onboarding)) {
      s.state.onboarding=policy.onboarding===true
      s.publishBoth=true
    }
    const engine = policy.engine===true && policy.experiences===true
    const perspective = policy.perspective===true
    const initiative = policy.initiative===true
    const experiences = policy.experiences === true
    const everyday = policy.everyday === true
    const writer = policy.writer === true
    const knowledge = writer && policy.knowledge === true
    const immediate = writer && policy.immediate === true
    if ((s.state.engine===true)!==engine || (s.state.perspective===true)!==perspective || (s.state.initiative===true)!==initiative || (s.state.experiences === true) !== experiences || (s.state.everyday === true) !== everyday || (s.state.knowledge === true) !== knowledge || (s.state.writer === true) !== writer || (s.state.immediate === true) !== immediate) {
      Object.assign(s.state,{engine,perspective,writer,immediate,knowledge,everyday,experiences,initiative})
      s.publishBoth = true
    }
    if (input.choices !== undefined) {
      check(s.current && input.generation === s.state.generation && record.revision === input.revision, 'stale')
      check(only(input.choices, purposes) && Object.values(input.choices).every(x => typeof x === 'boolean'))
      receipt(db,tx,s,i,input,record)
      if (record.permissions.sharedLearning && input.choices.sharedLearning===false) retire(db,tx,partition(db,s))
      if (record.permissions.learning && input.choices.learning===false) retire(db,tx,partition(db,s,'private'))
      let opened=false
      for (const [k,v] of Object.entries(input.choices)) {
        if (record.permissions[k] === v) continue
        if (v && (k==='initiative' || k==='receiveInitiative')) opened=true
        if (mutual.includes(k) && s.records[1-i].permissions[k]) s.publishBoth = true
        record.revisions[k] = (record.revisions[k] || 0) + 1
        record.changedAt ||= {}
        record.changedAt[k] = Date.now()
        if (k==='notifications') delete record.notifyDevice
        record.permissions[k] = v
        record.watermarks[k] = s.state.sequence
      }
      if (policy.enabled && initiative && opened) onOpening?.(db,tx,s,(policy.now||Date.now)())
      record.revision++
      if (input.preferences) {
        const owner = db.doc('aiViews/' + uid)
        const riskBoundary = clean(input.preferences.riskBoundary,400)
        const boundaryDigest = riskBoundary ? fingerprint(riskBoundary) : null
        if ((record.boundaryDigest || null) !== boundaryDigest) {
          record.boundaryRevision = (record.boundaryRevision || 0) + 1
          record.boundaryDigest = boundaryDigest
          s.publishBoth = true
        }
        const stamp = { generation: s.state.generation, linkVersion: input.linkVersion, reviewed: true, source: 'self', updatedAt: new Date().toISOString() }
        const prefs = preferencesFor({ ...input.preferences, ...stamp }, stamp.linkVersion)
        tx.set(owner.collection('preferences').doc(input.contactUid), { ...prefs, ...stamp, riskBoundary, visibility:'owner',
          drafts:record.permissions.drafts, proactive:record.permissions.automatic })
        const receiving = clean(input.preferences.receiving, 600)
        const shared = owner.collection('exports').doc(input.contactUid)
        const digest = receiving ? fingerprint(receiving) : null
        if ((record.exportDigest || null) !== digest) {
          record.exportRevision = (record.exportRevision || 0) + 1
          s.publishBoth = true
        }
        record.exportDigest = digest
        if (receiving) tx.set(shared, { ...stamp, visibility:'linked-assistant', allowed:true, text:receiving })
        else tx.delete(shared)
      }
      tx.set(s.grants[i], { ...record, version })
    } else if (!s.current) {
      if (s.retiring) retireKnowledge(db,tx,s.retiring)
      tx.set(s.ref, s.state)
      // A marker may change before the profile trigger runs. Retire only
      // previous-generation AI projections, preserving ordinary account data.
      s.members.forEach((owner,index) => {
        tx.delete(s.grants[index])
        for (const section of ['preferences','exports','plays'])
          tx.delete(db.doc(`aiViews/${owner}/${section}/${s.members[1-index]}`))
      })
    }
    if (s.current && s.publishBoth) tx.update(s.ref,{onboarding:!!s.state.onboarding,engine,perspective,writer,immediate,knowledge,everyday,experiences,initiative})
    if (!s.current || s.publishBoth || input.choices !== undefined) publish(db,tx,s)
    return projection(s,i)
  })
}

export function permit(scope, purpose, input) {
  const v = projection(scope,scope.index)
  check(scope.current && input.generation === v.generation && input.controlRevision === v.scopeRevision, 'stale')
  check(v.effective[purpose], 'permission-denied')
  if (input.draft != null || input.mode === 'draft') check(v.effective.drafts, 'permission-denied')
  if (purpose === 'initiative') check(v.effective.receiveInitiative, 'permission-denied')
  return v
}

export function stamp(scope, purpose) {
  const { state, records } = scope
  const revisions = records.map(record => record.revisions[purpose] || 0)
  return { generation: state.generation, purpose, revisions,
    watermark: Math.max(...records.map(r => r.watermarks[purpose] || 0)) }
}

// Even an old profile update retried later may fence its own generation only.
export async function invalidateProfile(db, uid, before, after) {
  for (const link of before?.links || []) {
    const peer = link.uid
    if (!id(peer) || !allowed(before,peer) || (allowed(after,peer) && marker(after,peer) === link.linkedAt)) continue
    const ref = db.doc('aiLinks/' + linkKey(uid,peer))
    await db.runTransaction(async tx => {
      const current = (await tx.get(ref)).data()
      if (!current?.active || current.markers[current.members.indexOf(uid)] !== link.linkedAt) return
      const grants=current.members.map(actor=>db.doc('aiGrants/'+fingerprint([current.key,actor])))
      const records=(await tx.getAll(...grants)).map(row=>row.data() || {permissions:{}})
      const s={state:current,records,members:current.members}
      retireKnowledge(db,tx,s)
      tx.update(ref,{active:false,invalidatedAt:Date.now()})
      for (const actor of current.members) tx.delete(db.doc('aiGrants/' + fingerprint([current.key,actor])))
      for (const [owner,contact] of [[uid,peer],[peer,uid]]) {
        for (const collection of ['links','preferences','exports','plays'])
          tx.delete(db.doc(`aiViews/${owner}/${collection}/${contact}`))
      }
    })
  }
}
