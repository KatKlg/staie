// Small memory-only cache. The key is specific to the viewer, room,
// message and address so a late response can't replace an edited link.
import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, firebaseApp } from './firebase'
import { getSelectedContactUid } from './workspaceSelection'

const fetchCard = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'chatLinkPreview', { timeout:10000 })
const cards = new Map()
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function load(uid, input) {
  // Local sends appear immediately, before Firestore's batched sync.
  for (const delay of [0, 900, 2200]) {
    if (delay) await wait(delay)
    if (auth.currentUser?.uid !== uid || getSelectedContactUid(uid) !== input.contactUid) return null
    const { data } = await fetchCard(input)
    if (!data?.pending) return data
  }
  return null
}

export function previewForTurn(turnId, href) {
  const uid = auth.currentUser?.uid
  if (!uid || href.length > 4096) return Promise.resolve(null)
  const contactUid = getSelectedContactUid(uid)
  const key = JSON.stringify([uid, contactUid, turnId, href])
  const existing = cards.get(key)
  if (existing?.expires > Date.now()) return existing.result
  if (cards.size >= 24) cards.delete(cards.keys().next().value)
  const result = load(uid, { turnId, contactUid, href }).catch(() => null).then(data => {
    if (!data && cards.get(key)?.result === result) cards.delete(key)
    return data
  })
  cards.set(key, { result, expires:Date.now() + 10 * 60 * 1000 })
  return result
}
