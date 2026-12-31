// One cumulative USD ledger shared across services, cold starts and retries.
// Reserve before dispatch. Uncertain failure and missing usage retain the hold.
import { check } from '../contracts.mjs'
export const cap=5_000_000
export const flash='gemini-3.5-flash-lite',helium='gemini-helium',banana='gemini-nano-banana-2.1'
const rates=new Map([[flash,[.30,2.50]],[helium,[1.50,7.50]],[banana,[1.50,30]]])
const natural=n=>Number.isSafeInteger(n)&&n>=0
function price(model,input,output){
  const [a,b]=rates.get(model)
  return Math.ceil(input*a+output*b)
}
export function maximum(model,body){
  const data=JSON.parse(body),config=data.generationConfig
  check(rates.has(model)&&!data.tools && !data.cachedContent && !config?.candidateCount)
  const output=config.maxOutputTokens
  check(natural(output)&&output>0 && output<=8192)
  // Serialized text bytes overestimate token count. Allow extra framing.
  // Reserve the entire input window for non-text and the highest image rate.
  const media=data.contents.some(c=>c.parts.some(p=>typeof p.text!=='string'))
  return price(model,media?1048576:Buffer.byteLength(body)+2048,output)
}
export async function metered(db,model,body,send){
  const ref=db.doc('intelligenceBudget/cumulative')
  const hold=maximum(model,body)
  await db.runTransaction(async tx=>{
    const row=(await tx.get(ref)).data()
    const used=row?row.committedMicros:0
    check(row?.enabled===true && natural(used)&&!row?.paused && used+hold<=cap,'capacity')
    tx.set(ref,{committedMicros:used+hold,attempts:(row?.attempts||0)+1,capMicros:cap,updatedAt:new Date()},{merge:true})
  })
  const result=await send()
  const u=result.usageMetadata
  if(natural(u?.promptTokenCount)&&natural(u.totalTokenCount)&&u.promptTokenCount>0&&u.totalTokenCount>=u.promptTokenCount){
    const charged=price(model,u.promptTokenCount,u.totalTokenCount-u.promptTokenCount)
    await db.runTransaction(async tx=>{
      const row=(await tx.get(ref)).data()
      check(natural(row?.committedMicros)&&row.committedMicros>=hold,'capacity')
      tx.update(ref,{committedMicros:row.committedMicros-hold+charged,...(charged>hold?{paused:true}:{})})
    })
  }
  return result
}
