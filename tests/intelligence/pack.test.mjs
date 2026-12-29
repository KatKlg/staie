import assert from 'node:assert/strict'
import test from 'node:test'
import { cpSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
import { loadPack } from '../../functions/intelligence/runtime/instructions.mjs'
import { route } from '../../functions/intelligence/runtime/registry.mjs'
import { guard, tasks, additionalTasks } from './fixtures.mjs'
import { assistanceInput, triggerFor } from '../../src/lib/assistanceTiming.js'

test('RI01 pinned manifest, missing or tampered text and unknown tasks', () => {
  const local = mkdtempSync(join(tmpdir(),'staie-pack-'))
  const url = pathToFileURL(local+'/')
  try {
    const load = () => loadPack(url)
    assert.throws(load,/invalid-instructions/)
    cpSync(new URL('../../functions/intelligence/instructions/',import.meta.url),local,{recursive:true})
    const pack = load()
    assert.equal(pack.version,'1.0-proposed')
    for (const task of [...tasks,...additionalTasks]) assert.ok(pack.resolve(task).length > 1000)
    for (const invalid of ['constructor','__proto__','turnAnalyst']) assert.throws(()=>route(invalid),/invalid-route/)
    writeFileSync(join(local,'capabilities/A02.md'),'changed')
    assert.throws(load,/invalid-instructions/)
    writeFileSync(join(local,'manifest.json'),'{}')
    assert.throws(load,/invalid-instructions/)
  } finally { rmSync(local,{recursive:true,force:true}) }
})

test('Isolated runner refuses external or credentialed environments', () => {
  const safe = {GCLOUD_PROJECT:'demo-staie-orb',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8080'}
  guard(safe)
  for (const value of [{GCLOUD_PROJECT:'other'},{FIRESTORE_EMULATOR_HOST:'remote.invalid:8080'},
    {GEMINI_API_KEY:'fake'},{FIREBASE_CONFIG:'{"projectId":"other"}'}]) assert.throws(()=>guard({...safe,...value}))
})

test('R1 and R5 everyday timing and draft separation including own-input refinement', () => {
  const now = Date.now()
  for (const uid of ['a','b']) for (const drafts of [true,false]) for (const text of ['Idiot.','You are a fool.','You absolute idiot.']) {
    const head = {user:uid,createdAt:new Date(now).toISOString(),text,id:1}
    const settings = {proactive:true,drafts}
    assert.equal(triggerFor({head,uid,draft:'',settings,now}),null)
    assert.equal(triggerFor({head,uid:'other',draft:'',settings,now}),'incoming')
    const args = {contactUid:'peer',head,focusId:1,mode:'manual',operation:'wording',instruction:'My idea',draft:'CANARY',settings}
    assert.equal('draft' in assistanceInput(args),drafts)
    const restricted = {...settings,effective:{own:true,conversation:false},generation:'session',scopeRevision:'r'}
    for (const mode of ['manual','refine']) {
      const own = assistanceInput({...args,mode,settings:restricted})
      assert.equal(own.own,true)
      assert.doesNotMatch(JSON.stringify(own),/CANARY|focusId|headId|threadId/)
    }
  }
})
