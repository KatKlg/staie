import { sendCommand, initializeExperience } from './experienceActions'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from './firebase'
import { startRevisions } from './intelligence/revisionSync'
import { useAuthStore } from '../stores/useAuthStore'
import { linkedContacts, profileDisplayName } from './usernames'
import { getSelectedContactUid } from './workspaceSelection'
import { useBridgeStore, seedSpaces, seedFrameworks } from '../stores/useBridgeStore'
import { playNotifSound } from './notifSounds'
import { startReceiptSync } from './receiptSync'
import { exchangeEvent, playEvents } from '../../functions/activityEvents.mjs'

// Two-way sync between Firestore and the bridge store. Only runs for signed-in
// accounts; demo mode never touches this module.
//
// Layout (solo workspace, unlinked account):
//   users/{uid}/threads/{threadId}
//   users/{uid}/turns/{turnId}
//   users/{uid}/meta/memory   { sharedNotes, learnings, frameworks }
//   users/{uid}/meta/config   { spaces, conversationName, participants }
//   users/{uid}/meta/play     { date, question, deck, nudges }
//   users/{uid}/meta/exchange { tokenBalances, exchanges, exchangeSuggestions, lastAllowanceWeek, declineAllowance }
//   users/{uid}/meta/quests   { week, items } — cooperative weekly quests
//   users/{uid}/meta/digest   { week, text, highlights, question, generatedAt, archive }
//   users/{uid}/meta/capsules { capsules }
//
// Layout (linked couple): the same tree under rooms/{coupleId}/ where
// coupleId = the two uids sorted and joined. rooms/{coupleId} itself holds
// { members: [uidA, uidB] } and is immutable after creation.
//
// meta/notifications (feedReadAt, spaceVisitedAt, prefs) is personal read/UI
// state and stays under users/{uid}/ in both modes.
//
// Loop prevention: `lastSynced` holds the JSON of every doc as we last saw it
// (locally written or remotely received). Local pushes and remote snapshots both
// diff against it, so own writes echoed back by onSnapshot are ignored.

let unsubscribers = []
let debounceTimer = null
let revisions = null
// Bumped on every stop/retarget: a write queued for the previous server
// must never commit into the next one.
let syncGeneration = 0
let applyingRemote = false
let activeUid = null
let activePartnerUid = null
let activeTarget = null

const lastSynced = {
  threads: new Map(),
  turns: new Map(),
  memory: null,
  config: null,
  play: null,
  quests: null,
  digest: null,
  exchange: null,
  capsules: null,
  notif: null,
}

function resetLastSynced() {
  lastSynced.threads = new Map()
  lastSynced.turns = new Map()
  lastSynced.memory = null
  lastSynced.config = null
  lastSynced.play = null
  lastSynced.exchange = null
  lastSynced.capsules = null
  lastSynced.notif = null
}

// Firestore rejects undefined values; round-tripping through JSON drops them and
// matches exactly what we store in lastSynced for diffing.
function cleanForWrite(obj) {
  return JSON.parse(JSON.stringify(obj))
}

// blob: object URLs are local-only (demo mode never syncs, and a failed upload
// should never reach Firestore); strip them so a blob can never be persisted.
function sanitizeTurn(t) {
  if (t.mediaUrl && typeof t.mediaUrl === 'string' && t.mediaUrl.startsWith('blob:')) {
    const { mediaUrl, filename, mediaType, ...rest } = t
    return rest
  }
  return t
}

// Deterministic room id for a pair of accounts — both sides compute the same
// id without a round trip.
export function coupleIdFor(uidA, uidB) {
  return [uidA, uidB].sort().join('_')
}

// Authentication can become ready even when hydration failed. Don't accept
// a share until the destination also has a live write subscription.
export function isSyncedWorkspace(uid, contactUid) {
  return Boolean(uid) && activeUid === uid && activePartnerUid === contactUid
    && unsubscribers.length > 0 && !applyingRemote
}

export async function sendSharedGesture(type) {
  const { status, user } = useAuthStore.getState()
  if (status === 'demo') {
    useBridgeStore.getState().sendNudge(type)
    return useBridgeStore.getState().play.nudges[0]?.id
  }
  if (!user?.uid || activeUid !== user.uid || !activePartnerUid
      || getSelectedContactUid(user.uid) !== activePartnerUid) throw new Error('Shared space is unavailable')

  const target = refs(activeUid, activePartnerUid).play
  const gesture = {
    id: crypto.randomUUID(), from: activeUid, to: activePartnerUid,
    type, createdAt: new Date().toISOString(),
  }
  await runTransaction(db, async (transaction) => {
    const existing = (await transaction.get(target)).data()?.nudges || []
    transaction.set(target, { nudges: [gesture, ...existing].slice(0, 10) }, { merge: true })
  })
  return gesture.id
}

export async function markSharedGestureSeen(id) {
  const { status, user } = useAuthStore.getState()
  const seenAt = new Date().toISOString()
  const seenBy = (nudges, recipientId) => {
    const index = nudges.findIndex((gesture) => gesture.id === id && gesture.to === recipientId && !gesture.seenAt)
    if (index < 0) return null
    return nudges.map((gesture, position) => position === index ? { ...gesture, seenAt } : gesture)
  }

  if (status === 'demo') {
    const { play, currentUserId } = useBridgeStore.getState()
    const nudges = seenBy(play.nudges || [], currentUserId)
    if (nudges) useBridgeStore.setState({ play: { ...play, nudges } })
    return
  }
  if (!user?.uid || activeUid !== user.uid || !activePartnerUid
      || getSelectedContactUid(user.uid) !== activePartnerUid) return

  const target = refs(activeUid, activePartnerUid).play
  await runTransaction(db, async (transaction) => {
    const existing = (await transaction.get(target)).data()?.nudges || []
    const nudges = seenBy(existing, user.uid)
    if (nudges) transaction.set(target, { nudges }, { merge: true })
  })
}

function refs(uid, partnerUid) {
  if (partnerUid) {
    const roomId = coupleIdFor(uid, partnerUid)
    return {
      target: `rooms/${roomId}`,
      roomId,
      roomDoc: doc(db, 'rooms', roomId),
      threads: collection(db, 'rooms', roomId, 'threads'),
      turns: collection(db, 'rooms', roomId, 'turns'),
      memory: doc(db, 'rooms', roomId, 'meta', 'memory'),
      config: doc(db, 'rooms', roomId, 'meta', 'config'),
      play: doc(db, 'rooms', roomId, 'meta', 'play'),
      exchange: doc(db, 'rooms', roomId, 'meta', 'exchange'),
      capsules: doc(db, 'rooms', roomId, 'meta', 'capsules'),
      quests: doc(db, 'rooms', roomId, 'meta', 'quests'),
      digest: doc(db, 'rooms', roomId, 'meta', 'digest'),
      receipts: collection(db, 'rooms', roomId, 'turnReceipts'),
      // Personal read/notification state stays in the user's own tree.
      notif: doc(db, 'users', uid, 'meta', 'notifications'),
    }
  }
  return {
    target: `users/${uid}`,
    roomId: null,
    roomDoc: null,
    threads: collection(db, 'users', uid, 'threads'),
    turns: collection(db, 'users', uid, 'turns'),
    memory: doc(db, 'users', uid, 'meta', 'memory'),
    config: doc(db, 'users', uid, 'meta', 'config'),
    play: doc(db, 'users', uid, 'meta', 'play'),
    exchange: doc(db, 'users', uid, 'meta', 'exchange'),
    capsules: doc(db, 'users', uid, 'meta', 'capsules'),
    quests: doc(db, 'users', uid, 'meta', 'quests'),
    digest: doc(db, 'users', uid, 'meta', 'digest'),
    notif: doc(db, 'users', uid, 'meta', 'notifications'),
  }
}

// Self-heal: a signed-in workspace must only ever contain the account owner
// and (when linked) the ACTIVE contact. Old configs can carry seed people,
// stale ex-partners, or another relationship's participants after link
// churn. Rebuild from the profile and persist the corrected config doc
// immediately — a debounced write would let stale snapshots re-introduce
// the wrong people before it lands.
function workspaceParticipants(uid, partnerUid, current = [], ownFallback = 'Me') {
  const { profile, contactIdentities } = useAuthStore.getState()
  const existing = (id) => current.find((person) => person?.id === id)?.name
  const ownName = profileDisplayName(profile, existing(uid) || ownFallback)
  const participant = (id, name) => ({ id, name, initial: name.charAt(0).toUpperCase() })
  if (!partnerUid) return [participant(uid, ownName)]

  const partner = linkedContacts(profile, contactIdentities).find((link) => link.uid === partnerUid)
  // The other person's config may already contain their latest name. Do not
  // replace it with an old link snapshot while the identity lookup loads.
  const configName = existing(partnerUid)
  const partnerName = contactIdentities[partnerUid]?.name
    || (configName && configName !== 'Partner' ? configName : partner?.name)
    || 'Partner'
  return [participant(uid, ownName), participant(partnerUid, partnerName)]
}

export function repairParticipants(uid) {
  const selectedUid = getSelectedContactUid(uid)
  // A workspace switch can change the selection before its data is loaded.
  if (activeUid !== uid || activePartnerUid !== selectedUid) return

  const state = useBridgeStore.getState()
  const participants = workspaceParticipants(uid, selectedUid, state.participants)
  const samePeople = participants.length === state.participants.length && participants.every((person) =>
    state.participants.some((old) => old?.id === person.id && old.name === person.name && old.initial === person.initial),
  )
  if (samePeople) {
    if (state.currentUserId !== uid) useBridgeStore.setState({ currentUserId: uid })
    return
  }

  useBridgeStore.setState({ participants, currentUserId: uid })
  setDoc(refs(uid, selectedUid).config, { participants }, { merge: true })
    .catch((err) => console.warn('[firestoreSync] participant repair write failed', err))
}

function memoryOf(s) {
  return { sharedNotes: s.sharedNotes, learnings: s.learnings, frameworks: s.frameworks, facts: s.memoryFacts, profiles: s.profiles, outcomes: s.outcomes }
}

function configOf(s) {
  return { spaces: s.spaces, conversationName: s.conversationName, participants: s.participants }
}

function exchangeOf(s) {
  return {
    tokenBalances: s.tokenBalances,
    exchanges: s.exchanges,
    exchangeSuggestions: s.exchangeSuggestions,
    lastAllowanceWeek: s.lastAllowanceWeek,
    declineAllowance: s.declineAllowance,
  }
}

function notifOf(s) {
  return {
    feedReadAt: s.notifState.feedReadAt,
    spaceVisitedAt: s.notifState.spaceVisitedAt,
    threadReadAt: s.notifState.threadReadAt || {},
    activityReadAt: s.notifState.activityReadAt || {},
    prefs: s.notifPrefs,
  }
}

// In-app chimes for activity that arrives over the remote listeners
// (initial hydration never reaches these — the baseline diff suppresses it).
function playFor(kind) {
  playNotifSound(useBridgeStore.getState().notifPrefs[kind])
}

function soundForRemoteTurns(upserts) {
  const me = useBridgeStore.getState().currentUserId
  if (upserts.some((t) => t.user && t.user !== me)) playFor('message')
}

function soundForRemoteExchange(after, before) {
  const { currentUserId, participants } = useBridgeStore.getState()
  const beforeById = new Map((before || []).map((e) => [e.id, e]))
  for (const ex of after || []) {
    const prev = beforeById.get(ex.id)
    if ((prev?.status !== ex.status || prev?.revision !== ex.revision) && exchangeEvent(ex, participants)?.to === currentUserId) {
      playFor('exchange')
      return
    }
  }
}

function soundForRemoteCapsules(after, before) {
  const me = useBridgeStore.getState().currentUserId
  const beforeIds = new Set((before || []).map((c) => c.id))
  if ((after || []).some((c) => !beforeIds.has(c.id) && c.toId === me)) playFor('capsule')
}

function soundForRemotePlay(after, before) {
  const { currentUserId, participants } = useBridgeStore.getState()
  const beforeIds = new Set([...(before?.nudges || []), ...playEvents(before, participants)].map((item) => item.id))
  const events = [...(after?.nudges || []), ...playEvents(after, participants)]
  if (events.some((item) => !beforeIds.has(item.id) && item.to === currentUserId)) playFor('nudge')
}

function playWithoutGestures(play) {
  const content = { ...play }
  delete content.nudges
  return content
}

function nameFromEmail(email) {
  const prefix = (email || '').split('@')[0] || 'Me'
  return prefix.charAt(0).toUpperCase() + prefix.slice(1)
}

export async function startSync(uid, email, partnerUid = null) {
  stopSync()
  const generation = syncGeneration
  // Hard server reset (Discord model): the previous workspace's content is
  // wiped from memory BEFORE the new server's refs go live, so no write can
  // ever carry one relationship's data into another's.
  useBridgeStore.getState().hydrateFromRemote({ threads: [], turns: [], memory: null, config: null, asUserId: uid })
  useBridgeStore.setState({ participants: [], spaces: seedSpaces })
  activeUid = uid
  activePartnerUid = partnerUid
  const r = refs(uid, partnerUid)
  activeTarget = r.target

  if (r.roomId) {
    // First linker creates the room doc; the member list is immutable and
    // gates every rule below it. Both sides compute the same sorted list, so
    // a simultaneous create writes identical content.
    const roomSnap = await getDoc(r.roomDoc)
    if (generation !== syncGeneration) return
    if (!roomSnap.exists()) {
      await setDoc(r.roomDoc, {
        members: [uid, partnerUid].sort(),
        createdAt: serverTimestamp(),
      })
    }
  }

  const [threadsSnap, turnsSnap, memorySnap, configSnap, playSnap, exchangeSnap, capsulesSnap, questsSnap, digestSnap, notifSnap, writerSnap] = await Promise.all([
    getDocs(r.threads),
    getDocs(r.turns),
    getDoc(r.memory),
    getDoc(r.config),
    getDoc(r.play),
    getDoc(r.exchange),
    getDoc(r.capsules),
    getDoc(r.quests),
    getDoc(r.digest),
    getDoc(r.notif),
    partnerUid && getDoc(doc(db,'aiViews',uid,'links',partnerUid)).catch(()=>null),
  ])
  if (generation !== syncGeneration) return

  if (!configSnap.exists()) {
    // Brand-new workspace: default spaces and frameworks. In a room, both
    // partners are participants from the start.
    const participants = workspaceParticipants(uid, partnerUid, [], nameFromEmail(email))
    const config = {
      spaces: seedSpaces,
      conversationName: 'staie',
      participants,
    }
    const memory = { sharedNotes: [], learnings: [], frameworks: seedFrameworks }
    useBridgeStore.getState().hydrateFromRemote({ threads: [], turns: [], memory, config, asUserId: uid })
    await setDoc(r.config, cleanForWrite(config))
    await setDoc(r.memory, cleanForWrite(memory))
    if (generation !== syncGeneration) return
  } else {
    useBridgeStore.getState().hydrateFromRemote({
      threads: threadsSnap.docs.map((d) => d.data()),
      turns: turnsSnap.docs.map((d) => d.data()),
      memory: memorySnap.exists() ? memorySnap.data() : null,
      config: configSnap.data(),
      asUserId: uid,
    })
  }

  // Register what the store now holds as the baseline for future diffs.
  const s = useBridgeStore.getState()
  if (playSnap.exists()) {
    useBridgeStore.getState().applyRemoteMeta({ play: playSnap.data() })
  }
  if (questsSnap.exists()) {
    useBridgeStore.getState().applyRemoteMeta({ quests: questsSnap.data() })
  }
  if (digestSnap.exists()) {
    useBridgeStore.getState().applyRemoteMeta({ digest: digestSnap.data() })
  }
  if (exchangeSnap.exists()) {
    useBridgeStore.getState().applyRemoteMeta({ exchange: exchangeSnap.data() })
  }
  if (capsulesSnap.exists()) {
    useBridgeStore.getState().applyRemoteMeta({ capsules: capsulesSnap.data() })
  }
  if (notifSnap.exists()) {
    useBridgeStore.getState().applyRemoteMeta({ notif: notifSnap.data() })
  }
  for (const t of s.threads) lastSynced.threads.set(t.id, JSON.stringify(t))
  for (const t of s.turns) lastSynced.turns.set(t.id, JSON.stringify(sanitizeTurn(t)))
  lastSynced.memory = JSON.stringify(memoryOf(s))
  lastSynced.config = JSON.stringify(configOf(s))
  lastSynced.play = playSnap.exists() ? JSON.stringify(playSnap.data()) : null
  lastSynced.quests = questsSnap.exists() ? JSON.stringify(questsSnap.data()) : null
  lastSynced.digest = digestSnap.exists() ? JSON.stringify(digestSnap.data()) : null
  lastSynced.exchange = exchangeSnap.exists() ? JSON.stringify(exchangeSnap.data()) : null
  lastSynced.capsules = capsulesSnap.exists() ? JSON.stringify(capsulesSnap.data()) : null
  lastSynced.notif = notifSnap.exists() ? JSON.stringify(notifSnap.data()) : null

  if (partnerUid) {
    const configure = view => {
      if (generation !== syncGeneration) return
      const managed=useBridgeStore.getState().managedReminders
      if (view?.initiative ? managed?.uid!==uid || managed?.contactUid!==partnerUid : managed)
        useBridgeStore.setState({managedReminders:view?.initiative ? {uid,contactUid:partnerUid}:null})
      const prior = useBridgeStore.getState().experienceSession
      if (!view?.experiences && !prior && exchangeSnap.data()?.protocol !== 1) return
      const assistanceKey = JSON.stringify([view?.scopeRevision,view?.memoryRevision,view?.engine])
      if (prior && prior.generation === view?.generation) {
        if (prior.assistanceKey !== assistanceKey)
          useBridgeStore.setState({experienceSession:{...prior,assistanceKey,engine:!!view?.engine}})
        return
      }
      const session = {uid,contactUid:partnerUid,generation:view?.generation,assistanceKey,engine:!!view?.engine}
      useBridgeStore.setState({experienceSession:session})
      void sendCommand(session,'sync')
    }
    configure(writerSnap?.data())
    if (!writerSnap?.data()?.experiences) {
      const link=useAuthStore.getState().profile?.links?.find(l=>l.uid===partnerUid)
      if (link) void initializeExperience(uid,link)
    }
    unsubscribers.push(onSnapshot(doc(db,'aiViews',uid,'links',partnerUid), snap => configure(snap.data()), () => {}))
    revisions = startRevisions(uid,partnerUid,writerSnap?.data(),async id=>{
      const current = await getDoc(doc(r.turns,id)).catch(()=>null)
      if (!current || generation !== syncGeneration) return
      applyingRemote = true
      try {
        if (current.exists()) lastSynced.turns.set(id,JSON.stringify(current.data()))
        else lastSynced.turns.delete(id)
        useBridgeStore.getState().applyRemoteTurns(current.exists() ? [current.data()] : [], current.exists() ? [] : [id])
      } finally { applyingRemote = false }
    })
    unsubscribers.push(revisions.stop)
  }
  startPushSubscription(uid)
  startRemoteListeners(uid)
}

function startPushSubscription(uid) {
  unsubscribers.push(
    useBridgeStore.subscribe((state,previous) => {
      if (applyingRemote) return
      revisions?.capture(state,previous)
      const gen = syncGeneration
      clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => {
        if (gen !== syncGeneration) return
        pushLocalChanges(uid, gen)
      }, 400)
    })
  )
}

async function pushLocalChanges(uid, gen) {
  if (applyingRemote || activeUid !== uid) return
  if (gen != null && gen !== syncGeneration) return
  const s = useBridgeStore.getState()
  const r = refs(uid, activePartnerUid)
  const batch = writeBatch(db)
  let writes = 0

  const diffCollection = (items, registry, refFor, sanitize) => {
    const currentIds = new Set()
    for (const item of items) {
      currentIds.add(item.id)
      const clean = cleanForWrite(sanitize(item))
      const json = JSON.stringify(clean)
      if (registry.get(item.id) !== json) {
        if (registry === lastSynced.turns && (clean.authority || revisions?.managed(item.id))) {
          const prior = JSON.parse(registry.get(item.id) || '{}')
          const patch = {}
          for (const field of ['reactions','comments']) {
            if (prior[field] != null && JSON.stringify(clean[field]) !== JSON.stringify(prior[field])) patch[field] = clean[field]
          }
          if (!Object.keys(patch).length) continue
          batch.update(refFor(item.id),patch)
        } else batch.set(refFor(item.id), clean)
        registry.set(item.id, json)
        writes += 1
      }
    }
    for (const id of [...registry.keys()]) {
      if (!currentIds.has(id)) {
        if (registry === lastSynced.turns && (revisions?.managed(id) || JSON.parse(registry.get(id)).authority)) continue
        batch.delete(refFor(id))
        registry.delete(id)
        writes += 1
      }
    }
  }

  diffCollection(s.threads, lastSynced.threads, (id) => doc(r.threads, id), (t) => t)
  diffCollection(s.turns, lastSynced.turns, (id) => doc(r.turns, id), sanitizeTurn)

  const memory = memoryOf(s)
  const memoryJson = JSON.stringify(cleanForWrite(memory))
  if (lastSynced.memory !== memoryJson) {
    batch.set(r.memory, cleanForWrite(memory))
    lastSynced.memory = memoryJson
    writes += 1
  }

  const config = configOf(s)
  const configJson = JSON.stringify(cleanForWrite(config))
  if (lastSynced.config !== configJson) {
    batch.set(r.config, cleanForWrite(config))
    lastSynced.config = configJson
    writes += 1
  }

  const play = cleanForWrite(playWithoutGestures(s.play))
  const savedPlay = JSON.parse(lastSynced.play || '{}')
  if (!s.experienceSession && JSON.stringify(playWithoutGestures(savedPlay)) !== JSON.stringify(play)) {
    // Gesture sends merge their own field, so game changes cannot overwrite them.
    batch.set(r.play, play, { mergeFields: Object.keys(play) })
    lastSynced.play = JSON.stringify({ ...play, nudges: savedPlay.nudges || [] })
    writes += 1
  }

  const exchange = cleanForWrite(exchangeOf(s))
  const exchangeJson = JSON.stringify(exchange)
  if (!s.experienceSession && lastSynced.exchange !== exchangeJson) {
    batch.set(r.exchange, exchange)
    lastSynced.exchange = exchangeJson
    writes += 1
  }

  const capsules = cleanForWrite({ capsules: s.capsules })
  const capsulesJson = JSON.stringify(capsules)
  if (!s.experienceSession && lastSynced.capsules !== capsulesJson) {
    batch.set(r.capsules, capsules)
    lastSynced.capsules = capsulesJson
    writes += 1
  }

  const quests = cleanForWrite(s.quests || { week: null, items: [] })
  const questsJson = JSON.stringify(quests)
  if (!s.experienceSession && lastSynced.quests !== questsJson) {
    batch.set(r.quests, quests)
    lastSynced.quests = questsJson
    writes += 1
  }

  const digest = cleanForWrite(s.digest || {})
  const digestJson = JSON.stringify(digest)
  if (lastSynced.digest !== digestJson) {
    batch.set(r.digest, digest)
    lastSynced.digest = digestJson
    writes += 1
  }

  const notif = cleanForWrite(notifOf(s))
  const notifJson = JSON.stringify(notif)
  if (lastSynced.notif !== notifJson) {
    batch.set(r.notif, notif, { merge: true })
    lastSynced.notif = notifJson
    writes += 1
  }

  if (writes > 0) {
    if (gen != null && gen !== syncGeneration) return // server switched mid-push
    try {
      await batch.commit()
    } catch (err) {
      console.error('[firestoreSync] push failed', err)
    }
  }
}

function startRemoteListeners(uid) {
  const r = refs(uid, activePartnerUid)
  const receiptSync = r.receipts && startReceiptSync(r.receipts, uid, activePartnerUid, (turnReceipts) => {
    applyingRemote = true
    useBridgeStore.getState().applyRemoteMeta({ turnReceipts })
    applyingRemote = false
  })
  if (receiptSync) unsubscribers.push(receiptSync.stop)

  const listenCollection = (ref, registry, apply, onConfirmed) => {
    let serverBaseline = false
    unsubscribers.push(
      onSnapshot(
        ref,
        { includeMetadataChanges: Boolean(onConfirmed) },
        (snap) => {
          const upserts = []
          const deleted = []
          for (const change of snap.docChanges()) {
            const id = change.doc.id
            if (change.type === 'removed') {
              if (registry === lastSynced.turns) revisions?.removed(id)
              if (registry.has(id)) {
                registry.delete(id)
                deleted.push(id)
              }
            } else {
              const data = change.doc.data()
              if (registry === lastSynced.turns && revisions?.obsolete(data)) continue
              const json = JSON.stringify(data)
              if (registry.get(id) !== json) {
                registry.set(id, json)
                upserts.push(data)
              }
            }
          }
          if (upserts.length > 0 || deleted.length > 0) {
            applyingRemote = true
            apply(upserts, deleted)
            applyingRemote = false
          }
          if (onConfirmed) {
            if (snap.metadata.fromCache) {
              serverBaseline = false
            } else {
              const initial = !serverBaseline
              const confirmed = serverBaseline
                ? snap.docChanges({ includeMetadataChanges: true }).filter((change) => change.type !== 'removed').map((change) => change.doc)
                : snap.docs
              serverBaseline = true
              onConfirmed(confirmed.filter((row) => !row.metadata.hasPendingWrites).map((row) => ({ ...row.data(), id: row.id })), initial)
            }
          }
        },
        (err) => console.error('[firestoreSync] listener error', err)
      )
    )
  }

  listenCollection(r.threads, lastSynced.threads, (upserts, deleted) =>
    useBridgeStore.getState().applyRemoteThreads(upserts, deleted)
  )
  listenCollection(r.turns, lastSynced.turns, (upserts, deleted) => {
    soundForRemoteTurns(upserts)
    useBridgeStore.getState().applyRemoteTurns(upserts, deleted)
    import('./mediaPrefs')
      .then((m) => m.maybePrefetchMedia(upserts))
      .catch(() => {})
  }, receiptSync?.confirmDelivered)

  const listenDoc = (ref, key, pick) => {
    unsubscribers.push(
      onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) return
          const data = snap.data()
          const json = JSON.stringify(data)
          if (lastSynced[key] === json) return
          const prev = lastSynced[key] ? JSON.parse(lastSynced[key]) : null
          lastSynced[key] = json
          applyingRemote = true
          useBridgeStore.getState().applyRemoteMeta(pick(data, prev))
          applyingRemote = false
          // Remote snapshots can land after the weekly top-up ran and stomp
          // it (balances showed 3, then snapped back to the stale remote
          // value). Re-apply — it dedupes by week key, so this is a no-op
          // once the remote doc is current.
          if (key === 'exchange') {
            useBridgeStore.getState().ensureWeeklyAllowance()
          }
          // A stale config snapshot must never resurrect foreign participants.
          if (key === 'config') {
            repairParticipants(uid)
          }
        },
        (err) => console.error('[firestoreSync] listener error', err)
      )
    )
  }

  listenDoc(r.memory, 'memory', (data) => ({ memory: data }))
  listenDoc(r.config, 'config', (data) => ({ config: data }))
  listenDoc(r.play, 'play', (data, prev) => {
    soundForRemotePlay(data, prev)
    if (JSON.stringify(playWithoutGestures(data)) === JSON.stringify(playWithoutGestures(prev))) {
      return { gestures: data.nudges || [] }
    }
    return { play: data }
  })
  listenDoc(r.exchange, 'exchange', (data, prev) => {
    soundForRemoteExchange(data.exchanges, prev?.exchanges)
    return { exchange: data }
  })
  listenDoc(r.quests, 'quests', (data) => ({ quests: data }))
  listenDoc(r.digest, 'digest', (data) => ({ digest: data }))
  listenDoc(r.capsules, 'capsules', (data, prev) => {
    soundForRemoteCapsules(data.capsules, prev?.capsules)
    return { capsules: data }
  })
  listenDoc(r.notif, 'notif', (data) => ({ notif: data }))
}

export function stopSync() {
  syncGeneration += 1
  clearTimeout(debounceTimer)
  debounceTimer = null
  for (const unsub of unsubscribers) unsub()
  unsubscribers = []
  revisions = null
  applyingRemote = false
  activeUid = null
  activePartnerUid = null
  activeTarget = null
  resetLastSynced()
}

// Restarts sync only when the link state actually changed the target tree
// (solo users/{uid} ↔ shared rooms/{coupleId}). Called when the profile's
// partnerUid resolves or changes (link/unlink).
export async function ensureSyncTarget(uid, email, partnerUid) {
  const target = refs(uid, partnerUid).target
  if (target === activeTarget) return
  // The app shows its loading screen while the new server hydrates, so the
  // old workspace is neither visible nor interactive during the switch.
  useAuthStore.setState({ dataStatus: 'loading' })
  const startup = startSync(uid, email, partnerUid)
  const generation = syncGeneration
  try {
    await startup
  } finally {
    if (generation === syncGeneration) useAuthStore.setState({ dataStatus: 'ready' })
  }
}
