// MARK: - Contact-bound Perspective transport. Never journal private input on device.
import { doc, getDocFromServer, onSnapshot } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, db, firebaseApp } from '../firebase'
import { getSelectedContactUid } from '../workspaceSelection'

const functions=getFunctions(firebaseApp,'europe-west1')
const invoke=httpsCallable(functions,'privatePerspective')
const controls=httpsCallable(functions,'intelligenceControls')
const projection=({uid,contactUid})=>doc(db,'aiViews',uid,'links',contactUid)
const stale=()=>new Error('Session changed')
const current=({uid,contactUid})=>auth.currentUser?.uid===uid && getSelectedContactUid(uid)===contactUid

export function watchPerspective(owner,receive) {
  const {contactUid,version}=owner
  const stop=onSnapshot(projection(owner),{includeMetadataChanges:true},snap=>{
    const view=snap.data()
    if (!current(owner)) return receive(null)
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return receive(null,true)
    receive(view?.linkVersion===version && view.perspective ? view:null)
  },()=>receive(null))
  if (current(owner)) controls({version:1,contactUid,linkVersion:version}).catch(()=>{})
  return stop
}

export async function changePrivateChoices(owner,view,choices) {
  if (!current(owner)) throw stale()
  const {contactUid,version}=owner
  const {generation,revision}=view
  await controls({version:1,contactUid,generation,revision,linkVersion:version,choices})
}

export async function privateRequest(owner,view,action,fields={}) {
  const {generation,scopeRevision}=view
  const verify=async()=>{
    if (!current(owner)) throw stale()
    const active=(await getDocFromServer(projection(owner))).data()
    if (!current(owner) || !active?.perspective || active.generation!==generation
      || active.scopeRevision!==scopeRevision || active.memoryRevision!==view.memoryRevision) throw stale()
  }
  await verify()
  const {data}=await invoke({version:1,contactUid:owner.contactUid,generation,
    controlRevision:scopeRevision,action,...fields})
  await verify()
  return data
}

// References for both entry points. No chat text or private conversation
// belongs in the URL, history state, notifications or the shared bridge.
export function reference(turn,view,guidance) {
  if (!view?.effective.conversation || !turn?.authority || turn.authority.generation!==view.generation
    || turn.private || turn.visibility && turn.visibility!=='shared'
    || !(turn.kind==='text' || turn.kind==='voice' && view.effective.transcripts && turn.authority.transcribed)) return null
  return {threadId:turn.threadId,messageId:String(turn.id),revision:turn.authority.revision,
    ...(guidance && {guidance})}
}
