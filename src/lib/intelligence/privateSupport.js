// MARK: - Owner-only support transport. Signals carry no model text.
import { doc, getDocFromServer, onSnapshot } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, db, firebaseApp } from '../firebase'

const backend = getFunctions(firebaseApp,'europe-west1')
const support = httpsCallable(backend,'privateSupport')
const assess = httpsCallable(backend,'assessDraft',{timeout:6500})
function scope({contactUid,settings,threadId}) {
  return {version:1,contactUid,threadId:threadId || null,generation:settings.generation,controlRevision:settings.scopeRevision}
}

export function watchSupport(view,notify) {
  const {uid,contactUid,threadId} = view
  const instance = crypto.randomUUID()
  return onSnapshot(doc(db,'aiSignals',uid,'links',contactUid,'riskSignals',threadId),{includeMetadataChanges:true},snap=>{
    const token = snap.data()?.token
    if (!token || snap.metadata.fromCache || snap.metadata.hasPendingWrites || auth.currentUser?.uid !== uid) return notify(null)
    const request = {...scope(view),token,instance}
    notify(async action=>{
      if (auth.currentUser?.uid !== uid) return null
      const {data} = await support({...request,action})
      return auth.currentUser?.uid === uid ? data : null
    })
  },()=>notify(null))
}

export async function draftSupport(view,draftRevision,current) {
  const {uid,contactUid,draft,replyId,settings} = view
  const allowed = async ()=>{
    if (!current() || auth.currentUser?.uid !== uid) return false
    const grant = (await getDocFromServer(doc(db,'aiViews',uid,'links',contactUid))).data()
    return current() && auth.currentUser?.uid === uid && grant?.generation === settings.generation
      && grant.scopeRevision === settings.scopeRevision && grant.effective.draftRisk && grant.effective.drafts
  }
  if (!await allowed()) return null
  const {data} = await assess({...scope(view),draft,draftRevision,replyToId:replyId || null})
  return data?.revision === draftRevision && await allowed() ? data.cue : null
}
