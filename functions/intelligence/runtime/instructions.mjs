// Load only immutable server assets. Pin the manifest too, so changing a file and
// its hash together cannot silently change the approved instruction version.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { check, Fault } from '../contracts.mjs'
import { route } from './registry.mjs'

const root = new URL('../instructions/', import.meta.url)
export const digest = '95a815c73db7ee119a22fce6f8f80fdef669a855dc825476c0d4284b8f7556db'
const hash = body => createHash('sha256').update(body).digest('hex')
export function loadPack(directory = root) {
  try {
    const read = path => readFileSync(new URL(path, directory), 'utf8')
    const raw = read('manifest.json')
    check(hash(raw) === digest)
    const manifest = JSON.parse(raw)
    const files = Object.fromEntries(Object.entries(manifest.sha256).map(([path, expected]) => {
      const body = read(path)
      check(body.trim() && hash(body) === expected)
      return [path, body]
    }))
    return Object.freeze({ version: manifest.version, digest, resolve(name) {
      const task = route(name)
      const paths = [manifest.core, manifest.common_context, ...task.roles.map(role=>manifest.capabilities[role]?.file),
        ...task.modes.map(mode => manifest.modes[mode])]
      if (task.creative) paths.push(manifest.semantic_selection)
      check(paths.every(path => files[path]), 'invalid-instructions')
      return paths.map(path => files[path]).join('\n\n')
    } })
  } catch { throw new Fault('invalid-instructions') }
}
let cached
export function instructions() { return cached ||= loadPack() }
