import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { guard } from './fixtures.mjs'

// Reject accidental use of the developer's production project or credentials.
// Firebase starts only the local database. No Functions emulator, app login or API.
const project = 'demo-staie-orb'
const config = 'firebase.preview.json'
const host = JSON.parse(readFileSync(config)).emulators.firestore
assert.equal(host.host,'127.0.0.1')
const env = { ...process.env, GCLOUD_PROJECT:process.env.GCLOUD_PROJECT || project }
assert.ok(!env.FIRESTORE_EMULATOR_HOST)
guard({...env,FIRESTORE_EMULATOR_HOST:host.host+':'+host.port})
const run = (binary,args) => execFileSync(binary,args,{stdio:'inherit',env})
run(process.execPath,['--test','tests/androidUpdate.test.mjs','tests/webPush.test.mjs','tests/assistance.test.mjs','tests/chatLinks.test.mjs','tests/intelligence/pack.test.mjs','tests/intelligence/longitudinal.test.mjs',
  ...readdirSync('tests/intelligence/m8').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/intelligence/m8/'+f),
  ...readdirSync('tests/intelligence/engine').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/intelligence/engine/'+f)])
run(process.execPath,['tests/intelligence/package.mjs'])
run('firebase',['emulators:exec','--config',config,'--project',project,'--only','firestore',
  'node tests/assistance.firestore.mjs && node tests/intelligence/routes.mjs && node tests/intelligence/risk.mjs && node tests/intelligence/knowledge.mjs && node tests/intelligence/everyday.mjs && node tests/intelligence/experiences.mjs && node tests/intelligence/initiative.mjs && node tests/intelligence/perspective.mjs && node tests/intelligence/engine/transactions.mjs && node tests/intelligence/engine/review.mjs && node tests/intelligence/m8/restore.mjs && node tests/intelligence/load.mjs'])
