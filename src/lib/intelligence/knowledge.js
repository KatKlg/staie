import { getFunctions, httpsCallable } from 'firebase/functions'
import { doc, getDocFromServer } from 'firebase/firestore'
import { auth, db, firebaseApp } from '../firebase'

const manage = httpsCallable(getFunctions(firebaseApp,'europe-west1'),'manageKnowledge')

// No local cache of reviewed memories. Check account, contact generation
// and permission before dispatch and before rendering a delayed response.
export async function knowledgeAction(owner,settings,visibility,action,patch={}) {
  const {uid,contactUid}=owner
  const verify=async ()=>{
    if (auth.currentUser?.uid!==uid) throw new Error('Account changed')
    const view=(await getDocFromServer(doc(db,'aiViews',uid,'links',contactUid))).data()
    if (!view?.knowledge || view.generation!==settings.generation || view.scopeRevision!==settings.scopeRevision
      || !view.effective[visibility==='shared'?'sharedLearning':'learning'] || auth.currentUser?.uid!==uid)
      throw new Error('Memory unavailable')
    return view
  }
  const before=await verify()
  const {data}=await manage({version:1,contactUid,generation:settings.generation,
    controlRevision:settings.scopeRevision,visibility,action,...patch,
    ...(action!=='review' && {operationId:crypto.randomUUID()})})
  const after=await verify()
  if (action==='review' && before.memoryRevision!==after.memoryRevision) throw new Error('Memory changed')
  return data
}
