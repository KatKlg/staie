import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, firebaseApp } from './firebase'
import { getSelectedContactUid } from './workspaceSelection'

const controls = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'intelligenceControls')
const actionCall = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'experienceAction')
const current = ({uid, contactUid}) => auth.currentUser?.uid === uid && getSelectedContactUid(uid) === contactUid

// Home may be the first surface opened. Resolve the generation without
// granting a single AI purpose or depending on the chat composer.
export async function initializeExperience(uid,link) {
  if (link.linkedAt && current({uid,contactUid:link.uid}))
    await controls({version:1,contactUid:link.uid,linkVersion:link.linkedAt}).catch(()=>{})
}

// Keep the same receipt key on transport retry. Only a room snapshot changes
// shared state. A late response cannot clear a different workspace's form.
export async function sendCommand(session, action, payload = {}) {
  const {contactUid, generation} = session
  const operationId = action === 'invite' ? payload.id : crypto.randomUUID()
  const request = {version:1, generation, contactUid, action, operationId, payload}
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!generation || !current(session)) return false
    try {
      const result = await actionCall(request)
      return current(session) && result.data.ok === true
    } catch (error) {
      if (!['functions/unavailable','functions/deadline-exceeded'].includes(error.code)) break
    }
  }
  return false
}
