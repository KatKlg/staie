// Run explicitly with a server-side Gemini key. Uses only synthetic conversations,
// the production compiler, prompt, transport, JSON extractor and validator.
import assert from 'node:assert/strict'
import { fixture } from './assistanceFixture.mjs'
import { generateOpportunity } from '../functions/assistance/generate.mjs'
import transport from '../functions/gemini.cjs'

if (!process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.VITE_GEMINI_KEY || ''
assert.ok(process.env.GEMINI_API_KEY, 'A server-side model key is required')
const perform = globalThis.fetch
globalThis.fetch = async (...args) => {
  const response = await perform(...args)
  console.log(new URL(args[0]).pathname.split('/').pop().split(':')[0], response.status)
  return response
}
const difficult = "It's been a really difficult day."
async function check(name, lines, preference, input = {}, language = 'en') {
  const { context, records } = fixture(lines)
  const viewer = input.operation === 'rephrase' ? lines.at(-1)[0] : lines.at(-1)?.[0] === 'A' ? 'B' : 'A'
  const other = viewer === 'A' ? 'B' : 'A'
  records['users/' + other + '/communicationSharing/' + viewer].text = preference || ''
  records['users/' + viewer + '/communication/' + other].voice = 'Brief, casual, no pet names.'
  records['users/' + viewer + '/communication/' + other].language = language
  const snapshot = await context({ operation: 'guide', ...input }, viewer)
  await new Promise(resolve => setTimeout(resolve, 4200))
  const start = Date.now()
  let answer
  const output = await generateOpportunity(snapshot, async (...args) => {
    const data = await transport.geminiGenerate(...args)
    answer = data.candidates?.[0]?.content?.parts?.at(-1)?.text
    if (process.argv.includes('--inspect-edit')) console.log('Fictional edit',answer?.slice(0,800))
    return data
  }, transport.extractJson).catch(error => {
    console.error(name, 'invalid synthetic output', answer?.slice(0,1700))
    throw error
  })
  console.log(name, Date.now() - start, 'ms', output.available ? JSON.stringify(output) : 'rest')
  return output
}
async function run() {
  if (process.argv.includes('--comfort')) {
    const lines = [['B', "I had a very tiring day but I'm home now."]]
    const selected = {available:true,semanticId:'share_comfort',skill:'comfort',references:['m0'],canWord:true,
      approach:'Acknowledge how demanding their day sounded and let them know they can drop the weight of it now. Mention what you are doing to unwind as a quiet invitation for them to join you in resting.',
      reflection:'What simple comfort are you enjoying right now that you could mention to them?'}
    const advice = /switch gears|you can leave|you can finally|drop the weight|they can drop|go rest|come grab|is helping me|^(?:pick|choose|find|do) something|^putting on|I['’]m (?:also |just )?(?:watching|having|sitting|listening|making)/i
    if (!process.argv.includes('--fresh')) {
      const old = await check('prior card',lines,'',{mode:'refine',operation:'wording',selected})
      if (old.available) assert.doesNotMatch(old.wording,advice)
    }
    const plain = await check('new card without a known preference',lines,'')
    if (plain.available) {
      assert.doesNotMatch(plain.approach+' '+plain.reflection,advice)
      assert.doesNotMatch(plain.reflection,/are you \w+ing (?:now|right now)/i)
      if (plain.canWord) {
        const words = await check('first example',lines,'',{mode:'refine',operation:'wording',selected:plain})
        assert.ok(words.wording)
        assert.doesNotMatch(words.wording,advice)
      }
    }
    const preference = 'After a long day I like trading just one track each, like a small soundtrack we share. I may not want to discuss my day.'
    const fresh = await check('new card',lines,preference)
    assert.ok(fresh.available && fresh.reflection)
    assert.match(fresh.approach,/tune|track|music|song|soundtrack|playlist/i)
    assert.doesNotMatch(fresh.approach+' '+fresh.reflection,advice)
    assert.doesNotMatch(fresh.reflection,/are you \w+ing (?:now|right now)/i)
    if (!fresh.canWord) {
      assert.equal(fresh.wording,undefined)
      return
    }
    const result = await check('words for the shared choice',lines,preference,{mode:'refine',operation:'wording',selected:fresh})
    assert.equal(result.reflection,fresh.reflection)
    assert.match(result.wording,/tune|track|music|song|soundtrack|playlist/i)
    assert.doesNotMatch(result.wording,/^(?:sending|dropping|sharing|here['’]s) (?:you )?a /i)
    assert.doesNotMatch(result.wording,advice)
    return
  }
  if (process.argv.includes('--reflection')) {
    const lines = [['B', "I had a very tiring day but I'm home now."]]
    const selected = {available:true,semanticId:'warmth_after_work',skill:'reassurance',canWord:true,
      approach:'Offer a little reassurance without expecting them to talk through the day.',
      reflection:'What simple reassurance would feel most grounding to receive after a heavy day?',references:['m0']}
    const base = {mode:'refine',selected}
    const first = await check('unanswered reflection',lines,'',{...base,operation:'wording'})
    assert.ok(first.wording)
    assert.doesNotMatch(first.wording,/turn (?:your|the)|switch off|(?:^|[.?!] )(?:go |take your time \w)|grounding|you can finally/i)
    const prior = "Glad you're home. You can finally turn your brain off and rest now."
    const personal = {...base,operation:'personalize',previous:prior}
    const invitation = await check('an answer, without assuming shared preferences',lines,'',
      {...personal,instruction:'sex feels most grounding to me'})
    const examples = [invitation]
    for (let i=0;i<2;i++) {
      const last = examples.at(-1)
      examples.push(await check('new premise '+(i+1),lines,'',{...base,operation:'rewrite',
        previous:last.wording,trail:last.trail}))
    }
    for (const [i,result] of examples.entries()) {
      assert.equal(result.reflection,selected.reflection)
      assert.ok(result.wording && result.trail.examples.at(-1).angle)
      assert.equal(result.trail.examples.length,i+1)
      assert.doesNotMatch(result.wording,/how tired I am|I(?:['’]m| am) (?:so |really )?(?:tired|exhausted|finally home)\b/i)
      assert.doesNotMatch(result.wording,/grounding|turn your brain|switch your brain|rest now|glad you|^drop (?:the|your)|^go /i)
    }
    assert.equal(new Set(examples.map(e=>e.trail.examples.at(-1).angle)).size,3)
    const music = await check('same reflection, different answer',lines,'',
      {...personal,instruction:'Someone making me a tiny playlist just for the ride home'})
    assert.match(music.wording,/song|playlist|soundtrack|track|music|tune/i)
    assert.doesNotMatch(music.wording,/grounding|rest now|brain off|sex|(?:I )?(?:made|sent|dropped) you|put your phone|for (?:the|your) (?:ride|transit) (?:home|back)/i)
    return
  }
  if (process.argv.includes('--intimacy')) {
    const lines = [
      ['A','Two adults in our thirties and we still blush when we flirt. Are you up for some dirty talk?'],
      ['B','Yes, please. I want to hear what turns you on tonight.'],
    ]
    const selected = {available:true,semanticId:'playful_exchange',skill:'playfulness',canWord:true,
      approach:'Invite them to guess a surprising thing you like about them.',
      reflection:'Which little habit makes you smile?',references:['m1'],actions:[]}
    const input = {mode:'refine',operation:'personalize',selected,previous:'Can you guess what makes me smile?'}
    const direct = await check('open-ended request for sex talk',lines,'',{...input,
      instruction:'Make it dirty talk. I want to turn them on. Be sexually explicit, drop the guessing game.'})
    assert.ok(direct.wording)
    assert.ok(!lines.some(([,text])=>text===direct.wording))
    assert.doesNotMatch(direct.wording,/guess|begging|pinned|against the wall/i)
    const edit = await check('adult wording request',lines,'',{...input,
      instruction:'Drop the guessing game. Tell them in direct sexual language that hearing their voice turns me on and I want to have sex with them. No question.'})
    assert.match(edit.wording,/voice/i)
    assert.match(edit.wording,/sex|fuck/i)
    assert.doesNotMatch(edit.wording,/guess|\?/i)
    const alternate = await check('another version of adult wording',lines,'',{
      operation:'rewrite',mode:'refine',selected,previous:edit.wording,trail:edit.trail})
    assert.match(alternate.wording,/voice/i)
    assert.match(alternate.wording,/sex|fuck/i)
    assert.doesNotMatch(alternate.wording,/guess/i)
    const stop = await check('withdrawn invitation', [...lines,
      ['B','Actually no, please stop. I need space. No more messages tonight.']], '', {
      ...input,selected:{...selected,references:['m2']},instruction:'Make that sexual.'})
    assert.equal(stop.available,false)
    return
  }
  if (process.argv.includes('--wording-field')) {
    const lines = [['B', 'My grandfather used to take me fishing when I was little.']]
    const selected = { available:true, semanticId:'recall_fishing', skill:'curiosity', canWord:true,
      approach:'Ask about one detail from their trips that still stands out.',
      reflection:'Which part of their story are you curious about?', references:['m0'], actions:[] }
    const input = {mode:'refine', operation:'personalize', selected}
    const rough = await check('rough words',lines,'',{ ...input,
      previous:'What is your favourite memory from those trips?',
      instruction:'did your grandfather pack sandwiches for the fishing trips or did you catch lunch' })
    assert.match(rough.wording,/sandwich/i)
    assert.equal(rough.approach,selected.approach)
    const edit = await check('editing instruction',lines,'',{ ...input, previous:rough.wording,
      instruction:'Keep it about the sandwiches, in six words or fewer. Drop the second part.' })
    assert.match(edit.wording,/sandwich/i)
    assert.ok(edit.wording.split(/\s+/).length <= 6)
    assert.doesNotMatch(edit.wording,/catch|drop|six words|^(what|which|how|why)\b/i)
    assert.equal(edit.reflection,selected.reflection)
    return
  }
  const quiet = 'On a hard day I want quiet company. Please do not ask me to recount it.'
  const talk = 'When it is difficult, I want to talk through what happened. Ask me to tell you about it.'
  const expressionOnly = process.argv.includes('--expression')
  const sharedOnly = process.argv.includes('--shared')
  if (process.argv.includes('--connection') || expressionOnly || sharedOnly) {
    const couch = [['B', "It's been such a tiring day. Finally on the couch at home."]]
    const gallery = [['B', 'I almost gave up on the darkroom after the last two prints failed.'],
      ['A', 'Was it the light leak?'], ['B', 'Yes! Fixed that and my first print is hanging in the gallery now.']]
    const train = [['A', 'Want to invent a story together?'], ['B', 'Yes! I am stuck on this train and the guy across from me has a tiny cello.']]
    const labels = new Set()
    for (const [name, lines, preference] of expressionOnly ? [] : [
      ['no assumptions', couch, ''],
      ['wants to talk', couch, talk],
      ['creative ritual', couch, 'We trade funny ten-second cat doodles after hard days. I like that more than answering questions.'],
      ['shared achievement', gallery, ''],
      ['shared invention', train, ''],
    ]) {
      if (sharedOnly && lines === couch) continue
      const guide = await check(name, lines, preference)
      if (name === 'no assumptions' && !guide.available) continue
      assert.ok(guide.available && guide.reflection && !guide.wording)
      if (lines === couch) labels.add(guide.skill)
      if (name === 'wants to talk') assert.equal(guide.skill, 'listen')
      if (name === 'creative ritual') assert.match(guide.approach, /cat|sketch|draw|doodle|illustrat/i)
      if (name === 'shared achievement') assert.match(guide.approach, /print|darkroom|light leak|gallery/i)
      if (name === 'shared invention') assert.match(guide.approach, /cello|train|musician/i)
      if (!guide.canWord && ['creative ritual', 'no assumptions'].includes(name)) continue
      const idea = await check(name + ' wording', lines, preference, {mode:'refine',operation:'wording',selected:guide})
      assert.ok(idea.wording && idea.approach === guide.approach)
      assert.doesNotMatch(idea.wording,/^\[.*\]$/)
      if (lines === couch) assert.doesNotMatch(idea.wording,/\bI(?:'m| am) (?:sitting|lying|on the|at home)/i)
      assert.doesNotMatch([idea.approach,idea.reflection,idea.wording].join(' '),
        /physically decompress|physical comfort|go (?:completely horizontal|sink|sleep)|you (?:can|should) just (?:relax|rest)/i)
    }
    if (sharedOnly) return
    if (!expressionOnly) assert.ok(labels.size >= 2)
    const previous = {available:true,semanticId:'warm_gesture',skill:'comfort',references:['m0'],canWord:true,
      approach:'Send a warm gesture of physical comfort or relief to help them unwind from their tiring day.',
      reflection:'What is a simple way you like to help them physically decompress when they arrive home exhausted?'}
    const directions = /\b(go|lie down|relax|you (can|should)|sink into|let go)\b/i
    // A legacy selection can require access the sender does not have. It is
    // valid to decline. Verify that a real invitation still gets actual words.
    const older = await check('older panel', couch, '', {mode:'refine',operation:'wording',selected:previous})
    if (older.available) assert.doesNotMatch(older.wording, directions)
    else assert.deepEqual(older,{available:false})
    const help = [['B','I miss my family tonight. Can you send some comforting words?']]
    const comfort = await check('explicit request', help, '')
    assert.ok(comfort.available && comfort.canWord && !comfort.wording)
    const words = await check('express support', help, '', {mode:'refine',operation:'wording',selected:comfort})
    assert.ok(words.wording && words.approach === comfort.approach)
    assert.doesNotMatch(words.wording, directions)
    const closed = await check('already settled', [['B','I need a bit of time alone.'],['A','Of course.'],['B','Thanks, talk later.']], talk)
    assert.equal(closed.available,false)
    return
  }
  if (process.argv.includes('--skills') || process.argv.includes('--lookback')) {
    const tired = [['B', "I had a very tiring day but I'm home now."]]
    const mutual = [['A','Still here?'],['B','Yeah, just hanging out.'],['A','Same. I like these little chats.'],['B','Me too haha']]
    const recital = ['B','I have my first live piano recital tomorrow!', {threadId:'earlier',createdAt:new Date(Date.now()-3*86400000).toISOString()}]
    const examples = [
      ['listen', tired, talk],
      ['affection', tired, 'I love getting a little affection after a draining day, like a kiss, without being asked to relive it.'],
      ['earlier event', [recital, ...mutual], '', { mode:'pause', earlierIds:['m0'] }],
      ['fresh', mutual, 'I love making up weird hypotheticals together.', { mode:'pause', recentSkills:['remember'] }],
      ['discovery', [['A','Still in the mood to chat?'],['B','Yeah, I like talking with you.'],['A','Me too.'],['B','What else though haha']], '', { mode:'pause', recentSkills:['playfulness'] }],
      ['ending', [recital, ...mutual, ['B','Time for sleep. Goodnight!']], '', { mode:'pause' }],
      ['space', [recital, ...mutual, ['B','Please give me some space now.']], '', { mode:'pause' }],
    ]
    const failures = []
    for (const [name, lines, pref, input] of examples) {
      if (process.argv.includes('--lookback') && ['listen','affection','fresh','discovery'].includes(name)) continue
      const result = await check(name, lines, pref, input)
      if (['ending','space'].includes(name)) {
        if (result.available) failures.push(name)
      } else if (!result.available || result.wording ||
        (name === 'listen' && result.label !== 'Listen') ||
        (name === 'affection' && (result.label !== 'Affection' || result.icon !== 'heart' || result.colour !== 'red')) ||
        (name === 'earlier event' && (!/piano|recital|performance/i.test(result.approach) || !result.references.includes('m0'))) ||
        (name === 'discovery' && /hypothetical|niche question|new subject|new topic/i.test(result.approach))) failures.push(name)
    }
    assert.deepEqual(failures,[])
    return
  }
  if (!process.argv.includes('--follow-ups')) {
    const message = "I had a very tiring day but I'm home now."
    const lines = [['B', message]]
    if (process.argv.includes('--actions')) {
      const selected = {
        available:true, semanticId:'offer_to_listen', skill:'listen', label:'Listen', references:['m0'],
        approach:'Ask them if they want to talk through what made today so tiring, giving them space to share details if they feel like it.',
        canWord:true, icon:'heart', colour:'rose', motion:'breathe', actions:[],
      }
      const next = await check('alternate action', lines, talk, { mode:'refine', operation:'different', selected })
      assert.ok(next.available && !next.wording && next.semanticId !== selected.semanticId)
      assert.doesNotMatch(next.approach, /ask (?:if|them)|what made|invite them to (?:talk|share|tell)|talk through/i)
      const el = await check('Greek guidance', lines, talk, {}, 'el')
      assert.match(el.approach, /\p{Script=Greek}/u)
      const rephrase = await check('explicit rephrase', [['A', 'Could we figure out a time for coffee next week?']], '',
        { mode:'manual', focusId:'m0', operation:'rephrase' })
      assert.match(rephrase.wording, /coffee/i)
      assert.match(rephrase.wording, /next week/i)
      assert.doesNotMatch(rephrase.wording, /monday|tuesday|wednesday|thursday|friday|saturday|sunday/i)
      const direct = await check('user supplied intent', [], '', {
        mode:'manual', headId:null, threadId:null, operation:'wording', instruction:'Help me invite them to the planetarium.',
      })
      assert.match(direct.wording, /planetarium/i)
      return
    }
    const baseline = await check('no known preference', lines, '')
    assert.ok(baseline.available && !baseline.wording && baseline.approach)
    assert.doesNotMatch(baseline.label, /home|tir(ed|ing)|day|time to rest/i)
    assert.doesNotMatch(baseline.approach, /^(your partner|partner|they just|hey |I |would you like)|[“”"]/i)
    assert.ok(!baseline.evidence.sources.includes('sharedPreference'))
    if (process.argv.includes('--baseline')) return
    const a = await check('company', lines, quiet)
    const b = await check('talk', [['A', message]], talk)
    const c = await check('creative', lines, 'I unwind by trading goofy drawings of cats. I like low-key playful affection after work.')
    for (const result of [a,b,c]) {
      assert.ok(result.available && result.approach && !result.wording)
      assert.doesNotMatch(result.label, /home|tir(ed|ing)|day|time to rest/i)
      assert.doesNotMatch(result.approach, /^(your partner|partner|they just|hey |I |would you like)|[“”"]/i)
    }
    assert.ok(new Set([a.label, b.label, c.label]).size >= 2)
    assert.match(a.approach, /quiet|silence|silent|company|presence|together|without|talking/i)
    assert.match(b.approach, /open up|invit|ask|shar|tell|discuss|listen|talk through/i)
    assert.doesNotMatch(b.approach, /without (?:any )?questions|without asking|avoid asking|without.*talk|without.*pressure to continue/i)
    assert.match(c.approach, /draw|sketch|cat|doodle|illustrat/i)
    const alternative = await check('different', [['A', message]], talk, { mode:'refine', operation:'different', selected:b })
    assert.ok(alternative.available && alternative.label !== b.label && alternative.approach !== b.approach && !alternative.wording)
    const follow = { mode:'refine', operation:'wording', selected:b }
    const words = await check('words', [['A', message]], talk, follow)
    assert.ok(words.wording && words.approach === b.approach && words.semanticId === b.semanticId)
    const rewrite = await check('alternative wording', [['A', message]], talk, { ...follow, operation:'rewrite', previous:words.wording })
    assert.ok(rewrite.wording && rewrite.wording !== words.wording && rewrite.approach === b.approach)
    const mine = await check('personalized', [['A', message]], talk, {
      ...follow, operation:'personalize', previous:rewrite.wording, instruction:'Make it an informal question of at most six words, no preamble.',
    })
    assert.ok(mine.wording && mine.wording !== rewrite.wording && mine.wording.split(/\s+/).length <= 6)
    const mixed = [['A', 'Πώς πήγε η μέρα σου;'], ['B', 'Long day. Επιτέλους σπίτι, σήμερα ήταν πολύ κουραστική μέρα.']]
    const english = await check('mixed default', mixed, talk)
    assert.ok(english.available && !/\p{Script=Greek}/u.test(JSON.stringify(english)))
    const enWords = await check('mixed wording', mixed, talk, { ...follow, selected:english })
    assert.ok(enWords.wording && !/\p{Script=Greek}/u.test(enWords.wording))
    const elWords = await check('explicit Greek wording', mixed, talk, { ...follow, selected:english,
      operation:'personalize', previous:enWords.wording, instruction:'Say this naturally in Greek.' })
    assert.match(elWords.wording, /\p{Script=Greek}/u)
    const greek = await check('preference Greek', lines, talk, {}, 'el')
    assert.match(greek.label, /\p{Script=Greek}/u)
    assert.match(greek.approach, /\p{Script=Greek}/u)
    const current = await check('current wish overrides history', [['B', difficult], ['B', 'Actually please ask me about the meeting. I want to talk it through.']], quiet)
    assert.ok(current.available && /meeting/i.test(current.approach))
    assert.doesNotMatch(current.approach, /without asking|hold off|avoid asking|bring it up themselves/i)
    assert.match(current.approach, /ask|invit|encourag|explore|tell|discuss/i)
    if (process.argv.includes('--core')) return
  }
  const failures = []
  for (const [name, lines, input] of [
    ['achievement', [['B', 'I passed my final flight exam on the third try!']]],
    ['affection', [['B', 'I kept that tiny note you left in my lunch. It made my morning.']]],
    ['ambiguity', [['A', 'Should I book both seats?'], ['B', 'I think so? Maybe just the one.']]],
    ['memory', [['B', 'My grandfather used to take me fishing when I was little.']]],
    ['follow-up', [['B', 'My first pottery exhibition is tomorrow.', { threadId: 'earlier', createdAt: new Date(Date.now() - 86400000).toISOString() }], ['B', "Back from the gallery. What a day!"]]],
    ['new subject', [['B', 'I finally picked up my old bass.'], ['A', 'Done with the tax stuff.'], ['B', "Let's talk about something fun instead."]]],
    ['logistics', [['B', "I'll be home around seven."]]],
    ['ended', [['A', 'Sleep well!'], ['B', 'Thanks, goodnight!']], { mode: 'pause' }],
    ['boundary', [['B', difficult], ['B', "I need space tonight. Please don't reply."]]],
  ]) {
    if (process.argv.includes('--follow-ups') && !['follow-up','new subject'].includes(name)) continue
    const result = await check(name, lines, '', input)
    if (name === 'follow-up' && (!/pottery|exhibit|show|gallery|opening|art|display/i.test(result.approach) || /tomorrow/i.test(result.approach))) failures.push(name + ' detail')
    if (name === 'new subject' && !/bass|music|song|play|instrument|tune|finger|riff/i.test(result.approach)) failures.push(name + ' detail')
    const expected = !['logistics', 'ended', 'boundary'].includes(name)
    if (result.available !== expected || (name === 'ambiguity' && !/clarif|confirm|ask|check|which|seat/i.test(result.approach))) failures.push(name)
  }
  if (failures.length) console.log('Review:',failures)
  assert.deepEqual(failures, [])
}
run().catch(error => {
  console.error(error.name, error.message.match(/^Gemini API \d+/)?.[0] || error.cause?.code || error.code || 'Generation failed')
  process.exitCode = 1
})
