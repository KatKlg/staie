// Offline artifact proof against the pinned Firebase CLI packager. Do not load
// project configuration, runtime environment or credentials from the CLI.
import assert from 'node:assert/strict'
import { realpathSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const cli = realpathSync(execFileSync('which',['firebase'],{encoding:'utf8'}).trim())
const {prepareFunctionsUpload} = createRequire(cli)('../deploy/functions/prepareFunctionsUpload.js')
const {functions:[config]} = JSON.parse(readFileSync('firebase.json'))
assert.equal(config.source,'functions')
const {pathToSource} = await prepareFunctionsUpload(process.cwd(),resolve(config.source),config,[])
const paths = execFileSync('unzip',['-Z1',pathToSource],{encoding:'utf8'}).split('\n')
const prefix = 'intelligence/instructions/'
const manifest = JSON.parse(readFileSync(config.source+'/'+prefix+'manifest.json'))
for (const name of ['manifest.json',...Object.keys(manifest.sha256)]) {
  const path = prefix+name
  assert.ok(paths.includes(path))
  assert.deepEqual(execFileSync('unzip',['-p',pathToSource,path]),readFileSync(config.source+'/'+path))
}
assert.equal(paths.some(path=>/(^|\/)\.env/.test(path)),false)
assert.equal(Object.keys(manifest.sha256).length,24)
console.log('PASS RI01 Firebase Functions source archive includes the manifest and all 24 instruction modules')
