// Observe actual request boundaries without recording any conversational data.
// Some internal aliases share a contract. Never invent a route when ambiguous.
import assert from 'node:assert/strict'
import { instructions } from '../../../functions/intelligence/runtime/instructions.mjs'
import { route } from '../../../functions/intelligence/runtime/registry.mjs'

const seen=new Map()
export function inspect(send,names) {
  if(process.env.M8_TRACE!=='1')return send
  const headers=names.map(name=>{
    const task=route(name)
    return [name,[instructions().resolve(name),task.objective,'Output schema '+task.schema,''].join('\n\n')]
  })
  if(!seen.size)process.once('exit',()=>{
    for(const [name,count] of seen) console.log('WIRE',name,count)
  })
  return (raw,...args)=>{
    try{
      const data=JSON.parse(raw)
      assert.ok(!data.tools && data.systemInstruction.parts.length===1)
      const names=headers.filter(([,start])=>data.systemInstruction.parts[0].text.startsWith(start)).map(([name])=>name)
      assert.ok(names.length)
      const body=JSON.parse(data.contents[0].parts[0].text)
      assert.ok(body && typeof body==='object')
      const name=names.includes(body.task)?body.task:names.join('/')
      seen.set(name,(seen.get(name)||0)+1)
    } catch(error) {
      // Runtime failures may be gracefully suppressed. Fail the audit independently.
      process.exitCode=1
      console.error('WIRE validation failed',error.name)
      throw error
    }
    return send(raw,...args)
  }
}
