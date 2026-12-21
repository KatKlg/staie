// Account settings: avatar, username change, email change with
// verification, password reset. All real writes; each returns/throws
// honestly so the UI can say exactly what happened.

import { deleteDoc, doc, getDoc, runTransaction, serverTimestamp, setDoc } from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { verifyBeforeUpdateEmail, sendPasswordResetEmail } from 'firebase/auth'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, db, storage, firebaseApp } from './firebase'
import { useAuthStore } from '../stores/useAuthStore'
import { profileRef, profileDisplayName, saveProfileFields, validateUsername } from './usernames'
import { compressImage } from './mediaUpload'

// Fixed path per user: the avatar overwrites itself, and the profile stores
// its current download URL.
export async function uploadAvatar(file) {
  const uid = useAuthStore.getState().user?.uid
  if (!uid) throw new Error('Not signed in')
  const compressed = await compressImage(file)
  const path = `users/${uid}/media/avatar.jpg`
  await uploadBytes(ref(storage, path), compressed, { contentType: 'image/jpeg' })
  const photoURL = await getDownloadURL(ref(storage, path))
  await saveProfileFields(uid, { photoURL, photoPath: path })
  useAuthStore.getState().setProfile({ ...(useAuthStore.getState().profile || {}), photoURL, photoPath: path })
  return photoURL
}

// Re-claim: reserve the new username and release the old one atomically, so
// nobody can squat it mid-swap. Contacts reference uids, so links survive.
export async function changeUsername(raw) {
  const uid = useAuthStore.getState().user?.uid
  if (!uid) throw new Error('Not signed in')
  const { username, valid, reason } = validateUsername(String(raw).replace(/^@+/, ''))
  if (!valid) throw new Error(reason)

  await runTransaction(db, async (tx) => {
    const ref = profileRef(uid)
    const profile = (await tx.get(ref)).data() || {}
    if (profile.username === username) return
    const newRef = doc(db, 'usernames', username)
    const existing = await tx.get(newRef)
    if (existing.exists() && existing.data().uid !== uid) {
      throw new Error('That username is taken.')
    }
    tx.set(newRef, { uid, displayName: profileDisplayName({ ...profile, username }) })
    if (profile.username && profile.username !== username) {
      tx.delete(doc(db, 'usernames', profile.username))
    }
    tx.set(
      ref,
      { username, updatedAt: serverTimestamp() },
      { merge: true }
    )
  })

  const authState = useAuthStore.getState()
  if (authState.user?.uid === uid) authState.setProfile({ ...authState.profile, username })
  return username
}

// Keep the name used by username lookup aligned with the private profile.
export async function changeDisplayName(raw) {
  const uid = useAuthStore.getState().user?.uid
  if (!uid) throw new Error('Not signed in')
  const displayName = raw.trim()
  if (!displayName) throw new Error('Enter a name.')

  await runTransaction(db, async (tx) => {
    const ref = profileRef(uid)
    const profile = (await tx.get(ref)).data()
    if (!profile?.username) throw new Error('Claim a username first.')
    const lookup = doc(db, 'usernames', profile.username)
    const registered = await tx.get(lookup)
    if (registered.exists() && registered.data().uid !== uid) throw new Error('This username belongs to another account.')
    tx.set(lookup, { uid, displayName }, { merge: true })
    tx.set(ref, { displayName, updatedAt: serverTimestamp() }, { merge: true })
  })

  const authState = useAuthStore.getState()
  if (authState.user?.uid === uid) authState.setProfile({ ...authState.profile, displayName })
  return displayName
}

// Firebase emails a verification link to the NEW address; the email flips
// only after they click it. Until then the account keeps the old one.
export async function requestEmailChange(newEmail) {
  const user = auth.currentUser
  if (!user) throw new Error('Not signed in')
  const email = (newEmail || '').trim()
  if (!email) throw new Error('Enter an email address.')
  await verifyBeforeUpdateEmail(user, email)
}

export async function sendPasswordReset() {
  const email = auth.currentUser?.email
  if (!email) throw new Error('No email on this account.')
  await sendPasswordResetEmail(auth, email)
}

// ---- Account deletion ----
// Soft delete: the server stamps the profile with a 15-day deadline and we
// sign out. Signing back in before the deadline reactivates; past it, the
// account is purged (daily job, or immediately on sign-in).

const functions = getFunctions(firebaseApp, 'europe-west1')

export async function fetchContactIdentity(contactUid, gesturePanel = false) {
  const { data } = await httpsCallable(functions, 'getContactAvatar')({ contactUid, gesturePanel })
  return { name: profileDisplayName(data), username: data?.username, photoURL: data?.photoURL,
    ...(gesturePanel && { gestureTicket:data?.gestureTicket }) }
}

export async function requestAccountDeletion() {
  const { data } = await httpsCallable(functions, 'requestAccountDeletion')({})
  return data.deletionAt
}

export async function reactivateAccount() {
  await httpsCallable(functions, 'reactivateAccount')({})
}

export async function purgeAccountNow() {
  await httpsCallable(functions, 'purgeAccount')({})
}

// ---- Restricted & blocked contacts ----
// Restricted: stays linked, but their messages don't push or chime.
// Blocked: unlinked and can't re-link; no pushes at all.

export async function setContactRestricted(contactUid, restricted) {
  const uid = useAuthStore.getState().user?.uid
  const profile = useAuthStore.getState().profile || {}
  if (!uid) return
  const current = Array.isArray(profile.restricted) ? profile.restricted : []
  const next = restricted
    ? [...new Set([...current, contactUid])]
    : current.filter((id) => id !== contactUid)
  await saveProfileFields(uid, { restricted: next })
  useAuthStore.getState().setProfile({ ...(useAuthStore.getState().profile || {}), restricted: next })
}

export async function blockContact(contactUid) {
  const uid = useAuthStore.getState().user?.uid
  const profile = useAuthStore.getState().profile || {}
  if (!uid) return
  const blocked = [...new Set([...(profile.blocked || []), contactUid])]
  await saveProfileFields(uid, { blocked })
  useAuthStore.getState().setProfile({ ...(useAuthStore.getState().profile || {}), blocked })
  // Blocking unlinks both sides (the unlink doc clears their side too).
  const { sendUnlinkRequest } = await import('./partnerLink')
  await sendUnlinkRequest(contactUid).catch(() => {})
}

export async function unblockContact(contactUid) {
  const uid = useAuthStore.getState().user?.uid
  const profile = useAuthStore.getState().profile || {}
  if (!uid) return
  const blocked = (profile.blocked || []).filter((id) => id !== contactUid)
  await saveProfileFields(uid, { blocked })
  useAuthStore.getState().setProfile({ ...(useAuthStore.getState().profile || {}), blocked })
}
