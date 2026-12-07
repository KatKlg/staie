// Contact linking by username. Rules-safe protocol: each user only ever
// writes their OWN profile — the linkRequests doc carries the handshake.
//
//   linkRequests/{id}  { fromUid, fromUsername, fromName, toUid, toUsername,
//                        type: 'link'|'unlink',
//                        status: 'pending'|'accepted'|'declined'|'consumed',
//                        createdAt }
//
// Link:   A creates a pending request → B accepts (B appends to own links) →
//         A's outgoing listener consumes (A appends to own links).
// Unlink: unilateral — A removes the contact and sends the doc so B removes
//         it too when their app comes online.
//
// A profile links to many contacts (friends, family, colleagues); each pair
// shares one room keyed by the sorted uid pair. activeContactUid picks which
// relationship's space is open.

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
import { lookupUsername, profileRef, profileDisplayName, saveProfileFields, profileLinks, activeContactOf } from './usernames'
import { selectWorkspace } from './workspaceSelection'
import { watchContactIdentities } from './contactIdentities'

function myIdentity() {
  const { user, profile } = useAuthStore.getState()
  if (!user?.uid || !profile?.username) return null
  return {
    uid: user.uid,
    username: profile.username,
    name: profileDisplayName(profile),
  }
}

function linksNow() {
  return profileLinks(useAuthStore.getState().profile)
}

async function writeLinks(uid, links, activeContactUid) {
  await saveProfileFields(uid, { links, activeContactUid: activeContactUid ?? null })
  useAuthStore.getState().setProfile({
    ...(useAuthStore.getState().profile || {}),
    links,
    activeContactUid: activeContactUid ?? null,
  })
}

export async function sendLinkRequest(rawUsername) {
  const me = myIdentity()
  if (!me) throw new Error('Claim a username first.')
  const target = (rawUsername || '').trim().toLowerCase().replace(/^@+/, '')
  if (!target) throw new Error('Enter a username.')
  if (target === me.username) throw new Error("That's you.")

  const hit = await lookupUsername(target)
  if (!hit?.uid) throw new Error('No staie account with that username.')
  if (linksNow().some((l) => l.uid === hit.uid)) {
    throw new Error('You are already linked with them.')
  }

  // One pending outgoing request at a time — a second tap must not spawn
  // duplicate requests the receiver then has to decline twice.
  const outgoing = useAuthStore.getState().outgoingLinkRequests || []
  if (outgoing.some((r) => r.type === 'link' && r.status === 'pending')) {
    throw new Error('You already have a pending link request.')
  }

  await addDoc(collection(db, 'linkRequests'), {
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

// Unlink is unilateral: the contact leaves my list immediately; the request
// doc clears their side when their app comes online.
export async function sendUnlinkRequest(contactUid) {
  const me = myIdentity()
  const contact = linksNow().find((l) => l.uid === contactUid)
  if (!me || !contact) return
  await addDoc(collection(db, 'linkRequests'), {
    fromUid: me.uid,
    fromUsername: me.username,
    fromName: me.name,
    toUid: contact.uid,
    toUsername: contact.username || '',
    type: 'unlink',
    status: 'pending',
    createdAt: serverTimestamp(),
  })
  const next = linksNow().filter((l) => l.uid !== contactUid)
  const active = activeContactOf(useAuthStore.getState().profile)
  const nextActive = active?.uid === contactUid ? next[0]?.uid || null : active?.uid || null
  if (active?.uid === contactUid) selectWorkspace(me.uid, null)
  await writeLinks(me.uid, next, nextActive)
}

export async function setActiveContact(contactUid) {
  const me = myIdentity()
  if (!me || !linksNow().some((l) => l.uid === contactUid)) return
  selectWorkspace(me.uid, contactUid)
  await writeLinks(me.uid, linksNow(), contactUid)
}

export async function acceptLinkRequest(request) {
  const me = myIdentity()
  if (!me || request.toUid !== me.uid) return
  if (request.type === 'unlink') return consumeUnlink(request)

  const links = [...linksNow().filter((l) => l.uid !== request.fromUid), {
    uid: request.fromUid,
    username: request.fromUsername,
    name: request.fromName,
    linkedAt: new Date().toISOString(),
  }]
  const active = activeContactOf(useAuthStore.getState().profile)?.uid || request.fromUid
  await saveProfileFields(me.uid, { links, activeContactUid: active })
  useAuthStore.getState().setProfile({
    ...(useAuthStore.getState().profile || {}),
    links,
    activeContactUid: active,
  })
  await updateDoc(doc(db, 'linkRequests', request.id), {
    status: 'accepted', toName: me.name, toUsername: me.username,
  })
}

export async function declineLinkRequest(request) {
  const me = myIdentity()
  if (!me || request.toUid !== me.uid) return
  await updateDoc(doc(db, 'linkRequests', request.id), { status: 'declined' })
}

async function consumeUnlink(request) {
  const me = myIdentity()
  if (!me) return
  const next = linksNow().filter((l) => l.uid !== request.fromUid)
  const active = activeContactOf(useAuthStore.getState().profile)
  const nextActive = active?.uid === request.fromUid ? next[0]?.uid || null : active?.uid || null
  await writeLinks(me.uid, next, nextActive)
  await updateDoc(doc(db, 'linkRequests', request.id), { status: 'consumed' })
}

// Handles requests addressed TO me that are still pending.
export function listenIncomingLinkRequests(uid, handlers) {
  const q = query(
    collection(db, 'linkRequests'),
    where('toUid', '==', uid),
    where('status', '==', 'pending'),
    limit(20)
  )
  return onSnapshot(
    q,
    (snap) => {
      const requests = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      const blocked = useAuthStore.getState().profile?.blocked || []
      const visible = requests.filter((r) => !blocked.includes(r.fromUid))
      handlers?.onChange?.(visible)
      for (const req of requests) {
        if (req.type === 'unlink') consumeUnlink(req).catch(() => {})
        // Blocked contacts can't re-link; their requests auto-decline.
        if (req.type === 'link' && blocked.includes(req.fromUid)) {
          updateDoc(doc(db, 'linkRequests', req.id), { status: 'declined' }).catch(() => {})
        }
      }
    },
    (err) => console.error('[partnerLink] incoming listener error', err)
  )
}

// Handles requests FROM me: accepted links and unlink echoes both resolve here.
export function listenOutgoingLinkRequests(uid, handlers) {
  const q = query(
    collection(db, 'linkRequests'),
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
            const links = [...linksNow().filter((l) => l.uid !== req.toUid), {
              uid: req.toUid,
              username: req.toUsername,
              name: req.toName || req.toUsername,
              linkedAt: new Date().toISOString(),
            }]
            const active = activeContactOf(useAuthStore.getState().profile)?.uid || req.toUid
            await saveProfileFields(uid, { links, activeContactUid: active })
            useAuthStore.getState().setProfile({
              ...(useAuthStore.getState().profile || {}),
              links,
              activeContactUid: active,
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
      }
    },
    (err) => console.error('[partnerLink] outgoing listener error', err)
  )
}

// Live subscription to my own profile so partner changes made elsewhere
// (and the other side's writes to their own doc) reflect immediately.
export function listenProfile(uid) {
  const stopContacts = watchContactIdentities(uid)
  const stopProfile = onSnapshot(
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
  return () => {
    stopProfile()
    stopContacts()
  }
}
