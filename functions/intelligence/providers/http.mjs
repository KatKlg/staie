// MARK: - Only reviewed server factories supply endpoints. Never echo upstream errors.
import { check, Fault } from '../contracts.mjs'

export async function post({transport=fetch,key},url,body,signal,{audio=false,limit=1048576}={}) {
  check(typeof key==='function' && signal && !signal.aborted,'unavailable')
  const secret=await key()
  check(typeof secret==='string' && secret.trim() && !signal.aborted,'unavailable')
  try {
    const response=await transport(url,{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal,
      headers:{'content-type':'application/json',[audio?'xi-api-key':'x-goog-api-key']:secret},body})
    if (!response.ok) {
      await response.body?.cancel()
      throw new Fault(response.status===429?'capacity':response.status>=500?'unavailable':'refused')
    }
    const reader=response.body.getReader()
    const bytes=[]
    let n=0
    try {
      check(response.headers.get('content-type')?.split(';')[0]===(audio?'audio/mpeg':'application/json'),'invalid-result')
      for (;;) {
        const {done,value}=await reader.read()
        if (done) break
        n+=value.length
        check(n<=limit,'context-limit')
        bytes.push(value)
      }
    } finally { await reader.cancel() }
    const data=Buffer.concat(bytes)
    if (audio) return data
    try { return JSON.parse(data.toString('utf8')) } catch {throw new Fault('invalid-result')}
  } catch(error) {
    if (signal.aborted) throw new Fault('cancelled')
    throw error instanceof Fault?error:new Fault('unavailable')
  }
}
