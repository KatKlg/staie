// MARK: - Brief and output review are independent of provider claims.
// Only explicitly cleared, impersonal briefs may leave this process.
import { check, text } from '../contracts.mjs'
import { container } from '../experiences/engine/containers.mjs'
import { generate } from './gemini.mjs'
import { post } from './http.mjs'

async function illustration(client,request,signal) {
  const size=request.quality==='light'?(client.model?'1K':'512px'):'2K'
  const result=await generate(client,client.model||'gemini-3.1-flash-image',JSON.stringify({
    contents:[{role:'user',parts:[{text:request.brief}]}],
    generationConfig:{maxOutputTokens:4096,responseModalities:['IMAGE'],imageConfig:{aspectRatio:'1:1',imageSize:size}}
  }),signal,1200000)
  const parts=result.candidates[0].content.parts.filter(p=>!p.thought)
  const item=parts[0]?.inlineData
  check(parts.length===1 && item && typeof item.data==='string','invalid-result')
  const bytes=Buffer.from(item.data,'base64')
  check(bytes.toString('base64')===item.data && container(bytes,item.mimeType)==='photo','invalid-result')
  return {bytes,mime:item.mimeType}
}

async function effect(client,request,signal) {
  check(client?.euZeroRetention===true && ['ambience','effect'].includes(request.purpose),'unavailable')
  const body={model_id:'eleven_text_to_sound_v2',text:request.brief,duration_seconds:request.quality==='light'?3:10}
  const bytes=await post(client,'https://api.eu.residency.elevenlabs.io/v1/sound-generation?enable_logging=false&output_format=mp3_44100_128',
    JSON.stringify(body),signal,{audio:true,limit:request.maximumBytes})
  check(container(bytes,'audio/mpeg')==='audio','invalid-result')
  return {bytes,mime:'audio/mpeg'}
}

export function creativeMedia({image,sound,allow,review,costMicros,dailyLimitMicros}) {
  const types=[...(image?['image']:[]),...(sound?.euZeroRetention?['sound']:[])]
  return {types,approved:false,version:'google31-eleven2-v1',costMicros,dailyLimitMicros,
    supports:s=>s.type==='image'||['effect','ambience'].includes(s.purpose),
    async send(request,signal) {
      check(types.includes(request.type) && request.v===1 && text(request.brief,300) &&
        ['light','rich'].includes(request.quality) && request.maximumBytes<=700*1024 &&
        typeof review==='function' && typeof allow==='function' && await allow({...request},signal)===true,'permission-denied')
      const output=request.type==='image'?await illustration(image,request,signal):await effect(sound,request,signal)
      check(output.bytes.length<=request.maximumBytes,'context-limit')
      const proof=await review({...request},{...output,bytes:Buffer.from(output.bytes)},signal)
      check(proof?.safe===true && proof.redistribution===true && text(proof.license,120),'refused')
      if (request.type==='sound') {
        check(Number.isFinite(proof.seconds) && proof.seconds>0 && proof.seconds<=Math.min(15,request.maximumSeconds),'invalid-result')
        output.seconds=proof.seconds
      }
      return {...output,safe:true,license:proof.license}
    }}
}
