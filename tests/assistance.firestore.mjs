// For firebase emulators:exec --only firestore --project demo-staie-orb.
// Fail closed before importing Admin if the local-only target is missing.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc, terminate } from 'firebase/firestore'
import { fixture } from './assistanceFixture.mjs'

const projectId = 'demo-staie-orb'
const host = process.env.FIRESTORE_EMULATOR_HOST
assert.match(host || '', /^(127\.0\.0\.1|localhost):\d+$/)
process.env.GCLOUD_PROJECT = projectId
process.env.GEMINI_API_KEY = 'emulator-transport-stub'
const load = createRequire(new URL('../functions/index.js', import.meta.url))
const { communicationOpportunity } = load('./index.js')
const admin = load('firebase-admin/firestore').getFirestore()
const client = getFirestore(initializeApp({ projectId }))
connectFirestoreEmulator(client, host.split(':')[0], Number(host.split(':')[1]), { mockUserToken: { sub: 'A', user_id: 'A' } })
const { records } = fixture([['B', 'My first recital is tomorrow.'], ['B', 'The dress rehearsal is done!']])
const input = { contactUid: 'B', threadId: 'chat', headId: 'm1', revision: 1, mode: 'incoming' }
const run = changes => communicationOpportunity.run({ auth: { uid: 'A' }, data: { ...input, ...changes } })
const denied = error => error.code === 'permission-denied'
const perform = globalThis.fetch
try {
  const writes = admin.batch()
  for (const [path, record] of Object.entries(records)) writes.set(admin.doc(path), record)
  await writes.commit()
  const own = doc(client, 'users/A/communication/B')
  await setDoc(own, records['users/A/communication/B'])
  assert.equal((await getDoc(own)).data().proactive, true)
  await assert.rejects(getDoc(doc(client, 'users/B/communication/A')), denied)
  await assert.rejects(getDoc(doc(client, 'users/B/communicationSharing/A')), denied)
  await assert.rejects(setDoc(doc(client, 'users/B/communicationSharing/A'), { allowed: true }), denied)
  await assert.rejects(run({ draft:'private' }), denied)
  await assert.rejects(run({ contactUid: 'OTHER' }), denied)
  const captured = []
  let output = { available:false }
  globalThis.fetch = async (url, opts) => {
    if (new URL(url).hostname !== 'generativelanguage.googleapis.com') return perform(url, opts)
    captured.push(JSON.parse(JSON.parse(opts.body).contents[0].parts[0].text))
    return Response.json({ candidates: [{content:{ parts:[{ text:JSON.stringify(output) }] }}] })
  }
  assert.deepEqual(await run({}), { available: false })
  assert.equal(captured[0].focus.text, 'The dress rehearsal is done!')
  assert.match(captured[0].partner.confirmedByPartner, /Quiet/)
  assert.doesNotMatch(JSON.stringify(captured), /PRIVATE|SOLO|HIDDEN|CACHED|INFERENCE/)
  await admin.doc('users/B/communicationSharing/A').delete()
  await run({})
  assert.equal(captured[1].partner.confirmedByPartner, null)
  output = {
    connection:{ contribution:'Recognise the practice', delivery:'text',senderFact:'none', recipient:'free' },
    available:true, recognise:{ purpose:'Recognise effort', references:['m1'] },
    personalise:{ sources:['history','sharedPreference'], adaptation:'Use the upcoming recital.' },
    guide:{ semanticId:'mark_effort', skill:'celebrate', approach:'Acknowledge the practice behind their performance.',
      reflection:'Which part of their rehearsal took the most practice?', canWord:true },
  }
  const guide = await run({ operation:'guide' })
  assert.equal(guide.wording, undefined)
  assert.equal(guide.evidence, undefined)
  assert.equal(guide.connection, undefined)
  assert.equal(guide.suggestion, undefined)
  const legacy = await run({})
  assert.equal(legacy.insertable, false)
  assert.equal(legacy.suggestion, guide.approach)
  assert.equal(legacy.explanation, guide.reflection)
  output = { available:true, express:{ choice:'that practice', wording:'All that practice really adds up!' }, connection:output.connection }
  const express = await run({ operation:'wording', mode:'refine', selected:guide })
  assert.equal(express.approach, guide.approach)
  assert.equal(express.reflection, guide.reflection)
  assert.equal(express.wording, output.express.wording)
  assert.equal(captured.at(-1).partner.confirmedByPartner, null)
  await admin.doc('users/B/meta/profile').update({blocked:['A']})
  await assert.rejects(run({}), denied)
  assert.equal(captured.length, 5)
  console.log('PASS Firestore owner rules, scoped callable retrieval, disabled drafts, revoked sharing and blocked partner')
} finally {
  globalThis.fetch = perform
  await terminate(client)
  await admin.terminate()
}
