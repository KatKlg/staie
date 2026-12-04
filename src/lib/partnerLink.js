// Partner linking by username. Rules-safe protocol: each user only ever
// writes their OWN profile — the linkRequests doc carries the handshake.
//
//   linkRequests/{id}  { fromUid, fromUsername, fromName, toUid, toUsername,
//                        type: 'link'|'unlink',
//                        status: 'pending'|'accepted'|'declined'|'consumed',
//                        createdAt }
//
// Link:   A creates a pending request → B accepts (B writes own profile) →
//         A's outgoing listener consumes (A writes own profile).
// Unlink: A sends an unlink request → B consumes it (B clears own profile) →
//         A's outgoing listener clears A's profile.

import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from './firebase'
import { useAuthStore } from '../stores/useAuthStore'
import { lookupUsername, profileRef, saveProfileFields } from './usernames'

function linkRequestsCol() {
  return collection(db, 'linkRequests')
}

function myIdentity() {
  const { user, profile } = useAuthStore.getState()
  if (!user?.uid || !profile?.username) return null
  return {
    uid: user.uid,
    username: profile.username,
    name: profile.displayName || profile.username,
  }
}

export async function sendLinkRequest(rawUsername) {
  const me = myIdentity()
  if (!me) throw new Error('Claim a username first.')
  if (useAuthStore.getState().profile?.partnerUid) {
    throw new Error("You're already linked. Unlink first to link someone else.")
  }
  const target = (rawUsername || '').trim().toLowerCase().replace(/^@+/, '')
  if (!target) throw new Error('Enter a username.')
  if (target === me.username) throw new Error("That's you.")

  const hit = await lookupUsername(target)
  if (!hit?.uid) throw new Error('No staie account with that username.')
  if (hit.uid === useAuthStore.getState().profile?.partnerUid) {
    throw new Error('You are already linked with them.')
  }

  // One pending outgoing request at a time — a second tap must not spawn
  // duplicate requests the receiver then has to decline twice.
  const outgoing = useAuthStore.getState().outgoingLinkRequests || []
  if (outgoing.some((r) => r.type === 'link' && r.status === 'pending')) {
    throw new Error('You already have a pending link request.')
  }

  await addDoc(linkRequestsCol(), {
    fromUid: me.uid,
    fromUsername: me.username,
    fromName: me.name,
    toUid: hit.uid,
    toUsername: target,
    toName: hit.displayName || target,
    type: 'link',
    status: 'pending',
    createdAt: serverTimestamp(),
  })
}

// Unlink is unilateral: waiting for the other side's app to consume the
// request would trap people in links they already left. The request doc
// still goes out so the partner's profile clears when they come online.
export async function sendUnlinkRequest() {
  const me = myIdentity()
  const profile = useAuthStore.getState().profile
  if (!me || !profile?.partnerUid) return
  await addDoc(linkRequestsCol(), {
    fromUid: me.uid,
    fromUsername: me.username,
    fromName: me.name,
    toUid: profile.partnerUid,
    toUsername: profile.partnerUsername || '',
    type: 'unlink',
    status: 'pending',
    createdAt: serverTimestamp(),
  })
  await clearOwnPartner(me.uid)
}

export async function acceptLinkRequest(request) {
  const me = myIdentity()
  if (!me || request.toUid !== me.uid) return
  if (request.type === 'unlink') return consumeUnlink(request)

  await saveProfileFields(me.uid, {
    partnerUid: request.fromUid,
    partnerUsername: request.fromUsername,
    partnerName: request.fromName,
    linkedAt: serverTimestamp(),
  })
  useAuthStore.getState().setProfile({
    ...(useAuthStore.getState().profile || {}),
    partnerUid: request.fromUid,
    partnerUsername: request.fromUsername,
    partnerName: request.fromName,
    linkedAt: new Date().toISOString(),
  })
  await updateDoc(doc(db, 'linkRequests', request.id), { status: 'accepted' })
}

export async function declineLinkRequest(request) {
  const me = myIdentity()
  if (!me || request.toUid !== me.uid) return
  await updateDoc(doc(db, 'linkRequests', request.id), { status: 'declined' })
}

async function consumeUnlink(request) {
  const me = myIdentity()
  if (!me) return
  await clearOwnPartner(me.uid)
  await updateDoc(doc(db, 'linkRequests', request.id), { status: 'consumed' })
}

async function clearOwnPartner(uid) {
  await saveProfileFields(uid, {
    partnerUid: null,
    partnerUsername: null,
    partnerName: null,
    linkedAt: null,
  })
  useAuthStore.getState().setProfile({
    ...(useAuthStore.getState().profile || {}),
    partnerUid: null,
    partnerUsername: null,
    partnerName: null,
    linkedAt: null,
  })
}

// Handles requests addressed TO me that are still pending.
export function listenIncomingLinkRequests(uid, handlers) {
  const q = query(
    linkRequestsCol(),
    where('toUid', '==', uid),
    where('status', '==', 'pending'),
    limit(20)
  )
  return onSnapshot(
    q,
    (snap) => {
      const requests = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      handlers?.onChange?.(requests)
      for (const req of requests) {
        if (req.type === 'unlink') consumeUnlink(req).catch(() => {})
      }
    },
    (err) => console.error('[partnerLink] incoming listener error', err)
  )
}

// Handles requests FROM me: accepted links and unlink echoes both resolve here.
export function listenOutgoingLinkRequests(uid, handlers) {
  const q = query(
    linkRequestsCol(),
    where('fromUid', '==', uid),
    limit(20)
  )
  return onSnapshot(
    q,
    (snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      handlers?.onChange?.(docs)
      for (const req of docs) {
        if (req.type === 'link' && req.status === 'accepted') {
          ;(async () => {
            await saveProfileFields(uid, {
              partnerUid: req.toUid,
              partnerUsername: req.toUsername,
              partnerName: req.toName || req.toUsername,
              linkedAt: serverTimestamp(),
            })
            useAuthStore.getState().setProfile({
              ...(useAuthStore.getState().profile || {}),
              partnerUid: req.toUid,
              partnerUsername: req.toUsername,
              partnerName: req.toName || req.toUsername,
              linkedAt: new Date().toISOString(),
            })
            await updateDoc(doc(db, 'linkRequests', req.id), { status: 'consumed' })
          })().catch(() => {})
        }
        // Declined link requests resolve immediately — they notify via the
        // outcome function first (before.status 'pending'), then get marked
        // consumed so the outgoing list stays clean.
        if (req.type === 'link' && req.status === 'declined') {
          updateDoc(doc(db, 'linkRequests', req.id), { status: 'consumed' }).catch(() => {})
        }
        if (req.type === 'unlink' && req.status === 'consumed') {
          // Partner received the unlink and cleared their side; clear ours.
          const partnerUid = useAuthStore.getState().profile?.partnerUid
          if (partnerUid && partnerUid === req.toUid) {
            clearOwnPartner(uid).catch(() => {})
          }
        }
      }
    },
    (err) => console.error('[partnerLink] outgoing listener error', err)
  )
}

// Live subscription to my own profile so partner changes made elsewhere
// (and the other side's writes to their own doc) reflect immediately.
export function listenProfile(uid) {
  return onSnapshot(
    profileRef(uid),
    (snap) => {
      if (!snap.exists()) return
      const data = snap.data()
      const current = useAuthStore.getState().profile
      if (JSON.stringify(current) !== JSON.stringify(data)) {
        useAuthStore.getState().setProfile(data)
      }
    },
    (err) => console.error('[partnerLink] profile listener error', err)
  )
}
