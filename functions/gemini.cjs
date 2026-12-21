// Shared provider transport and JSON extraction for all Staie model calls.
const { defineSecret } = require('firebase-functions/params')
const { MODEL_FALLBACKS } = require('./aiPrompts.cjs')

// The Gemini key lives only here, server-side. Clients call the callable
// functions below (signed-in users only) and never see the key or the prompts.
const geminiApiKey = defineSecret('GEMINI_API_KEY')
const apiUrlFor = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

// Tries each model in the fallback chain; 429/503 means that model's quota is
// out for the day and the next one has its own. A 503 sweep across every
// model is usually a seconds-long capacity spike, so after one full pass we
// wait briefly and run the chain once more before giving up.
async function geminiGenerate(body, deadline, task) {
  let result = await geminiGenerateOnce(body, deadline, undefined, task)
  if (deadline && result.retry && deadline - Date.now() > 2000) {
    // One short retry for transient capacity, never repeat a rejected quota.
    await new Promise(resolve => setTimeout(resolve, 600))
    result = await geminiGenerateOnce(body, deadline, [result.retry], task)
  }
  if (!deadline && result.error && /429|503/.test(result.error.message)) {
    await new Promise((resolve) => setTimeout(resolve, 2500))
    result = await geminiGenerateOnce(body, deadline)
  }
  if (result.error) throw result.error
  return result.data
}

async function geminiGenerateOnce(body, deadline, retryModels, task) {
  let retry
  let lastError = null
  // The orb has a short interactive time budget. Never make it wait for the
  // longer retry sweep used for background agents or voice transcription.
  const models = retryModels || (deadline ? ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-flash-lite-latest'] : MODEL_FALLBACKS)
  for (const model of models) {
    if (deadline && Date.now() >= deadline) break
    let payload = body
    if (deadline && model.startsWith('gemini-3.')) {
      const request = JSON.parse(body)
      // A deliberate writing request has to distinguish an answer from
      // an edit and compare potential ideas. Keep proactive checks fast.
      const writing = task === 'express'
      const deliberate = writing && model === 'gemini-3.5-flash-lite'
      request.generationConfig.thinkingConfig = { thinkingLevel: deliberate ? 'low' : 'minimal' }
      if (writing) request.generationConfig.maxOutputTokens = 1800
      payload = JSON.stringify(request)
    }
    let response
    try {
      response = await fetch(`${apiUrlFor(model)}?key=${geminiApiKey.value()}`, {
        method: 'POST',
        ...(deadline ? { signal: AbortSignal.timeout(Math.max(1, Math.min(5200, deadline - Date.now()))) } : {}),
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      })
    } catch (err) {
      lastError = err
      continue
    }
    if (response.status === 429 || response.status === 503 || response.status === 404) {
      // 429/503: quota or capacity, next model has its own. 404: that model
      // id does not exist (or is not enabled for this key) — skip it too.
      if (response.status === 503) retry ||= model
      lastError = new Error(`Gemini API ${response.status} on ${model}`)
      continue
    }
    if (!response.ok) {
      const errBody = await response.text().catch(() => '')
      return { error: new Error(`Gemini API ${response.status}: ${errBody}`) }
    }
    return { data: await response.json() }
  }
  return { retry, error: lastError || new Error('Gemini API: all models unavailable') }
}

// Models sometimes wrap JSON in fences or add a preamble despite being told
// not to. Take the outermost {...} block rather than trusting the whole text.
function extractJson(text) {
  const cleaned = text.replace(/```json|```/g, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end <= start) return cleaned
  return cleaned.slice(start, end + 1)
}

module.exports = { geminiApiKey, geminiGenerate, extractJson }
