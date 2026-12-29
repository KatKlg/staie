// Active AI callers send only a named action and its explicit input. No client
// history, arbitrary payload, credentials, prompt or provider selection.
import { getFunctions, httpsCallable } from 'firebase/functions'
import { doc, getDocFromServer } from 'firebase/firestore'
import { auth, db, firebaseApp } from './firebase'
const functions = getFunctions(firebaseApp, 'europe-west1')
const activity = httpsCallable(functions, 'callAgent')
const transcribe = httpsCallable(functions, 'transcribeAudio')

async function scoped(uid, contactUid, purpose, send) {
  await auth.authStateReady()
  if (!uid || uid !== auth.currentUser?.uid || !contactUid) throw new Error('Assistance unavailable')
  const read = async () => (await getDocFromServer(doc(db,'aiViews',uid,'links',contactUid))).data()
  const view = await read()
  if (view?.version !== 1 || !view.effective[purpose]) throw new Error('Assistance unavailable')
  const { data } = await send({version:1,contactUid,generation:view.generation,controlRevision:view.scopeRevision})
  if ((await read())?.scopeRevision !== view.scopeRevision || auth.currentUser?.uid !== uid)
    throw new Error('Assistance expired')
  return data
}

const present = httpsCallable(functions, 'experiencePresentation')

export function callActivity(task, state, details) {
  const uid = state.currentUserId
  const peer = state.participants.find(p => p.id !== uid)
  const fields = task === 'teachMe' ? {topic:details} : details || {}
  return scoped(uid,peer?.id,'activities',scope => activity({...scope,task,...fields}))
}

export function recordExperience(state, ticket, stage) {
  const peer = state.participants.find(p=>p.id!==state.currentUserId)
  return scoped(state.currentUserId,peer?.id,'activities',scope=>present({...scope,stage,...ticket}))
}

export async function transcribeAudio(path, contactUid) {
  const uid = auth.currentUser?.uid
  if (!path?.startsWith(`users/${uid}/media/`)) return null
  const result = await scoped(uid,contactUid,'transcribe',scope => transcribe({...scope,file:path.split('/').at(-1)}))
  return result?.text || null
}

// Historical imports (Thought Lab, orchestrator) cannot select a generic model.
export async function callGemini() {
  throw new Error('This assistance operation is unavailable')
}
