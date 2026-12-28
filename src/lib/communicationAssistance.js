// Assistance lives outside the shared bridge store and its Firestore room sync.
import { doc, onSnapshot } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { db, firebaseApp } from './firebase'
import { clean, opportunity, preferencesFor, requestsWording } from '../../functions/assistance/contract.mjs'

const evaluate = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'communicationOpportunity', { timeout: 17500 })

const controls = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'intelligenceControls')
function identify(owner) {
  return {version:1,contactUid:owner.contactUid,linkVersion:owner.version}
}

// Never turn a cached opt-in or a legacy settings record into live authority.
export function watchAssistance(owner, onChange, onError) {
  const {uid,contactUid} = owner
  let open = true
  const refs = ['communication','communicationSharing'].map(path => doc(db,'users',uid,path,contactUid))
  refs.push(doc(db,'aiViews',uid,'links',contactUid))
  const values = []
  const stops = refs.map((ref,i) => onSnapshot(ref,{includeMetadataChanges:true}, snapshot => {
    if (snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) {
      values[i] = null
      onChange(null)
      return
    }
    values[i] = snapshot.data() || {}
    const [mine,shared,view] = values
    if (!mine || !shared || !view || view.version !== 1 || view.linkVersion !== owner.version) {
      onChange(null)
      return
    }
    onChange({
      ...preferencesFor(mine.generation === view.generation ? mine : null,owner.version),
      ...view,reviewed:view.revision > 0,proactive:view.choices.automatic,drafts:view.choices.drafts,
      receiving:shared.allowed === true && shared.generation === view.generation ? clean(shared.text,600) : '',
    })
  },onError))
  controls(identify(owner)).catch(() => { if (open) onError() })
  return () => { open = false; stops.forEach(stop => stop()) }
}

export async function saveAssistance(owner, settings) {
  const { generation, revision, choices, proactive, drafts, receiving, language, voice, partnerNotes, situation } = settings
  await controls({ ...identify(owner),generation,revision,choices:{...choices,automatic:proactive,drafts},
    preferences:{receiving,language,voice,partnerNotes,situation} })
}

export async function requestOpportunity(input) {
  const { data } = await evaluate(input)
  if (data?.stale) return { stale: true }
  const idea = opportunity(data, undefined, requestsWording(input.operation))
  if (!idea) throw new Error('Invalid assistance response')
  return idea
}
