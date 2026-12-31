// Compose trusted text once per task. The transport receives the serialized request,
// never a client-supplied prompt, model or fallback list.
import { check, Fault, id, reason, transient } from '../contracts.mjs'
import { instructions } from './instructions.mjs'
import { route } from './registry.mjs'

export async function bounded(send, ms) {
  const controller = new AbortController()
  let timer
  try {
    return await Promise.race([send(controller.signal), new Promise((_, reject) => {
      timer = setTimeout(() => { controller.abort(); reject(new Fault('timeout')) }, ms)
    })])
  } finally { clearTimeout(timer) }
}

// Each target is explicitly qualified per task and bound to its own transport.
// There are no ambient credentials or implicit provider fallbacks.
export function inference({ policy, name, validate, now = Date.now }) {
  const task = route(name)
  const pack = instructions()
  const trusted = pack.resolve(name)
  const targets = policy.targets.filter(t => t.approved === true && Array.isArray(t.tasks) && t.tasks.includes(name)
    && id(t.adapter) && typeof t.model === 'string' && /^[a-z0-9_.-]{1,100}$/i.test(t.model)
    && Number.isSafeInteger(t.version) && t.version > 0 && typeof t.send === 'function')
  check(policy.enabled && targets.length, 'unavailable')
  const deadline = now() + (task.policy === 'immediate' ? 5000 : task.lane === 'everyday' ? 10000 : 11500)
  let attempts = 0
  return async (body, limit = deadline, writing) => {
    const request = JSON.parse(body)
    const contract = request.systemInstruction?.parts.map(p => p.text).join('\n') || ''
    const header = [trusted, task.objective, 'Output schema ' + task.schema, contract].join('\n\n')
    request.systemInstruction = { parts: [{ text: header }] }
    if (writing === 'express') request.generationConfig.maxOutputTokens = 1800
    const serialized = JSON.stringify(request)
    check(Buffer.byteLength(serialized) <= 192 * 1024, 'context-limit')
    let failure = 'unavailable'
    for (const target of targets) {
      check(++attempts <= 3, 'capacity')
      check(!policy.signal?.aborted,'cancelled')
      check(target.approved && policy.enabled && policy.targets.includes(target),'unavailable')
      await validate()
      const start = now()
      const remaining = Math.min(deadline, limit) - start
      check(remaining > 0, 'timeout')
      const metrics = { task: name, role: task.role, roles:task.roles, schema: task.schema, lane: task.lane,
        version: pack.version, digest: pack.digest, model: target.model, adapter: target.adapter,
        config: target.version, attempt: attempts, systemBytes: Buffer.byteLength(header),
        dataBytes: Buffer.byteLength(JSON.stringify(request.contents)) }
      try {
        const response = await bounded(signal => target.send(serialized, policy.signal ? AbortSignal.any([signal,policy.signal]) : signal), Math.min(5200, remaining))
        await validate()
        check(!policy.signal?.aborted,'cancelled')
        check(target.approved && policy.enabled && policy.targets.includes(target),'unavailable')
        check(now() <= deadline, 'timeout')
        if (response?.promptFeedback?.blockReason || response?.candidates?.[0]?.finishReason === 'SAFETY') throw new Fault('refused')
        check(response?.candidates?.[0]?.content?.parts?.length, 'invalid-result')
        const usage = response.usageMetadata
        if (Number.isSafeInteger(usage?.promptTokenCount)) metrics.inputTokens = usage.promptTokenCount
        if (Number.isSafeInteger(usage?.totalTokenCount)) metrics.totalTokens = usage.totalTokenCount
        for (const [field,key] of [['candidatesTokenCount','outputTokens'],['thoughtsTokenCount','thinkingTokens'],
          ['cachedContentTokenCount','cachedTokens']]) {
          if (Number.isSafeInteger(usage?.[field]) && usage[field]>=0) metrics[key]=usage[field]
        }
        if (/^[a-z0-9._-]{1,100}$/i.test(response.modelVersion||'')) metrics.servedModel=response.modelVersion
        metrics.status = 'received'
        return response
      } catch (error) {
        metrics.status = failure = policy.signal?.aborted ? 'cancelled' : reason(error)
        if (!transient.has(failure)) throw new Fault(failure)
      } finally {
        policy.observe?.({ ...metrics, latencyMs: now() - start })
      }
    }
    throw new Fault(failure)
  }
}
