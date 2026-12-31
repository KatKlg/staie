// Only Cloud Functions in Staie's existing project may use the live policy.
const disabled=Object.freeze({enabled:false,targets:Object.freeze([])})
const live=()=>process.env.GCLOUD_PROJECT==='getstaie' && !!process.env.K_SERVICE && !process.env.FUNCTIONS_EMULATOR
const {geminiApiKey}=require('../gemini.cjs')
exports.secrets=[geminiApiKey]
let instance
exports.getPolicy=()=>{
  if(!live())return disabled
  if(instance)return instance
  const {getFirestore}=require('firebase-admin/firestore')
  const {getStorage}=require('firebase-admin/storage')
  const {textTarget,transcription}=require('./providers/gemini.mjs')
  const {flash,helium}=require('./providers/budget.mjs')
  const {personalTasks}=require('./runtime/registry.mjs')
  const client={key:async()=>geminiApiKey.value(),ledger:getFirestore()}
  const complex=['perspective','explore','expressPrivately','createPlay','offerPlay','hostPlay','joinPlay',
    'exchangeGenerator','playGenerator','duo','passTheBall','sillyPrompts','teachMe','truthsTheme','questIdea','negotiation']
  const target=(names,model)=>({...textTarget(client,names,model),approved:true})
  const speech=transcription(client,async path=>{
    const f=getStorage().bucket().file(path)
    const [meta]=await f.getMetadata()
    if(Number(meta.size)>10*1024*1024)throw Error('Size limit')
    return {mime:meta.contentType,bytes:(await f.download())[0]}
  },flash)
  instance={enabled:!!geminiApiKey.value(),writer:true,engine:true,experiences:true,knowledge:true,
    onboarding:true,perspective:true,everyday:true,immediate:true,initiative:true,initiativePush:true,
    targets:[target(personalTasks.filter(t=>!complex.includes(t)),flash),target(complex,helium)],
    transcription:{...speech,approved:true},
    genericCatalog:{enabled:false,approved:false,targets:[textTarget(client,['catalogDesign'],helium)]}}
  return instance
}
