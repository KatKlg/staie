// Assistance lives outside the shared bridge store and its Firestore room sync.
import { doc, getDocFromServer, onSnapshot } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, db, firebaseApp } from './firebase'
import { clean, opportunity, preferencesFor, requestsWording } from '../../functions/assistance/contract.mjs'

const evaluate = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'communicationOpportunity', { timeout: 17500 })

const controls = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'intelligenceControls')
const effect = httpsCallable(getFunctions(firebaseApp,'europe-west1'),'assistancePresentation')

// Keep delivery identity out of guidance, drafts, shared state and follow-up prompts.
function presentation(uid,input,ticket,start) {
  const {contactUid,generation,controlRevision}=input
  const {reservationId,automatic,duration}=ticket
  let queue=Promise.resolve(), done=false
  const stages=new Set()
  function record(stage) {
    if (done || stages.has(stage)) return queue
    stages.add(stage)
    queue=queue.then(()=>{
      if (auth.currentUser?.uid!==uid) throw new Error('Account changed')
      return effect({version:1,contactUid,generation,controlRevision,reservationId,automatic,stage})
    })
    return queue
  }
  return {
    automatic,until:start+duration,
    show(open) {
      if (!open) return stages.has('opened')?queue:record('cue')
      record('presented')
      return record('opened')
    },
    finish(outcome='cancelled') {
      // Leaving a viewed card is neutral. It conveys no preference or feedback.
      if (!stages.has('presented')) record('cancelled').catch(()=>{})
      else if (outcome!=='cancelled') record(outcome).catch(()=>{})
      done=true
    },
  }
}
function identify(owner) {
  return {version:1,contactUid:owner.contactUid,linkVersion:owner.version}
}

// Never turn a cached opt-in or a legacy settings record into live authority.
export function watchAssistance(owner, onChange, onError) {
  const {uid,contactUid} = owner
  let open = true
  const refs = ['preferences','exports'].map(path => doc(db,'aiViews',uid,path,contactUid))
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
      riskBoundary:mine.generation === view.generation ? clean(mine.riskBoundary,400) : '',
      receiving:shared.allowed === true && shared.generation === view.generation ? clean(shared.text,600) : '',
    })
  },onError))
  controls(identify(owner)).catch(() => { if (open) onError() })
  return () => { open = false; stops.forEach(stop => stop()) }
}

export async function updateChoices(owner,view,choices,action) {
  if(auth.currentUser?.uid!==owner.uid)throw new Error('Account changed')
  const {generation,revision,onboarding}=view
  const acceptance=action==='settings'?{}:{acceptance:{
    version:onboarding,action,acknowledged:action==='full',locale:'en'
  }}
  return (await controls({...identify(owner),generation,revision,choices,...acceptance})).data
}

export async function saveAssistance(owner, settings) {
  const { generation, revision, choices, proactive, drafts, receiving, language, voice, partnerNotes, situation } = settings
  await controls({ ...identify(owner),generation,revision,choices:{...choices,automatic:proactive,drafts},
    preferences:{receiving,language,voice,partnerNotes,situation,riskBoundary:settings.riskBoundary || ''} })
}

export async function requestOpportunity(input) {
  const uid = auth.currentUser?.uid
  const verify = async () => {
    if (!uid || auth.currentUser?.uid !== uid) return false
    const view = (await getDocFromServer(doc(db,'aiViews',uid,'links',input.contactUid))).data()
    return view?.scopeRevision === input.controlRevision && view.generation === input.generation
      && (input.draft == null || view.effective.drafts)
  }
  if (input.draft != null && !await verify()) return { stale:true }
  const start=performance.now()
  const { data } = await evaluate(input)
  if (!await verify()) return { stale:true }
  if (data?.stale) return { stale: true }
  if (data?.available===false && data.reconsider==='context-change')
    return {available:false,reconsider:data.reconsider}
  const idea = opportunity(data, undefined, requestsWording(input.operation))
  if (!idea) throw new Error('Invalid assistance response')
  return data.delivery?{...idea,receipt:presentation(uid,input,data.delivery,start)}:idea
}
