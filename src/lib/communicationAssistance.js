// Assistance lives outside the shared bridge store and its Firestore room sync.
import { doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { db, firebaseApp } from './firebase'
import { clean, opportunity, preferencesFor, requestsWording } from '../../functions/assistance/contract.mjs'

const evaluate = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'communicationOpportunity', { timeout: 17500 })

function ownerRefs({ uid, contactUid }) {
  return ['communication', 'communicationSharing'].map(path => doc(db, 'users', uid, path, contactUid))
}

export function watchAssistance(owner, onChange, onError) {
  const values = []
  const stops = ownerRefs(owner).map((ref, i) => onSnapshot(ref, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.hasPendingWrites) return
    values[i] = snapshot.data() || {}
    if (!values[0] || !values[1]) return
    const [privateRecord, grant] = values
    onChange({
      ...preferencesFor(privateRecord, owner.version),
      receiving: grant.allowed === true && grant.linkVersion === owner.version ? clean(grant.text, 600) : '',
    })
  }, onError))
  return () => stops.forEach(stop => stop())
}

export async function saveAssistance(owner, settings) {
  const [privateRef, sharedRef] = ownerRefs(owner)
  const batch = writeBatch(db)
  const metadata = { linkVersion: owner.version, updatedAt: serverTimestamp(), source: 'self' }
  const record = preferencesFor({ ...settings, reviewed: true, linkVersion: owner.version }, owner.version)
  batch.set(privateRef, { ...record, ...metadata, visibility: 'owner' })
  const text = clean(settings.receiving, 600)
  if (text) batch.set(sharedRef, { ...metadata, visibility: 'linked-assistant', allowed: true, text })
  else batch.delete(sharedRef)
  await batch.commit()
}

export async function requestOpportunity(input) {
  const { data } = await evaluate(input)
  if (data?.stale) return { stale: true }
  const idea = opportunity(data, undefined, requestsWording(input.operation))
  if (!idea) throw new Error('Invalid assistance response')
  return idea
}
