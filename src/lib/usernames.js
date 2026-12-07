// Username identity: every signed-in account claims one unique lowercase
// username, which is how partners find and link each other.
//
// Layout:
//   usernames/{username}        { uid, displayName }    — uniqueness + lookup
//   users/{uid}/meta/profile    { username, displayName, ... }

import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import { db } from './firebase'
import { useAuthStore } from '../stores/useAuthStore'

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/

export function profileDisplayName(profile, fallback = '') {
  const displayName = typeof profile?.displayName === 'string' ? profile.displayName.trim() : ''
  return displayName || (typeof profile?.username === 'string' ? profile.username : '') || fallback
}

export function validateUsername(raw) {
  const username = (raw || '').trim().toLowerCase()
  if (username.length < 3) return { username, valid: false, reason: 'At least 3 characters.' }
  if (username.length > 20) return { username, valid: false, reason: 'At most 20 characters.' }
  if (!USERNAME_PATTERN.test(username)) return { username, valid: false, reason: 'Only lowercase letters, numbers, and underscores.' }
  return { username, valid: true, reason: null }
}

export function profileRef(uid) {
  return doc(db, 'users', uid, 'meta', 'profile')
}

export async function fetchProfile(uid) {
  const snap = await getDoc(profileRef(uid))
  return snap.exists() ? snap.data() : null
}

export async function isUsernameAvailable(username) {
  const snap = await getDoc(doc(db, 'usernames', username))
  return !snap.exists()
}

export async function lookupUsername(username) {
  const snap = await getDoc(doc(db, 'usernames', username))
  return snap.exists() ? snap.data() : null
}

// Claim a username atomically: reserves usernames/{username} and stamps the
// own profile in the same transaction so the two can never disagree.
export async function claimUsername(raw, displayName) {
  const uid = useAuthStore.getState().user?.uid
  if (!uid) throw new Error('Not signed in')
  const { username, valid, reason } = validateUsername(raw)
  if (!valid) throw new Error(reason)

  const name = (displayName || '').trim() || username

  await runTransaction(db, async (tx) => {
    const usernameRef = doc(db, 'usernames', username)
    const existing = await tx.get(usernameRef)
    if (existing.exists() && existing.data().uid !== uid) {
      throw new Error('That username is taken.')
    }
    tx.set(usernameRef, { uid, displayName: name })
    tx.set(
      profileRef(uid),
      { username, displayName: name, updatedAt: serverTimestamp() },
      { merge: true }
    )
  })

  const profile = { ...(useAuthStore.getState().profile || {}), username, displayName: name }
  useAuthStore.getState().setProfile(profile)
  return profile
}

// Local cache write-through; Firestore stays the source of truth.
export async function saveProfileFields(uid, fields) {
  await setDoc(profileRef(uid), { ...fields, updatedAt: serverTimestamp() }, { merge: true })
}

// ---- Linked contacts (multi-relationship) ----
// profile.links: [{ uid, username, name, linkedAt }]
// profile.activeContactUid: which relationship's shared space is open.
// Legacy single-partner fields (partnerUid/partnerName/partnerUsername) are
// migrated on first read.

// Links as the app reads them, with legacy single-partner fields folded in.
export function profileLinks(profile) {
  if (!profile) return []
  if (Array.isArray(profile.links)) return profile.links
  if (profile.partnerUid) {
    return [{
      uid: profile.partnerUid,
      username: profile.partnerUsername || '',
      name: profile.partnerName || profile.partnerUsername || 'Partner',
      linkedAt: profile.linkedAt || null,
    }]
  }
  return []
}

export function linkedContacts(profile, contactIdentities = {}) {
  return profileLinks(profile).map((link) => {
    const identity = contactIdentities[link.uid]
    if (!identity) return link
    return {
      ...link,
      name: identity.name || link.name,
      username: identity.username || link.username,
    }
  })
}

export function activeContactOf(profile) {
  const links = profileLinks(profile)
  if (links.length === 0) return null
  return links.find((l) => l.uid === profile.activeContactUid) || links[0]
}

// One-time shape migration: partnerUid-era profiles get a links array and an
// active contact. Idempotent; safe to run on every profile load.
export async function migrateProfileLinks(uid, profile) {
  if (!profile || Array.isArray(profile.links)) return profile
  const links = profileLinks(profile)
  const activeContactUid = links[0]?.uid || null
  const migrated = {
    ...profile,
    links,
    activeContactUid,
    partnerUid: null,
    partnerUsername: null,
    partnerName: null,
    linkedAt: null,
  }
  await saveProfileFields(uid, {
    links,
    activeContactUid,
    partnerUid: null,
    partnerUsername: null,
    partnerName: null,
    linkedAt: null,
  })
  useAuthStore.getState().setProfile(migrated)
  return migrated
}
