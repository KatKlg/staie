import test from 'node:test'
import assert from 'node:assert/strict'
import { textTarget,transcription } from '../../../functions/intelligence/providers/gemini.mjs'
import { creativeMedia } from '../../../functions/intelligence/providers/creative.mjs'
import { inference } from '../../../functions/intelligence/runtime/provider.mjs'
import { instructions } from '../../../functions/intelligence/runtime/instructions.mjs'
import { route } from '../../../functions/intelligence/runtime/registry.mjs'
import { response,tasks,additionalTasks } from '../fixtures.mjs'
import { post } from '../../../functions/intelligence/providers/http.mjs'

const signal=new AbortController().signal
const config={responseMimeType:'application/json',maxOutputTokens:300}
const client=transport=>({key:async()=>'synthetic',transport})
const success=(r=response({ok:true}),modelVersion='gemini-3.1-flash-lite')=>Response.json({modelVersion,...r})
test('RI02/03/09 every allowlisted route, real trusted headers, retries, redacted usage and no auto-approval',async()=>{
  for (const name of [...tasks,...additionalTasks,'catalogDesign']) {
    const metrics=[],requests=[]
    const adapter=textTarget(client(async(url,o)=>{
      assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent')
      assert.equal(o.headers['x-goog-api-key'],'synthetic')
      assert.equal(o.redirect,'error')
      requests.push(o.body)
      if(requests.length===1)return new Response('provider detail',{status:429})
      const r=response({ok:true})
      r.candidates[0].finishReason='STOP'
      return success({...r,usageMetadata:{promptTokenCount:123,candidatesTokenCount:20,thoughtsTokenCount:5,cachedContentTokenCount:0,totalTokenCount:148}})
    }),[name])
    assert.equal(adapter.approved,false)
    const target={...adapter,approved:true}
    const policy={enabled:true,targets:[target,{...target,version:2}],observe:e=>metrics.push(e)}
    let rechecks=0
    const call=inference({policy,name,validate:async()=>{rechecks++}})
    const data={contents:[{role:'user',parts:[{text:JSON.stringify(name==='catalogDesign'?{scope:'global'}:{message:'untrusted marker'})}]}],generationConfig:config}
    await call(JSON.stringify(data))
    assert.equal(requests.length,2)
    assert.equal(requests[0],requests[1])
    const raw=JSON.parse(requests[0]), header=raw.systemInstruction.parts[0].text
    assert.ok(header.includes(instructions().resolve(name)) && header.includes(route(name).schema))
    assert.ok(!header.includes('untrusted marker'))
    assert.deepEqual(raw.contents,data.contents)
    assert.equal(rechecks,3)
    assert.equal(metrics[0].status,'capacity')
    assert.deepEqual(['inputTokens','outputTokens','thinkingTokens','cachedTokens','totalTokens'].map(k=>metrics[1][k]),[123,20,5,0,148])
    assert.doesNotMatch(JSON.stringify(metrics),/provider detail|untrusted marker|synthetic/)
    await assert.rejects(target.send(JSON.stringify({...raw,tools:[]}),signal))
  }
  assert.throws(()=>textTarget(client(),['risk','catalogDesign']))
})
test('M8 provider transport rejects refusal, wrong model, oversized body, non-JSON and abort',async()=>{
  const send=transport=>post(client(transport),'https://example.invalid','{}',signal,{limit:8})
  for(const reply of [new Response('bad'),Response.json({excess:true}),new Response('secret',{status:403})])
    await assert.rejects(send(async()=>reply),e=>!e.message.includes('secret'))
  const c=new AbortController()
  c.abort()
  await assert.rejects(post(client(()=>assert.fail()),'https://example.invalid','{}',c.signal))
  const voice=transcription(client(async()=>success({promptFeedback:{blockReason:'SAFETY'}})),async()=>({mime:'audio/wav',bytes:wave()}))
  await assert.rejects(voice.readAndTranscribe('users/u/media/a.wav',signal),{code:'refused'})
  const wrong=transcription(client(async()=>success({candidates:[{finishReason:'STOP',content:{parts:[{text:'{}'}]}}]},'other')),async()=>({mime:'audio/wav',bytes:wave()}))
  await assert.rejects(wrong.readAndTranscribe('users/u/media/a.wav',signal),{code:'unavailable'})
})
function wave(){
  const b=Buffer.alloc(364)
  b.write('RIFF');b.writeUInt32LE(356,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20)
  b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(320,40)
  return b
}
test('M8 transcription and two creative transports require separate approvals and validated results',async()=>{
  const t=transcription(client(async(url,o)=>{
    assert.doesNotMatch(o.body,/users\//)
    const r=response({text:'Καλημέρα'})
    r.candidates[0].finishReason='STOP'
    return success(r)
  }),async()=>({mime:'audio/wav',bytes:wave()}))
  assert.equal(t.approved,false)
  assert.equal(await t.readAndTranscribe('users/u/media/a.wav',signal),'Καλημέρα')
  await assert.rejects(t.readAndTranscribe('users/u/../x.wav',signal))
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZsAAAAASUVORK5CYII='
  let calls=0
  const image=client(async(url,opts)=>{
    calls++
    assert.match(url,/flash-image:generateContent$/)
    assert.equal(JSON.parse(opts.body).generationConfig.imageConfig.imageSize,'2K')
    return success({candidates:[{finishReason:'STOP',content:{parts:[{inlineData:{mimeType:'image/png',data:png}}]}}]},'gemini-3.1-flash-image')
  })
  const sound={euZeroRetention:true,...client(async(url,opts)=>{
    calls++
    assert.match(url,/api.eu.residency.elevenlabs.io.*enable_logging=false/)
    assert.equal(JSON.parse(opts.body).duration_seconds,3)
    const b=Buffer.alloc(80)
    b.set([255,251,144,0])
    return new Response(b,{headers:{'content-type':'audio/mpeg'}})
  })}
  const r={v:1,type:'image',quality:'rich',brief:'A small stone',maximumBytes:716800,maximumSeconds:15,purpose:'object'}
  let allow=false,safe=false
  const media=creativeMedia({image,sound,allow:()=>allow,review:()=>({safe,redistribution:true,license:'fixture only',seconds:3})})
  assert.equal(media.approved,false)
  await assert.rejects(media.send(r,signal))
  assert.equal(calls,0)
  allow=true
  await assert.rejects(media.send(r,signal),{code:'refused'})
  safe=true
  assert.equal((await media.send(r,signal)).mime,'image/png')
  assert.equal((await media.send({...r,type:'sound',purpose:'ambience',quality:'light'},signal)).seconds,3)
  await assert.rejects(media.send({...r,type:'sound',purpose:'cue'},signal))
  assert.equal(calls,3)
})
