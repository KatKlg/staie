// MARK: - Offline package preflight only. No path resolution, eval or registration.
// The release reviewer supplies independent metadata and evidence, never the package.
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'

const symbol=s=>typeof s==='string' && /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(s)
const present=s=>typeof s==='string' && s.trim().length>0
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const shape=(o,fields)=>assert.deepEqual(Object.keys(o).sort(),fields.split(' ').sort())

export function checkPackage(pkg,review,build) {
  shape(pkg,'entry factory preview')
  const {entry,factory,preview}=pkg
  const {name,category}=review
  assert.ok(symbol(name) && symbol(category) && review.approved===true && review.redistribution===true)
  assert.ok(present(review.owner) && present(review.licenseEvidence))
  assert.ok(present(build.renderer) && review.renderer===build.renderer)
  assert.ok(symbol(review.fallback) && build.fallbacks.includes(review.fallback))
  const base='packages/CatooWeb/'+category+'/'+name+'/'+name
  for(const [item,ext,digest] of [[factory,'.js',review.factorySHA256],[preview,'.html',review.previewSHA256]]) {
    shape(item,'file bytes')
    assert.equal(item.file,base+ext)
    assert.ok(Buffer.isBuffer(item.bytes) && item.bytes.length && item.bytes.length<=build.maxBytes)
    assert.equal(hash(item.bytes),digest)
  }
  shape(entry,'type domain kind package import file description parameters dependencies source tags status version')
  assert.equal(entry.package,'CatooWeb')
  assert.equal(entry.file,factory.file)
  for(const k of ['type','domain','kind','import','description','source','version']) assert.ok(present(entry[k]))
  assert.ok(entry.status==='approved' && Array.isArray(entry.tags) && entry.tags.every(symbol))
  assert.equal(hash(JSON.stringify(entry)),review.entrySHA256)
  assert.ok(Array.isArray(entry.dependencies) && entry.dependencies.every(d=>build.dependencies.includes(d)))
  assert.ok(Array.isArray(entry.parameters) && isDeepStrictEqual(entry.parameters,review.parameters))
  const seen=new Set()
  for (const p of entry.parameters) {
    assert.ok(symbol(p.name) && !seen.has(p.name))
    seen.add(p.name)
    if (p.type==='number') {
      shape(p,'name type min max')
      assert.ok(Number.isFinite(p.min) && Number.isFinite(p.max) && p.min<=p.max)
    } else {
      shape(p,'name type')
      assert.ok(['boolean','colour'].includes(p.type))
    }
  }
  for(const key of ['nodes','triangles','texturePixels','audioSeconds']) {
    const n=review.bounds[key]
    assert.ok(Number.isSafeInteger(n) && n>=0 && n<=build.limits[key])
  }
  // An inspection receipt conveys no executable content or import authority.
  return {name,category,digest:review.factorySHA256}
}
