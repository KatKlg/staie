// Shared validation primitives. Only public, stable reason codes may cross the handler boundary.
import { createHash } from 'node:crypto'
export const version = 1
// Firestore snapshots need not preserve insertion order.
function canonical(_, value) {
  if (!object(value)) return value
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
}
export const fingerprint = value => createHash('sha256').update(JSON.stringify(value, canonical)).digest('hex')
export const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value) && !/^__.*__$/.test(value)
export const object = value => !!value && typeof value === 'object' && !Array.isArray(value)
export const only = (input, fields) => object(input) && Object.keys(input).every(k => fields.includes(k))
export const text = (value, limit = 800) => typeof value === 'string' && value.trim() && value.length <= limit
export class Fault extends Error {
  constructor(code) { super(code); this.code = code }
}
export function check(value, code = 'invalid-argument') {
  if (!value) throw new Fault(code)
}
const safeCodes = new Set(['invalid-argument','invalid-route','invalid-instructions','invalid-result',
  'unauthenticated','permission-denied','unavailable','stale','capacity','timeout','refused','cancelled','context-limit'])
export const reason = error => error instanceof Fault && safeCodes.has(error.code) ? error.code : 'unavailable'
export const transient = new Set(['unavailable', 'timeout', 'capacity'])
