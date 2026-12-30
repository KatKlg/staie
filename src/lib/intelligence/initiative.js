import { getFunctions, httpsCallable } from 'firebase/functions'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db, firebaseApp } from '../firebase'
import { getSelectedContactUid } from '../workspaceSelection'

const functions=getFunctions(firebaseApp,'europe-west1')
const manage=httpsCallable(functions,'manageInitiative')
const controls=httpsCallable(functions,'intelligenceControls')

function current({uid,contactUid}) {
  if (auth.currentUser?.uid!==uid || getSelectedContactUid(uid)!==contactUid) throw new Error('Workspace changed')
}
export function watchPlans(owner,listener) {
  return onSnapshot(doc(db,'aiViews',owner.uid,'links',owner.contactUid),{includeMetadataChanges:true},
    snap=>listener(!snap.metadata.fromCache && snap.data()?.initiative ? snap.data():null),()=>listener(null))
}
export async function planAction(owner,action,fields={}) {
  current(owner)
  const {contactUid,generation}=owner
  const operation=['list','device','reveal','presented','declinedOffer','deferred','accepted'].includes(action)
    ? {}:{operationId:crypto.randomUUID()}
  const {data}=await manage({version:1,contactUid,generation,action,...operation,...fields})
  current(owner)
  return data
}
export async function saveOptions(owner,view,choices,settings) {
  current(owner)
  const {contactUid,generation}=owner
  const {data}=await controls({version:1,contactUid,generation,revision:view.revision,linkVersion:view.linkVersion,choices})
  current(owner)
  await planAction(owner,'settings',{controlRevision:data.scopeRevision,settings})
  if (choices.notifications) return bindDevice(owner)
  return true
}
export async function bindDevice(owner) {
  const {initiativeToken}=await import('../pushNotifications')
  const token=await initiativeToken(owner.uid)
  await planAction(owner,'device',{token})
  return !!token
}
export async function openNotice(uid,reference) {
  const {initiativeToken}=await import('../pushNotifications')
  const token=await initiativeToken(uid)
  if (auth.currentUser?.uid!==uid || !token) return
  const {data}=await manage({version:1,action:'open',reference,token})
  return auth.currentUser?.uid===uid && data.reference===reference ? data.contactUid : null
}
