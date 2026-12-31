// No live credential or remote project is ever needed, even for an error case.
import { inspect } from './m8/inspect.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { commitRevision } from '../../functions/intelligence/events/revisions.mjs'

const project = 'demo-staie-orb'
const local = /^(127\.0\.0\.1|localhost):[0-9]+$/
export function guard(env = process.env) {
  assert.equal(env.GCLOUD_PROJECT,project)
  assert.match(env.FIRESTORE_EMULATOR_HOST || '',local)
  if (env.FIREBASE_AUTH_EMULATOR_HOST) assert.match(env.FIREBASE_AUTH_EMULATOR_HOST,local)
  for (const key of ['GOOGLE_APPLICATION_CREDENTIALS','GEMINI_API_KEY','GOOGLE_API_KEY','FIREBASE_TOKEN','VITE_GEMINI_KEY'])
    assert.ok(!env[key],'Unexpected credential configuration')
  if (env.FIREBASE_CONFIG) assert.equal(JSON.parse(env.FIREBASE_CONFIG).projectId,project)
  assert.ok(!process.argv.includes('--live'))
}

export const additionalTasks = ['createPlay','offerPlay','hostPlay','joinPlay','explore','expressPrivately','initiative','significance','followThrough','truthsTheme','questIdea','negotiation']
export const tasks = ['guide','incoming','own','express','risk','draftRisk','learn','perspective','continuity',
  'duo','playGenerator','exchangeGenerator','sillyPrompts','weeklyDigest','teachMe','passTheBall']
export const response = value => ({candidates:[{content:{parts:[{text:JSON.stringify(value)}]}}]})

export function install(send) {
  guard()
  const load = createRequire(new URL('../../functions/index.js',import.meta.url))
  const config = load('./intelligence/policy.cjs')
  assert.equal(config.getPolicy().enabled,false)
  const policy = { enabled:true, everyday:true, experiences:true, targets:[{tasks:[...tasks,...additionalTasks], approved:true, model:'fixture', adapter:'memory',version:1,send:inspect(send,[...tasks,...additionalTasks])}] }
  config.getPolicy = () => policy
  const functions = load('./index.js')
  const db = load('firebase-admin/firestore').getFirestore()
  const call = (name,uid,data) => functions[name].run({auth:uid ? {uid} : null,data:{version:1,...data}})
  return { functions,db,policy,call }
}

export const envelope = (view,contactUid) => ({version:1,contactUid,generation:view.generation,controlRevision:view.scopeRevision})

export async function activate(runtime,uid,contactUid,linkVersion,choices,preferences) {
  const {call} = runtime
  const current = await call('intelligenceControls',uid,{contactUid,linkVersion})
  if (!choices) return current
  return call('intelligenceControls',uid,{contactUid,linkVersion,choices,preferences,
    generation:current.generation,revision:current.revision})
}

export async function seedLinked(runtime, users, lines) {
  const {db} = runtime
  const choices = {conversation:true,automatic:true}
  for (const [i,user] of users.entries()) {
    await activate(runtime,user.uid,users[1-i].uid,user.linkVersion,choices,user.preferences)
  }
  const [a,b] = users
  const current = await activate(runtime,a.uid,b.uid,a.linkVersion)
  for (const line of lines) {
    await commitRevision(db,line.user,{contactUid:line.user===a.uid ? b.uid : a.uid,
      generation:current.generation,type:'create',expected:0,turnId:line.id,operationId:line.id,
      threadId:line.threadId,text:line.text},Date.parse(line.createdAt))
  }
  return envelope(current,b.uid)
}
