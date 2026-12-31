import { guidance, wording, quiet } from './intelligence/everydayFixture.mjs'
// For firebase emulators:exec --only firestore --project demo-staie-orb.
// Fail closed before importing Admin if the local-only target is missing.
import assert from 'node:assert/strict'
import { install, response, seedLinked } from './intelligence/fixtures.mjs'
import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc, terminate } from 'firebase/firestore'
import { fixture } from './assistanceFixture.mjs'

const projectId = 'demo-staie-orb'
const host = process.env.FIRESTORE_EMULATOR_HOST
assert.match(host || '', /^(127\.0\.0\.1|localhost):\d+$/)
const captured = []
let output = {available:false}
const runtime = install(async body => {
  captured.push(JSON.parse(JSON.parse(body).contents[0].parts[0].text))
  return response(output.express?wording(output):output.available?guidance(output,'dress rehearsal'):quiet())
})
const {db:admin,functions:{communicationOpportunity}} = runtime
const client = getFirestore(initializeApp({ projectId }))
connectFirestoreEmulator(client, host.split(':')[0], Number(host.split(':')[1]), { mockUserToken: { sub: 'A', user_id: 'A' } })
const { records } = fixture([['B', 'My first recital is tomorrow.'], ['B', 'The dress rehearsal is done!']])
const input = { contactUid: 'B', threadId: 'chat', headId: 'm1', revision: 1, mode: 'incoming', operation:'guide' }
const run = changes => communicationOpportunity.run({ auth: { uid: 'A' }, data: { ...input, ...changes } })
const denied = error => error.code === 'permission-denied'
try {
  const writes = admin.batch()
  for (const [path, record] of Object.entries(records)) if (!path.startsWith('rooms/A_B/turns/')) writes.set(admin.doc(path), record)
  writes.set(admin.doc('rooms/A_B/threads/chat'),{spaceId:'general'})
  await writes.commit()
  Object.assign(input,await seedLinked(runtime,['A','B'].map((uid,i) => {
    const peer = i ? 'A' : 'B'
    return { uid,linkVersion:uid+'1',preferences:{voice:records[`users/${uid}/communication/${peer}`].voice,
      receiving:records[`users/${uid}/communicationSharing/${peer}`].text} }
  }), ['m0','m1'].map(id=>({id,...records['rooms/A_B/turns/'+id]}))))
  const own = doc(client, 'users/A/communication/B')
  await setDoc(own, {proactive:true}, {merge:true})
  assert.equal((await getDoc(own)).data().proactive, true)
  for (const path of ['playSpaces/g/sessions/k','playSpaces/g/media/m/parts/0','playCatalog/k',
    'playSpaces/g/creations/k','playSpaces/g/completed/k','playJobs/k','playOffers/g','playDisposals/k']) {
    await assert.rejects(getDoc(doc(client,path)),denied)
    await assert.rejects(setDoc(doc(client,path),{forged:true}),denied)
  }
  await assert.rejects(getDoc(doc(client, 'users/B/communication/A')), denied)
  await assert.rejects(getDoc(doc(client, 'users/B/communicationSharing/A')), denied)
  await assert.rejects(setDoc(doc(client, 'users/B/communicationSharing/A'), { allowed: true }), denied)
  await assert.rejects(run({ draft:'private' }), denied)
  await assert.rejects(run({ contactUid: 'OTHER' }), denied)
  assert.deepEqual(await run({}), { available: false, reconsider:'context-change' })
  assert.equal(captured[0].focus.text, 'The dress rehearsal is done!')
  assert.match(captured[0].partner.confirmedByPartner, /Quiet/)
  assert.doesNotMatch(JSON.stringify(captured), /PRIVATE|SOLO|HIDDEN|CACHED|INFERENCE/)
  await admin.doc('aiViews/B/exports/A').delete()
  await run({})
  assert.equal(captured[1].partner.confirmedByPartner, null)
  output = {
    connection:{ contribution:'Recognise the practice', delivery:'text',senderFact:'none', recipient:'free' },
    available:true, recognise:{ purpose:'Recognise effort', references:['m1'] },
    personalise:{ sources:['history'], adaptation:'Use the upcoming recital.' },
    guide:{ semanticId:'mark_effort', skill:'celebrate', approach:'Acknowledge the practice behind their performance.',
      reflection:'Which part of their rehearsal took the most practice?', canWord:true },
  }
  const guide = await run({ operation:'guide' })
  assert.equal(guide.wording, undefined)
  assert.equal(guide.evidence, undefined)
  assert.equal(guide.connection, undefined)
  assert.equal(guide.suggestion, undefined)
  await assert.rejects(run({operation:undefined}), e => e.code === 'invalid-argument')
  output = { available:true, express:{ choice:'that practice', wording:'All that practice really adds up!' }, connection:output.connection }
  const express = await run({ operation:'wording', mode:'refine', selected:guide })
  assert.equal(express.approach, guide.approach)
  assert.equal(express.reflection, guide.reflection)
  assert.equal(express.wording, output.express.wording)
  assert.equal(captured.at(-1).partner.confirmedByPartner, null)
  await admin.doc('users/B/meta/profile').update({blocked:['A']})
  await assert.rejects(run({}), denied)
  assert.equal(captured.length, 4)
  console.log('PASS Firestore owner rules, scoped callable retrieval, disabled drafts, revoked sharing and blocked partner')
} finally {
  await terminate(client)
  await admin.terminate()
}
