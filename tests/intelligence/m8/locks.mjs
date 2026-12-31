// Diagnostic preload for the unchanged local T24 workload. No database access
// here. Count SDK callback re-entry, with no request arguments or document IDs.
import { createRequire } from 'node:module'
import { guard } from '../fixtures.mjs'
guard()
const load=createRequire(new URL('../../../functions/index.js',import.meta.url))
const {Firestore}=load('firebase-admin/firestore')
const run=Firestore.prototype.runTransaction
const counts=new Map()
Firestore.prototype.runTransaction=function(handler,...options){
  const site=new Error().stack.match(/functions\/intelligence\/([\w./-]+:\d+):/)?.[1] || 'other'
  if(!counts.has(site))counts.set(site,{started:0,repeated:0,max:0})
  const entry=counts.get(site)
  entry.started++
  let attempts=0
  return run.call(this,function(...args){
    if(++attempts>1)entry.repeated++
    entry.max=Math.max(attempts,entry.max)
    return handler.apply(this,args)
  },...options)
}
process.once('exit',()=>{
  let total=0
  for(const [site,{started,repeated,max}] of counts){
    total+=started
    if(repeated)console.log('RETRY',site,started,repeated,max)
  }
  console.log('TRANSACTIONS',total)
})
