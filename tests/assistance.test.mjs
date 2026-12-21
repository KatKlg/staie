import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from './assistanceFixture.mjs'
import { generateOpportunity } from '../functions/assistance/generate.mjs'
import { opportunity } from '../functions/assistance/contract.mjs'
import transport from '../functions/gemini.cjs'

const sample = { available: true, skill:'keep_company', label: 'Keep company', semanticId: 'different_new_opening',
  approach: 'Consider a low-pressure way of being together without needing to talk.',
  reflection: 'What sort of company have they enjoyed on a hard day?',
  canWord: true, references: ['m0', 'injected'], actions: ['Explore a shared interest'] }
function stages(idea = sample) {
  const { references, available, ...guide } = idea
  return { available, recognise: { purpose:'Offer connection', references },
    personalise:{ sources:['focus','privateRecord'], adaptation:'Give the other person room to choose.' }, guide }
}
const connection = { contribution:'Offer company', delivery:'text',senderFact:'none', recipient:'free' }
const response = data => ({ candidates: [{content:{ parts:[{ text:JSON.stringify({connection, ...data}) }] }}] })

test('authentication, path safety and mutual room access precede conversation reads', async () => {
  for (const change of [
    r => { r['rooms/A_B'].members = ['A', 'C'] },
    r => { r['users/A/meta/profile'].blocked = ['B'] },
    r => { r['users/B/meta/profile'].links = [] },
    r => { r['users/A/meta/profile'].deletionAt = true },
  ]) {
    const { records, context, reads } = fixture()
    change(records)
    await assert.rejects(context(), /permission-denied/)
    assert.equal(reads.some(p => p.match(/turns|memory|communication/)), false)
  }
  const { context, reads } = fixture()
  await assert.rejects(context({}, null), /unauthenticated/)
  await assert.rejects(context({ focusId: '../other' }), /invalid-argument/)
  assert.equal(reads.length, 0)
})

test('opt-in is enforced before reading history, including manual draft and renewed links', async () => {
  const { context, records, reads } = fixture()
  await assert.rejects(context({ draft: 'secret', mode: 'manual' }), /permission-denied/)
  records['users/A/communication/B'].proactive = false
  await assert.rejects(context({ mode: 'pause' }), /permission-denied/)
  assert.ok(!reads.some(p => p.includes('turns')))
  assert.ok(await context({ mode: 'manual' }))
  records['users/A/communication/B'].drafts = true
  assert.equal((await context({ mode: 'manual', draft: 'only with permission' })).draft, 'only with permission')
  records['users/A/meta/profile'].links[0].linkedAt = 'renewed'
  await assert.rejects(context({ mode: 'manual' }), /permission-denied/)
})

test('actual generation payload is directional, scoped, fresh and unaffected by forged client context', async () => {
  const { context, records, reads } = fixture()
  const original = JSON.stringify(records)
  const bodies = []
  const capture = async body => {
    bodies.push(JSON.parse(JSON.parse(body).contents[0].parts[0].text))
    return response(stages())
  }
  const result = await generateOpportunity(await context({ messages: ['INJECTED'], voice: 'INJECTED' }), capture, transport.extractJson)
  assert.deepEqual(result.references, ['m0'])
  assert.deepEqual(result.evidence.sources, ['focus'])
  assert.match(bodies[0].partner.confirmedByPartner, /Quiet company/)
  assert.equal(bodies[0].focus.from, 'partner')
  assert.doesNotMatch(JSON.stringify(bodies[0]), /CACHED|OLD_VERSION|PRIVATE|HIDDEN|OTHER_ROOM|SOLO|UNAGREED|INFERENCE|INJECTED/)
  assert.ok(!reads.includes('users/B/communication/A'))
  await generateOpportunity(await context({ mode: 'manual' }, 'B'), capture, transport.extractJson)
  assert.equal(bodies[1].focus.from, 'me')
  assert.notDeepEqual(bodies[0].me, bodies[1].me)
  assert.notDeepEqual(bodies[0].partner, bodies[1].partner)
  assert.equal(original, JSON.stringify(records))
  records['users/B/communicationSharing/A'].allowed = false
  assert.equal((await context()).partner.confirmedByPartner, null)
})

test('shared history, quote, a completed answer and same-speaker follow-up survive retrieval', async () => {
  const { context, records } = fixture([
    ['B', 'My recital is on Tuesday.', { threadId: 'earlier' }], ['B', 'Coming?'],
    ['A', 'Yes', { replyToId: 'm1' }], ['A', 'I bought tickets.'],
  ])
  records['rooms/A_B/meta/play'].question.answers.A = { text: 'published' }
  const ctx = await context({ mode: 'manual' })
  assert.equal(ctx.replyContext.target.id, 'm1')
  assert.equal(ctx.replyContext.relatedMessages[0].id, 'm2')
  assert.equal(ctx.earlier[0].id, 'm0')
  assert.equal(ctx.sharedActivities[0].answers.length, 2)
  assert.equal(await context({ headId: 'm1' }), null)
  assert.equal(await context({ focusId: 'm0' }), null)
  assert.equal(await context({ revision: 2 }), null)
  assert.equal(await context({ focusId: 'm1', focusRevision: 3 }), null)
})

test('unseen semantic types work, unknown visuals fall back, malformed and executable output fail closed', async () => {
  const data = opportunity({ ...sample, icon: 'constructor', motion: 'script()', colour: '#bad', svg: '<svg/>' })
  assert.equal(data.semanticId, sample.semanticId)
  assert.deepEqual([data.icon, data.motion, data.colour, data.svg], ['cup', 'drift', 'peach', undefined])
  assert.equal(opportunity({ ...sample, label: '<svg/>' }).label, 'Keep company')
  assert.equal(opportunity({ ...sample, references: ['fake'] }, new Set(['m0'])), null)
  assert.deepEqual(opportunity({ available: false, suggestion: 'ignored' }), { available: false })
  const ctx = await fixture().context()
  for (const generate of [async () => { throw Error('offline') }, async () => ({}),
    async () => ({ candidates: [{ content: { parts: [{ text: 'oops' }] } }] })]) {
    await assert.rejects(generateOpportunity(ctx, generate, transport.extractJson))
  }
})

test('refinement carries the original focus, original aim, previous wording and specific correction', async () => {
  const { context, records } = fixture([['B', 'This week…'], ['B', 'was long.']])
  records['users/A/communication/B'].situation = { id: 'm0', text: 'We already discussed the details.' }
  const result = await context({ mode: 'refine', operation:'personalize', selected:sample, focusId: 'm0', instruction: 'Shorter', original: 'Help me offer company', previous: 'Want to go for a walk?' })
  assert.equal(result.focus.id, 'm0')
  assert.equal(result.request, 'Shorter')
  assert.equal(result.originalRequest, 'Help me offer company')
  assert.equal(result.previousWording, 'Want to go for a walk?')
  assert.match(result.situationCorrection, /discussed/)
  assert.equal((await context()).situationCorrection, undefined)
})

import { earlierReferences } from '../src/lib/assistanceRecall.js'
import { assistanceInput, triggerFor } from '../src/lib/assistanceTiming.js'

test('earlier conversation candidates are reread only from this room and unavailable data is excluded', async () => {
  const messages = [['B', 'I want to take up ceramics.', { threadId: 'earlier' }],
    ...Array.from({ length: 42 }, () => ['A', 'An ordinary message.']),
    ['B', 'Going to a ceramics studio later.']]
  const { records, context, reads } = fixture(messages)
  const turns = messages.map(([user, text], i) => ({ id: 'm' + i, user, text }))
  const ids = earlierReferences(turns, turns.slice(-14), turns.at(-1), {})
  assert.deepEqual(ids, ['m0'])
  const result = await context({ earlierIds: [...ids, '../other', 'missing', 'h'] })
  assert.ok(result.earlier.some(t => t.text.includes('take up ceramics')))
  assert.ok(!reads.some(p => p.includes('../') || p.includes('OTHER')))
  records['rooms/A_B/turns/m0'].visibility = 'private'
  assert.ok(!(await context({ earlierIds: ids })).earlier.some(t => t.text.includes('ceramics')))
})

test('the client omits drafts completely until enabled and limits automatic evaluations', () => {
  const head = { user: 'B', id: 'm1', createdAt: new Date().toISOString() }
  const state = { head, uid: 'A', draft: 'private', mode: 'manual', settings: { proactive: true } }
  assert.equal(assistanceInput(state).draft, undefined)
  assert.equal(triggerFor(state), null)
  state.settings.drafts = true
  assert.equal(assistanceInput(state).draft, 'private')
  assert.equal(triggerFor(state), 'draft')
  assert.equal(triggerFor({ ...state, evaluated: true }), null)
  assert.equal(triggerFor({ ...state, draft: '' }), 'incoming')
  assert.equal(triggerFor({ ...state, draft: '', uid: 'B' }), null)
  assert.equal(triggerFor({ ...state, settings: { proactive: false } }), null)
})

test('relative dates are anchored to their original speaker day', async () => {
  const { context } = fixture([['A', 'My opening is tomorrow.', { threadId:'earlier',
    createdAt: new Date(Date.now() - 86400000).toISOString(), senderUtcOffsetMinutes: 120 }],
    ['B', 'How was the gallery?']])
  const result = await context()
  assert.equal(result.calendarById.m0.tomorrowAtTheTime, 'today')
  assert.ok(!JSON.stringify(result).includes('senderUtcOffsetMinutes'))
})

test('each evaluation must recognise, personalise and guide without a reply, recap or language switch', async () => {
  const snapshot = await fixture([['B', "I had a very tiring day but I'm home now."]]).context({ operation:'guide' })
  for (const bad of [
    { ...stages(), recognise:undefined }, { ...stages(), personalise:undefined },
    { ...stages(), personalise:{ adaptation:'A private fact', sources:['PRIVATE'] } },
    { ...stages(), express:{wording:'Do you want to talk?'} }, stages({ ...sample, wording:'Hello' }),
    stages({ ...sample, approach:'Would you like to talk?' }),
    stages({ ...sample, approach:'Partner just said they are home.' }),
    stages({ ...sample, skill:'Finally home' }), stages({ ...sample, skill:'A tiring day' }),
    stages({ ...sample, skill:'Time to rest' }), stages({ ...sample, approach:'Μια ερώτηση.' }),
  ]) {
    const calls = []
    const generate = async (body, deadline) => {
      calls.push([JSON.parse(body).contents, deadline])
      return response(calls.length === 1 ? bad : stages())
    }
    const result = await generateOpportunity(snapshot, generate, transport.extractJson)
    assert.equal(result.approach, sample.approach)
    assert.equal(result.wording, undefined)
    assert.equal(calls.length, 2)
    assert.deepEqual(calls[0], calls[1])
  }
})

test('active guidance requires a new reflective question, while rest and legacy expression still work', async () => {
  const {context} = fixture([['B', "I had a very tiring day but I'm home now."]])
  const input = await context({operation:'guide'})
  for (const reflection of [undefined, '', '?', 'A long day.', 'What happened? Are they tired?', {}, sample.approach.slice(0,-1)+'?']) {
    const prompts = []
    const result = await generateOpportunity(input,async body=>{
      prompts.push(JSON.parse(body).systemInstruction.parts[0].text)
      return response(stages(prompts.length === 1 ? {...sample,reflection} : sample))
    },transport.extractJson)
    assert.equal(prompts.length,2)
    assert.match(prompts[1],/Include guide.reflection/)
    assert.equal(result.reflection,sample.reflection)
  }
  await assert.rejects(generateOpportunity(input,async()=>response(stages({...sample,reflection:null})),transport.extractJson))
  assert.deepEqual(await generateOpportunity(input,async()=>response({available:false}),transport.extractJson),{available:false})
  const legacy = await context({mode:'refine',operation:'wording',selected:{...sample,reflection:''}})
  assert.ok((await generateOpportunity(legacy,async()=>response({available:true,express:{wording:'Want some company?'}}),transport.extractJson)).wording)
})

test('only the coloured reflection asks a question, including when the lesson ends with a second question', async () => {
  const {context, records} = fixture([['B','Finally on the couch after such a long day.']])
  const lesson = 'Offer a little warmth without asking for a reply.'
  const reflection = 'What small gesture would feel personal to you both?'
  const input = await context({operation:'guide'})
  for (const approach of [
    lesson + ' What feels like a warm, effortless way to let them relax?',
    'How do they unwind? ' + lesson,
    lesson + ' ' + reflection,
    'What might help them relax？',
  ]) {
    const prompts = []
    const result = await generateOpportunity(input,async body=>{
      prompts.push(JSON.parse(body).systemInstruction.parts[0].text)
      return response(stages({...sample,skill:'comfort',approach:prompts.length===1 ? approach : lesson,reflection}))
    },transport.extractJson)
    assert.equal(prompts.length,2)
    assert.match(prompts[1],/Rewrite guide.approach/)
    assert.equal(result.approach,lesson)
    assert.equal(result.reflection,reflection)
  }
  await assert.rejects(generateOpportunity(input,async()=>response(stages({...sample,approach:lesson+' '+reflection})),transport.extractJson))
  records['users/A/communication/B'].language = 'el'
  const greek = await context({operation:'guide'})
  const prompt = 'Τι θα του έδινε χαρά;'
  let attempts = 0
  const result = await generateOpportunity(greek,async()=>response(stages({...sample,actions:[],
    approach:++attempts === 1 ? 'Δείξε λίγη τρυφερότητα. Τι θα βοηθούσε;' : 'Δείξε λίγη τρυφερότητα.',
    reflection:prompt,
  })),transport.extractJson)
  assert.equal(attempts,2)
  assert.equal(result.reflection,prompt)
})

test('Express is explicit, uses the selected approach and cannot replace its identity', async () => {
  const { context } = fixture()
  for (const mode of ['incoming','draft','pause']) {
    await assert.rejects(context({ mode, operation:'wording' }))
  }
  await assert.rejects(context({ mode:'refine', operation:'wording' }))
  await assert.rejects(context({ mode:'refine', operation:'wording', selected:{...sample, canWord:false} }))
  await assert.rejects(context({ mode:'manual', operation:'rephrase', focusId:'m0' }))
  const common = { contactUid:'B', mode:'refine', settings:{}, head:{id:'m0',versions:[{}]}, threadId:'chat', focusId:'m0',
    idea: { ...sample, wording:'Earlier version' }, previous:'My edit', draft:'private' }
  for (const operation of ['wording','rewrite','personalize','different']) {
    const payload = assistanceInput({ ...common, operation })
    assert.equal(payload.selected.wording, undefined)
    assert.equal(payload.draft, undefined)
    const snapshot = await context(payload)
    assert.equal(snapshot.previousWording, ['rewrite','personalize'].includes(operation) ? 'My edit' : undefined)
    const calls = []
    const result = await generateOpportunity(snapshot, async body => {
      calls.push(JSON.parse(body).systemInstruction.parts[0].text)
      return response(operation === 'different'
        ? stages({ ...sample, semanticId:'recall_art', skill:'reciprocate', approach:'Draw a tiny sketch that recalls an earlier adventure.', reflection:'What little detail would they recognise?' })
        : { available:true, guide:{label:'Changed'}, express:{directTerm:'',choice:'some company',wording:'Want some company?'} })
    }, transport.extractJson)
    if (operation === 'different') {
      assert.notEqual(result.semanticId, sample.semanticId)
      assert.notEqual(result.reflection,sample.reflection)
      assert.equal(result.wording, undefined)
      assert.match(calls[0], /Recognise.*Personalise.*Guide/s)
    } else {
      assert.equal(result.label, sample.label)
      assert.equal(result.approach, sample.approach)
      assert.equal(result.reflection,sample.reflection)
      assert.equal(result.wording, 'Want some company?')
      assert.match(calls[0], /Express only/)
    }
  }
})

test('a specific wording instruction can make a small edit without forcing a paraphrase', async () => {
  const { context } = fixture()
  const previous = 'Want some company?'
  const instruction = 'Keep my words and add a white heart.'
  const snapshot = await context({ mode:'refine', operation:'personalize', selected:sample, previous, instruction })
  let calls = 0
  const result = await generateOpportunity(snapshot, async body => {
    const model = JSON.parse(JSON.parse(body).contents[0].parts[0].text)
    assert.equal(model.request,instruction)
    assert.equal(model.previousWording,previous)
    assert.equal(model.selected,undefined)
    return response({available:true,express:{directTerm:'',wording:++calls === 1 ? previous : previous + ' 🤍'}})
  },transport.extractJson)
  assert.equal(calls,2)
  assert.equal(result.wording,previous + ' 🤍')
  assert.equal(result.approach,sample.approach)
})

test('language belongs to the viewer and reopening a link defaults to English', async () => {
  const { context, records } = fixture([['B','Καλημέρα! How was it?']])
  assert.equal((await context({language:'el'})).language, 'en')
  records['users/A/communication/B'].language = 'el'
  assert.equal((await context()).language, 'el')
  assert.equal((await context({}, 'B')).language, 'en')
  records['users/A/communication/B'].language = 'xx'
  assert.equal((await context()).language, 'en')
})

test('recall follows the chosen exchange, its transcript and the answer to an older subject', async () => {
  const {context,records} = fixture([
    ['B','My first cyanotype was an experiment.',{threadId:'art'}],
    ['A','Is it in the gallery?',{threadId:'art',replyToId:'m0'}],
    ['B','No, the venue changed.',{threadId:'art',replyToId:'m0'}],
    ['B','[voice note]',{kind:'voice',transcript:'I framed my cyanotype!'}],
    ['A','Which one?',{replyToId:'m3'}],
    ...Array.from({length:18},()=>['B','Taking the train tomorrow.']),
  ])
  records['rooms/A_B/meta/memory'].learnings = [
    {text:'We tried making a cyanotype of a fern together.'},
    ...Array.from({length:9},(_,i)=>({text:'Taking the train tomorrow to station '+i})),
  ]
  const snapshot = await context({mode:'manual',operation:'guide',focusId:'m3'})
  assert.equal(snapshot.sharedMemory[0].text,'We tried making a cyanotype of a fern together.')
  assert.deepEqual(snapshot.exchange.order.slice(0,2),['m3','m4'])
  assert.equal(snapshot.exchange.replyTo.m4,'m3')
  assert.equal(snapshot.exchange.replyTo.m2,'m0')
  assert.ok(snapshot.earlier.some(item=>item.id==='m2'))
  records['rooms/A_B/turns/m0'].private=true
  const limited = await context({mode:'manual',operation:'guide',focusId:'m3'})
  assert.equal(limited.exchange.replyTo.m2,undefined)
})

test('the sender can create a moment by chat without assuming access to the other person', async () => {
  const {context} = fixture([['B','Finally off the train.']])
  const input = await context({operation:'guide'})
  for (const invalid of [undefined, {...connection,contribution:''}, {...connection,delivery:'physical'},
    {...connection,delivery:'physical',presence:{source:'m0',quote:'I am standing next to you'}},
    {...connection,delivery:'physical',presence:{source:'selected',quote:'meet me here'}}]) {
    let attempts = 0
    const result = await generateOpportunity(input,async()=>response(++attempts === 1
      ? {...stages({...sample,reflection:'What can you bring them on the platform?'}),connection:invalid}
      : stages({...sample,skill:'playfulness',approach:'Turn the journey into a two-line story together.'})),transport.extractJson)
    assert.equal(attempts,2)
    assert.equal(result.skill,'playfulness')
    assert.equal(result.connection,undefined)
  }
})

test('one speaker describing a situation supplies no account of the other speaker’s circumstances', async()=>{
  const capture = async lines=>{
    const snapshot = await fixture(lines).context({operation:'guide'})
    let parts
    await generateOpportunity(snapshot,async body=>{
      parts = JSON.parse(body).contents[0].parts
      return response({available:false})
    },transport.extractJson)
    return parts.slice(1).map(part=>part.text).join(' ')
  }
  const partner = ['B','I can see the sea from here.']
  assert.match(await capture([partner]), /no account of my circumstances/)
  assert.doesNotMatch(await capture([['A','I am in the lobby.'],partner]), /no account of my circumstances/)
})

test('Express receives the coloured question separately from the chat and the writer’s actual answer',async()=>{
  const {context} = fixture([['B','I finished my first song!']])
  const selected = {...sample,skill:'celebrate',reflection:'Which part of their effort stands out to you?',
    approach:'Mark the milestone by recognising the work behind it.'}
  for (const operation of ['wording','rewrite','personalize']) {
    const snapshot = await context({mode:'refine',operation,selected,previous:'Nice one!'})
    let attempts = 0
    const result = await generateOpportunity(snapshot,async body=>{
      const payload = JSON.parse(JSON.parse(body).contents[0].parts[0].text)
      if (operation === 'rewrite') assert.equal(payload.selected,undefined)
      else assert.equal(payload.selected.approach,selected.approach)
      assert.equal(payload.writerQuestion,selected.reflection)
      assert.ok(!JSON.stringify(payload.messages).includes(selected.reflection))
      assert.equal(payload.selected?.reflection,undefined)
      assert.equal(payload.request,undefined)
      assert.equal(payload.selected?.actions,undefined)
      return response(++attempts === 1 ? {available:true,express:{choice:'publish it',wording:'Go publish it now!'},
        connection:{...connection,recipient:'directed',invitation:{source:'m0',quote:'Tell me what to do next.'}}}
        : {available:true,express:{directTerm:'',choice:'first whole song',wording:'Your first whole song! That’s huge.'}})
    },transport.extractJson)
    assert.equal(attempts,2)
    assert.equal(result.reflection,selected.reflection)
    assert.equal(result.wording,'Your first whole song! That’s huge.')
  }
})

test('guidance and its question cannot assume my current activity or give unsolicited permission',async()=>{
  const {context} = fixture([['B',"I had a tiring day but I'm home now."]])
  const snapshot = await context({operation:'guide'})
  const idea = {...sample,skill:'comfort',
    approach:'Offer to share a tiny imaginary escape together through chat.',
    reflection:'What sound would you put in that little world for them?'}
  for (const invalid of [
    {approach:'Acknowledge their day and let them know they can drop the weight of it now.'},
    {approach:'Mention what you are doing to unwind as a quiet invitation.'},
    {reflection:'What simple comfort are you enjoying right now that you could mention to them?'},
  ]) {
    let attempts=0
    const result = await generateOpportunity(snapshot,async()=>response(stages(
      ++attempts === 1 ? {...idea,...invalid} : idea
    )),transport.extractJson)
    assert.equal(attempts,2)
    assert.equal(result.reflection,idea.reflection)
    assert.equal(result.approach,idea.approach)
  }
})

test('a provisional choice must appear in the actual text and cannot be replaced with advice',async()=>{
  const {context} = fixture([['B',"I had a tiring day but I'm home now."]])
  const selected = {...sample,skill:'comfort',
    approach:'Offer a little imaginary retreat.',
    reflection:'Which sound would you bring into that imaginary retreat?'}
  const snapshot = await context({mode:'refine',operation:'wording',selected})
  const good = {choice:'rain on a tent',wording:'What if our chat had a soundtrack? I vote for rain on a tent.'}
  for (const bad of [
    {choice:'leave the exhausting day behind',wording:"You can leave the exhausting day behind now. Let's switch gears."},
    {choice:'rain on a tent',wording:"Let's switch gears."},
    {choice:'rain on a tent',wording:'Rain on a tent.'},
    {choice:'something weird',wording:'pick something weird to watch'},
    {choice:'take it easy',wording:'take it easy tonight'},
    {choice:'shoes off',wording:'Shoes off by the door and sinking into the couch finally.'},
    {choice:'a track',wording:'Dropping a track for you now.'},
    {choice:'a track',wording:'Sending you a track I think fits this moment.'},
    {choice:'something slow',wording:'Putting on something slow and steady to let the noise fade out.'},
    {wording:'How about some music?'},
  ]) {
    const result = await generateOpportunity(snapshot,async()=>response({available:true,
      candidates:[{express:bad,connection},{express:good,connection}],
    }),transport.extractJson)
    assert.equal(result.wording,good.wording)
    assert.equal(result.choice,undefined)
    assert.equal(result.reflection,selected.reflection)
  }
})

test('a short acknowledgement can point to what the partner shared without a personal pronoun',async()=>{
  const {context} = fixture([['B','The rehearsal is done!']])
  const selected = {...sample,skill:'celebrate',approach:'Recognise the effort behind the rehearsal.',
    reflection:'Which milestone would you like to acknowledge?'}
  const snapshot = await context({mode:'refine',operation:'wording',selected})
  for (const express of [
    {choice:'that practice',wording:'All that practice really adds up!'},
    {choice:'rehearsal',wording:'One rehearsal closer to opening night!'},
  ]) {
    const result = await generateOpportunity(snapshot,async()=>response({available:true,express}),transport.extractJson)
    assert.equal(result.wording,express.wording)
  }
})

test('a previous card asking for an activity allows a real sender detail or a clear hypothetical',async()=>{
  const selected = {...sample,skill:'comfort',approach:'Mention what you are doing to unwind.',
    reflection:'What simple comfort are you enjoying right now?'}
  const snapshot = await fixture([['B','Finally home.']]).context({mode:'refine',operation:'wording',selected})
  const tea = {choice:'hot tea',wording:'My hot tea is helping me unwind.'}
  const offer = {choice:'a whole pot',wording:'Imagine a whole pot of your favourite tea arriving in this chat.'}
  const result = await generateOpportunity(snapshot,async body=>{
    const input=JSON.parse(JSON.parse(body).contents[0].parts[0].text)
    assert.equal(input.requiresSenderContext,true)
    return response({available:true,candidates:[{express:tea,connection},{express:offer,connection}]})
  },transport.extractJson)
  assert.equal(result.wording,offer.wording)
  const known = await fixture([['A','My hot tea is helping me unwind.'],['B','Finally home.']])
    .context({mode:'refine',operation:'wording',selected:{...selected,references:['m1']}})
  const supported = await generateOpportunity(known,async()=>response({available:true,express:tea,
    connection:{...connection,senderFact:{source:'m0',quote:'hot tea'}},
  }),transport.extractJson)
  assert.equal(supported.wording,tea.wording)
})

test('a reflection answer replaces the old line and an unperformed favour stays hypothetical', async()=>{
  const {context,records} = fixture([['B','Long trip but I am back!']])
  const before = JSON.stringify(records)
  const previous = 'Glad you made it back! You can finally unwind now.'
  const instruction = 'a tiny playlist for me'
  const selected = {...sample,reflection:'What little surprise would you enjoy?'}
  const snapshot = await context({mode:'refine',operation:'personalize',selected,previous,instruction})
  const accepted = 'Two songs each for the soundtrack of this trip?'
  for (const bad of [
    'Glad you made it back! A tiny playlist for me. You can finally unwind now.',
    'Good to hear. Put your headphones on.',
    'Welcome back. Go unpack.',
    'Want to hear how tired I am?',
    'I made you a playlist.',
    selected.reflection,
  ]) {
    let attempts = 0
    const result = await generateOpportunity(snapshot,async body=>{
      const request = JSON.parse(body)
      const model = JSON.parse(request.contents[0].parts[0].text)
      assert.equal(model.writerQuestion,selected.reflection)
      assert.deepEqual(model.writingRoles,{sender:'me',recipient:'partner',focusAuthor:'partner',senderMessageIds:[]})
      assert.equal(model.request,instruction)
      assert.equal(model.previousWording,attempts === 0 ? previous : undefined)
      return response({available:true,express:{
        inputRole:'answer',intent:'Play together through music',angle:'Two songs each',directTerm:'',
        wording:++attempts === 1 ? bad : accepted,
      }})
    },transport.extractJson)
    assert.equal(attempts,2)
    assert.equal(result.wording,accepted)
    assert.equal(result.reflection,selected.reflection)
    assert.deepEqual(result.trail,{intent:'Play together through music',examples:[{wording:accepted,angle:'Two songs each'}]})
    assert.doesNotMatch(JSON.stringify(result),/tiny playlist for me/)
  }
  assert.equal(JSON.stringify(records),before)
})

test('Another version keeps the aim and rejects repeated ideas beyond the last message',async()=>{
  const {context} = fixture()
  const intent = 'Invent a game together'
  const examples = [
    {angle:'Swap imaginary superpowers',wording:'What superpower would you trade with me for today?'},
    {angle:'Rename the day',wording:'If today were a movie, what title would we give it?'},
  ]
  const previous = examples.at(-1).wording
  const input = {contactUid:'B',mode:'refine',settings:{drafts:false},head:{id:'m0',versions:[{}]},
    threadId:'chat',focusId:'m0',idea:{...sample,wording:previous,trail:{intent,examples}},
    draft:'secret',operation:'rewrite',previous}
  const payload = assistanceInput(input)
  assert.equal(payload.selected.trail,undefined)
  assert.equal(payload.draft,undefined)
  const snapshot = await context(payload)
  const fresh = {wording:'A tiny mystery. Who stole the good part of today?',angle:'Solve a fictional crime'}
  for (const repeated of [
    {...examples[0],wording:'Can I borrow your powers for an hour?'},
    {angle:'Another label',wording:'What superpower would you swap with me for today?'},
    {angle:'Give a review',wording:'If today were a movie, would you walk out?'},
    {...fresh,problems:['same premise']},
  ]) {
    let calls = 0
    const result = await generateOpportunity(snapshot,async body=>{
      const model = JSON.parse(JSON.parse(body).contents[0].parts[0].text)
      assert.equal(model.writingIntent,intent)
      assert.deepEqual(model.triedAngles,examples.map(e=>e.angle))
      assert.equal(model.request,undefined)
      assert.equal(model.previousWording,undefined)
      assert.equal(model.trail,undefined)
      assert.ok(!body.includes(examples[0].wording))
      return response({available:true,express:{directTerm:'',intent:'drift',...(++calls === 1 ? repeated : fresh)}})
    },transport.extractJson)
    assert.equal(calls,2)
    assert.deepEqual(result.trail,{intent,examples:[...examples,fresh]})
  }
  for (const change of [{previous:'My own draft'},{operation:'different'},{operation:'personalize'}]) {
    assert.equal(assistanceInput({...input,...change}).trail,undefined)
    assert.equal((await context({...payload,...change})).trail,undefined)
  }
  const large = await context({...payload,trail:{intent,examples:Array(8).fill(examples[1])}})
  assert.equal(large.trail.examples.length,4)
})

test('only a fully validated, fresh candidate can replace an example', async()=>{
  const {context} = fixture()
  const previous = 'How would you name this day?'
  const snapshot = await context({mode:'refine',operation:'rewrite',selected:sample,previous,
    trail:{intent:'Play together',examples:[{angle:'Naming game',wording:previous}]}})
  const wording = 'What colour would today be on a map?'
  let calls = 0
  const write = check=>generateOpportunity(snapshot,async (body,deadline,task)=>{
    calls++
    assert.equal(task,'express')
    return response({available:true,candidates:[
      {express:{wording:'What title would you give it?',angle:'Naming game',directTerm:''},connection},
      {express:{angle:'Draw feelings as a landscape',wording,directTerm:''},connection:check},
    ]})
  },transport.extractJson)
  const result = await write(connection)
  assert.equal(calls,1)
  assert.equal(result.wording,wording)
  assert.ok(!JSON.stringify(result).includes('What title'))
  await assert.rejects(write({...connection,delivery:'physical'}),/Invalid assistance output/)
  assert.equal(calls,3)
})

test('a private answer can invite flirtation without being evidence of a shared preference',async()=>{
  const {context} = fixture()
  const instruction = 'Sex makes me feel connected'
  const question = 'What makes you feel connected at the end of the day?'
  const input = await context({mode:'refine',operation:'personalize',instruction,
    previous:'Tell me more.',selected:{...sample,reflection:question}})
  const intent = 'Invite playful sexual banter over text'
  const wording = 'How much trouble can I get into in one text?'
  const result = await generateOpportunity(input,async()=>response({
    available:true,candidates:[
      {express:{inputRole:'answer',intent,angle:'Assume their answer',
        directTerm:'sex',wording:'Sex is what we both want.'},
        connection:{...connection,invitation:{source:'request',quote:instruction}}},
      {express:{inputRole:'answer',intent,angle:'Tease about trouble',directTerm:'',wording},connection},
    ],
  }),transport.extractJson)
  assert.equal(result.wording,wording)
  assert.equal(result.trail.intent,intent)
  assert.equal(result.trail.direct,undefined)
  assert.equal(result.trail.examples.length,1)
  assert.equal(result.reflection,question)
  assert.ok(!JSON.stringify(result).includes(instruction))
})

test('a deliberate edit can express adult desire without importing a coaching prompt or assuming access', async()=>{
  const {context} = fixture([['B','Yes, I want to talk about what turns us on.']])
  const request = 'Say I want to have sex with them. No question.'
  const previous = 'How was the trip?'
  const input = await context({mode:'refine',operation:'personalize',selected:sample,previous,instruction:request})
  const wording = 'I want to have sex with you.'
  const fact = {source:'request',quote:'I want to have sex'}
  let count = 0
  const result = await generateOpportunity(input,async body=>{
    const data = JSON.parse(body)
    const payload = JSON.parse(data.contents[0].parts[0].text)
    assert.equal(payload.selected,undefined)
    assert.equal(payload.request,request)
    assert.equal(payload.previousWording,previous)
    assert.ok(!body.includes(sample.approach))
    assert.match(data.systemInstruction.parts[0].text,/consensual adult exchange/)
    if (count++) assert.match(data.systemInstruction.parts[0].text,/first-person desire/)
    return response({available:true,express:{directTerm:'sex',wording},connection:{...connection,
      contribution:'Express desire',senderFact:fact,recipient:count === 1 ? 'directed' : 'free'}})
  },transport.extractJson)
  assert.equal(count,2)
  assert.equal(result.wording,wording)
  assert.equal(result.trail.direct,true)
  assert.equal(result.approach,sample.approach)
  assert.equal(result.reflection,sample.reflection)
  assert.equal(result.connection,undefined)
  for (const mode of ['incoming','pause','manual']) {
    await generateOpportunity(await context({mode,operation:'guide'}),async body=>{
      assert.doesNotMatch(JSON.parse(body).systemInstruction.parts[0].text,/consensual adult exchange/)
      return response({available:false})
    },transport.extractJson)
  }
})

test('a rewrite can carry the sender’s words forward without treating them as partner consent or physical presence', async()=>{
  const {context} = fixture()
  const previous = 'I want to have sex with you.'
  const quote = {source:'previousWording',quote:previous}
  const input = await context({mode:'refine',operation:'rewrite',selected:sample,previous})
  const wording = 'What I want is sex with you.'
  const write = check=>generateOpportunity(input,async()=>response({
    available:true,express:{directTerm:'sex',wording},connection:{...connection,senderFact:quote,...check},
  }),transport.extractJson)
  assert.equal((await write({})).wording,wording)
  for (const invalid of [
    {senderFact:{source:'previousWording',quote:'I’m at home'}},
    {recipient:'directed',invitation:quote},
    {delivery:'physical',presence:quote},
  ]) await assert.rejects(write(invalid),/Invalid assistance output/)
  let attempts = 0
  const result = await generateOpportunity(input,async()=>response({
    available:true,connection:{...connection,senderFact:quote},
    express:{directTerm:'sex',wording:++attempts === 1 ? 'You’re sexy.' : wording},
  }),transport.extractJson)
  assert.equal(attempts,2)
  assert.equal(result.wording,wording)
  assert.equal(result.directTerm,undefined)
})

test('a revised message cannot silently repeat an earlier line or accept an unverified source',async()=>{
  const sent = 'Is it okay if I flirt with you?'
  const {context} = fixture([['A',sent],['B','Yes please.']])
  const input = await context({mode:'refine',operation:'personalize',selected:{...sample,references:['m1']},
    previous:'Tell me about your day.',instruction:'Say I love their smile.'})
  const wording = 'I love your smile.'
  for (const invalid of [
    {express:{directTerm:'',wording:sent}},
    {express:{directTerm:'',wording},connection:{...connection,senderFact:'request'}},
  ]) {
    let attempts = 0
    const result = await generateOpportunity(input,async()=>response({
      available:true,...(++attempts === 1 ? invalid : {express:{directTerm:'',wording},
        connection:{...connection,senderFact:{source:'request',quote:'I love their smile'}}}),
    }),transport.extractJson)
    assert.equal(attempts,2)
    assert.equal(result.wording,wording)
  }
})

test('what people explicitly ask for is still possible, including practical directions', async()=>{
  const {context} = fixture([['B','We are at the same table. Can you show me how to fold this?']])
  const input = await context({mode:'refine',operation:'wording',selected:{...sample,skill:'support',
    approach:'Show the first fold together.'}})
  const draft = {available:true,express:{choice:'the top corner',wording:'Fold the top corner down to match mine.'},
    connection:{contribution:'Show the first fold',delivery:'physical',senderFact:'none',recipient:'directed',
      presence:{source:'m0',quote:'at the same table'},invitation:{source:'m0',quote:'show me how to fold this'}}}
  const result = await generateOpportunity(input,async()=>response(draft),transport.extractJson)
  assert.equal(result.wording,draft.express.wording)
  draft.connection.invitation.source='previousWording'
  await assert.rejects(generateOpportunity(input,async()=>response(draft),transport.extractJson),/Invalid assistance output/)
  draft.connection.invitation.source='request'
  await assert.rejects(generateOpportunity({...input,request:'show me how to fold this'},async()=>response(draft),transport.extractJson),/Invalid assistance output/)
})

test('a gesture can be the whole idea, and a description of a gesture is not a message', async()=>{
  const {context} = fixture([['B','Look at the cloud that looks like a giraffe!']])
  for (const [approach,expected] of [
    ['Send a photo of a cloud in reply.',false],
    ['Send one track you think fits a quiet evening at home.',false],
    ['Offer to trade tracks that fit the mood.',true],
    ['Share a memory of the first cloud you noticed.',true],
    ['Send a song title that fits that cloud.',true],
  ]) {
    const result = await generateOpportunity(await context({operation:'guide'}),
      async()=>response(stages({...sample,approach})),transport.extractJson)
    assert.equal(result.canWord,expected)
  }
  const idea = await generateOpportunity(await context({operation:'guide'}),async()=>response({
    ...stages({...sample,skill:'playfulness',approach:'Draw a second animal to keep the giraffe company.',
      reflection:'Which animal would make the funniest pair with a giraffe?'}),
    connection:{contribution:'Draw an animal',delivery:'nonverbal',senderFact:'none',recipient:'free'},
  }),transport.extractJson)
  assert.equal(idea.canWord,false)
  await assert.rejects(context({mode:'refine',operation:'wording',selected:idea}), /invalid-argument/)
  const selected = {...idea,canWord:true,approach:'Imagine a second animal to keep the giraffe company.'}
  const snapshot = await context({mode:'refine',operation:'wording',selected})
  let attempts=0
  const result = await generateOpportunity(snapshot,async()=>response({available:true,express:{
    choice:'tiny cloud hedgehog',wording:++attempts === 1 ? '[sends a photo of a cloud]' : 'I vote for a giraffe and a tiny cloud hedgehog.',
  }}),transport.extractJson)
  assert.equal(attempts,2)
  assert.match(result.wording,/hedgehog/)
})

test('a personal contribution can require the reader’s own detail, never a guess from the partner’s message',async()=>{
  const {context} = fixture([['A','My first show was in a library.'],['B','My first show was at a festival.']])
  const guide = {...sample, references:['m1'], skill:'reciprocate',
    approach:'Share something unexpected from your own first show.',
    reflection:'Which detail would you most like to share?'}
  const reader = await generateOpportunity(await context({operation:'guide'}),async()=>response({
    ...stages(guide),connection:{...connection,senderFact:'needs_input'},
  }),transport.extractJson)
  assert.equal(reader.canWord,false)
  const input = await context({mode:'refine',operation:'wording',selected:guide})
  for (const senderFact of [{source:'m1',quote:'at a festival'}, {source:'m0',quote:'at a festival'},
    {source:'draft',quote:'at a festival'}, 'needs_input']) {
    let attempts=0
    const result = await generateOpportunity(input,async()=>{
      return response(++attempts === 1 ? {available:true,connection:{...connection,senderFact},
        express:{choice:'at a festival',wording:'My first show was at a festival too!'}} : {available:true,
        connection:{...connection,senderFact:{source:'m0',quote:'in a library'}},
        express:{choice:'in a library',wording:'Mine was in a library!'}})
    },transport.extractJson)
    assert.equal(attempts,2)
    assert.equal(result.wording,'Mine was in a library!')
    assert.equal(result.connection,undefined)
  }
})

test('different approaches reject renamed invitations, wording cannot rewrite the purpose', async () => {
  const { context } = fixture()
  const selected = { ...sample, approach:'Ask if they would like to talk through the day.' }
  const input = await context({ mode:'refine', operation:'different', selected })
  let attempts = 0
  const result = await generateOpportunity(input, async () => {
    attempts++
    return response(stages({ ...sample, skill:'encouragement', semanticId:'encouragement', reflection:'What effort did you notice today?',
      approach: attempts === 1 ? 'Ask them to tell you what happened today.' : 'Recognise one specific effort they made.' }))
  }, transport.extractJson)
  assert.equal(attempts, 2)
  assert.match(result.approach, /effort/)
  assert.equal(result.wording, undefined)
})

test('malformed Greek and a rephrase with invented dates are regenerated', async () => {
  const { context, records } = fixture([['A', 'Can we find a time next week?']])
  const rephrase = await context({ mode:'manual', operation:'rephrase', focusId:'m0' })
  let attempts = 0
  const words = await generateOpportunity(rephrase, async () => response({
    ...stages(), express:{ wording:++attempts === 1 ? 'How about Tuesday?' : 'What time next week works for you?' },
  }), transport.extractJson)
  assert.equal(words.wording,'What time next week works for you?')
  records['users/A/communication/B'].language = 'el'
  attempts = 0
  const greek = await generateOpportunity(await context({mode:'manual',operation:'guide'}), async () => response(
    stages({ ...sample, label:'Συνεννόηση', reflection:'Ποιες ώρες σε βολεύουν περισσότερο;', approach:++attempts === 1 ? 'Ρώτησε τι πήגים καλά.' : 'Βρείτε μια ώρα που σας βολεύει και τους δύο.', actions:[] })
  ), transport.extractJson)
  assert.equal(attempts,2)
  assert.match(greek.approach,/Βρείτε/)
})

import { presentation, skillIds } from '../functions/assistance/skills.mjs'
import { mayEvaluate, recentIdeas, rememberIdea, repeatedIdea } from '../src/lib/assistanceHistory.js'

test('the orb names the skill, and source, title and visual variations cannot redefine the cue', async () => {
  for (const id of skillIds) {
    const expected = presentation(id)
    const result = opportunity({ ...sample, skill:id, icon:'unknown', motion:'invalid', colour:'#12345', label:'Finally home' })
    for (const field of ['skill','label','icon','colour','motion']) assert.equal(result[field], expected[field])
  }
  assert.deepEqual(presentation('affection'), { skill:'affection', label:'Affection', icon:'heart', colour:'red', motion:'heartbeat' })
  assert.equal(presentation('listen').label,'Listen')
  assert.equal(presentation('listen','el').label,'Άκουσε')
  const result = await generateOpportunity(await fixture().context(), async () =>
    response(stages({ ...sample, skill:'listen', semanticId:'new_conversation_event', label:'Talk about their day' })), transport.extractJson)
  assert.equal(result.semanticId,'new_conversation_event')
  assert.equal(result.label,'Listen')
})

test('short reciprocal chats can reach one pause check without nudging a person waiting for a reply', () => {
  const turns = ['A','B','A','B'].map(user => ({ user, text:'Yeah', createdAt:new Date().toISOString() }))
  const state = { head:turns.at(-1), turns, draft:'', settings:{ proactive:true }, evaluated:true, uid:'A' }
  assert.equal(triggerFor(state),'pause')
  for (const changes of [{paused:true},{draft:'...'}, {uid:'B'}, {turns:turns.slice(-2)}, {settings:{proactive:false}}]) {
    assert.equal(triggerFor({...state,...changes}),null)
  }
})

test('pause retrieval finds authorised events without matching words and verifies them in the linked room', async () => {
  const old = { createdAt:new Date(Date.now()-3*86400000).toISOString(), threadId:'music' }
  const lines = [['B','My first piano recital is tomorrow!',old],['B','Private rehearsal notes for tomorrow.',{...old,private:true}],
    ...Array.from({length:42},(_,i)=>[i%2?'B':'A','Yeah'])]
  const { context, records } = fixture(lines)
  const turns = lines.map((_,i)=>({ ...records['rooms/A_B/turns/m'+i], id:'m'+i }))
  const recent = turns.slice(-14)
  const input = { mode:'pause', contactUid:'B' }
  const ids = earlierReferences(turns,recent,turns.at(-1),input)
  assert.deepEqual(ids,['m0'])
  assert.deepEqual(earlierReferences(turns,recent,turns.at(-1),input,new Set(ids)),[])
  const snapshot = await context({ ...input, earlierIds:[...ids,'m1'], recentSkills:['playfulness','PRIVATE'] })
  assert.deepEqual(snapshot.recentSkills,['playfulness'])
  assert.equal(snapshot.lookBack[0].tomorrowAtTheTime,'2 days ago')
  assert.match(snapshot.lookBack[0].shared,/recital/)
  assert.doesNotMatch(JSON.stringify(snapshot),/rehearsal|PRIVATE/)
})

test('new rooms respect recent offers, repeated wording, topics and older sources per viewer and link', () => {
  const now = Date.now()
  const scope = ['A','B','one','music','t1']
  const next = ['A','B','one','life','t2']
  const head = {id:'m5'}
  const other = {id:'m7'}
  const idea = { ...sample, skill:'remember', references:['m5','old'] }
  rememberIdea(scope,head,idea,'m5','pause',now)
  assert.deepEqual(recentIdeas(next,now).skills,['remember'])
  assert.equal(mayEvaluate(next,other,'incoming',now+1000),false)
  assert.equal(mayEvaluate(next,other,'incoming',now+100000),true)
  assert.equal(mayEvaluate(next,other,'pause',now+100000),false)
  assert.equal(mayEvaluate(['B','A','one'],other,'pause',now),true)
  assert.equal(mayEvaluate(['A','B','two'],other,'pause',now),true)
  assert.equal(repeatedIdea(next,{ ...idea, semanticId:'renamed' },'m7','incoming',now+100000),true)
  assert.equal(repeatedIdea(next,{ ...idea, semanticId:'renamed', approach:'A wholly new way to ask.', skill:'curiosity' },'m7','pause',now+86400000),true)
  assert.equal(repeatedIdea(next,idea,'m7','pause',now+8*86400000),false)
})
