// MARK: - Ordinary authored operations
// Runs before the legacy diff debounce. No model, risk grant, draft, or
// conversation UI participates. Only sent changes enter this local journal.
import { openDB } from 'idb'
import { doc, onSnapshot } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, db, firebaseApp } from '../firebase'

const commit = httpsCallable(getFunctions(firebaseApp,'europe-west1'),'commitAuthoredRevision')
const displayFields = ['time','dateLabel','senderTimeZone','senderUtcOffsetMinutes','mediaUrl','mediaType',
  'storagePath','filename','durationSeconds','peaks','promptSource']
const lifetime = 86400000
// Synchronous store notification only. This flag is never persisted in the
// shared turn or exposed to the contact.
let assistedInput=false
export function assistedSend(value,send) {
  assistedInput=value
  try { return send() } finally { assistedInput=false }
}
const pendingVoice = new Set()
export const serverVoice = id => pendingVoice.has(id)

async function journal() {
  return openDB('staie-authored',1,{upgrade(database) {
    const store = database.createObjectStore('operations',{keyPath:'operationId'})
    store.createIndex('pair','pair')
  }})
}

export function startRevisions(uid,contactUid,initial,refresh) {
  const pair = JSON.stringify([uid,contactUid])
  const revisions = new Map()
  const queue = []
  const deadlines = new Map()
  let closed = false, draining = false, timer, generation, prepared
  const valid = () => !closed && auth.currentUser?.uid === uid
  function remember(op,until) {
    deadlines.set(op.operationId,until)
    queue.push(op)
    revisions.set(op.turnId,op.expected+1)
  }

  async function restore() {
    const store = await journal().catch(()=>null)
    if (!store) return null
    const entries = await store.getAllFromIndex('operations','pair',pair)
    for (const row of entries.sort((a,b)=>a.order-b.order)) {
      if (!valid()) break
      if (row.operation.generation !== generation || row.until <= Date.now()) await store.delete('operations',row.operationId)
      else remember(row.operation,row.until)
    }
    // New changes may arrive while the journal opens after a reload.
    queue.sort((a,b)=>(deadlines.get(a.operationId)-deadlines.get(b.operationId)))
    for (const op of queue) revisions.set(op.turnId,op.expected+1)
    return store
  }

  function configure(view) {
    if (!view?.writer || generation || !valid()) return
    generation = view.generation
    prepared = restore().catch(()=>null)
    prepared.then(drain)
  }
  configure(initial)
  const stop = onSnapshot(doc(db,'aiViews',uid,'links',contactUid),snap=>{
    if (snap.metadata.fromCache) return
    const view = snap.data()
    if (generation && view?.generation !== generation) {
      closed = true
      prepared.then(store=>Promise.all(queue.map(op=>store?.delete('operations',op.operationId)))).catch(()=>{})
      return
    }
    configure(view)
  },()=>{})

  async function drain() {
    if (draining || !valid() || !prepared) return
    draining = true
    try {
      const store = await prepared
      while (valid() && queue.length) {
        await prepared
        if (!valid()) break
        const op = queue[0]
        const expired = deadlines.get(op.operationId) <= Date.now()
        try {
          if (expired) throw new Error('Operation expired')
          const {data} = await commit(op)
          if (data?.revision !== op.expected+1) throw new Error('Unconfirmed operation')
        } catch (error) {
          if (!expired && !['functions/permission-denied','functions/failed-precondition','functions/invalid-argument'].includes(error.code)) {
            if (valid()) timer = setTimeout(drain,3000)
            return
          }
          // No downgrade to an unsigned overwrite on conflict or unlink.
          revisions.delete(op.turnId)
          if (valid()) refresh(op.turnId)
        }
        queue.shift()
        deadlines.delete(op.operationId)
        pendingVoice.delete(op.turnId)
        await store?.delete('operations',op.operationId).catch(()=>{})
      }
    } finally { draining = false }
  }

  let order = Date.now()*1000
  function append(change) {
    const op = {version:1,operationId:crypto.randomUUID(),generation,contactUid,...change}
    const row = {pair,operationId:op.operationId,operation:op,order:++order,until:Date.now()+lifetime}
    remember(op,row.until)
    prepared = prepared.then(async store=>{
      await store?.put('operations',row).catch(()=>{})
      return store
    })
    prepared.then(drain)
  }

  function capture(state,previous) {
    if (!valid() || !generation || state.turns === previous.turns) return
    const old = new Map(previous.turns.map(turn=>[turn.id,turn]))
    const change = (turn,before)=>{
      if (turn.user !== uid || turn.private || (turn.visibility && turn.visibility !== 'shared')) return
      const turnId = turn.id
      const threadId = turn.threadId
      const expected = revisions.get(turnId) ?? before?.authority?.revision ?? 0
      if (before && !expected) return // legacy messages remain ordinary
      if (before?.authority && before.authority.generation !== generation) return
      const type = !before ? 'create' : before.threadId !== threadId ? 'move'
        : before.text !== turn.text || before.versions?.length !== turn.versions?.length ? 'edit' : null
      if (!type) return
      const op = {type,turnId,threadId,expected}
      if (type !== 'edit') {
        const thread = state.threads.find(t=>t.id===threadId)
        if (thread) op.starter = {name:thread.name || 'New conversation',spaceId:thread.spaceId}
      }
      if (type === 'move') op.previousThreadId = before.threadId
      else op.text = turn.text
      if (type === 'edit' && ['surface-edit','meaning-edit'].includes(turn.editType)) op.editType = turn.editType
      if (type === 'create') {
        if (assistedInput) op.assisted=true
        op.kind = turn.kind || 'text'
        op.replyToId = turn.replyToId ?? null
        op.display = Object.fromEntries(displayFields.filter(k=>turn[k]!=null).map(k=>[k,turn[k]]))
        if (op.kind === 'voice') {
          pendingVoice.add(turnId)
          op.localTranscript = turn.text !== '[Voice note]'
          op.text = '[Voice note]'
        }
      }
      append(op)
      if (op.localTranscript) append({type:'edit',turnId,threadId,expected:1,text:turn.text})
    }
    for (const turn of state.turns) {
      const before = old.get(turn.id)
      old.delete(turn.id)
      if (turn !== before) change(turn,before)
    }
    for (const turn of old.values()) {
      const expected = revisions.get(turn.id) ?? turn.authority?.revision
      if (turn.user === uid && expected && (!turn.authority || turn.authority.generation === generation))
        append({type:'delete',turnId:turn.id,threadId:turn.threadId,expected})
    }
  }

  window.addEventListener('online',drain)
  return {
    capture,
    managed:id=>revisions.has(id),
    obsolete(turn) {
      const pending = revisions.get(turn.id)
      if (!pending) return false
      if ((turn.authority?.revision || 0) < pending) return true
      revisions.delete(turn.id)
      return false
    },
    removed:id=>revisions.delete(id),
    stop() {
      closed = true
      stop()
      clearTimeout(timer)
      window.removeEventListener('online',drain)
      for (const op of queue) pendingVoice.delete(op.turnId)
    },
  }
}
