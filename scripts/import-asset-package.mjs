// MARK: - Offline developer build. Supply trusted conversions separately.
// No package JS, shader, path, HTML, review documents or source bytes go into the runtime.
import assert from 'node:assert/strict'
import { checkPackage } from './check-asset-package.mjs'
import { describeScene } from '../functions/intelligence/experiences/engine/scene.mjs'
import { fingerprint } from '../functions/intelligence/contracts.mjs'

export function importPackage(pkg,review,build,registry) {
  const {digest}=checkPackage(pkg,review,build)
  const conversion=registry.get(digest)
  assert.ok(conversion && conversion.entry===review.entrySHA256 && conversion.renderer===build.renderer)
  assert.equal(conversion.license,review.licenseEvidence)
  assert.equal(review.fallback,'object-list')
  const scene=structuredClone(conversion.scene)
  const asset=describeScene(scene,{audience:'global',origin:'curated',license:conversion.license,tags:pkg.entry.tags})
  assert.equal(assetsDigest(asset,digest,review.entrySHA256,review.previewSHA256),review.outputDigest)
  assert.ok(asset.resources.objects<=review.bounds.nodes && asset.resources.faces<=review.bounds.triangles)
  assert.ok(!scene.nodes.some(n=>n.hidden))
  return {v:1,type:'scene',id:asset.id,body:asset,slot:0,tags:asset.tags,license:asset.license,
    origin:'curated',compatible:1,reviewed:true,sourceDigest:digest}
}
export const assetsDigest=(asset,...sources)=>fingerprint([asset,...sources])

// Import only into an isolated developer build index. Existing IDs cannot be replaced.
export function buildCatalog(packages,build,registry) {
  const catalog=new Map()
  for (const {pkg,review} of packages) {
    const row=importPackage(pkg,review,build,registry)
    if (catalog.has(row.id)) assert.deepEqual(catalog.get(row.id),row)
    else catalog.set(row.id,row)
  }
  return [...catalog.values()]
}
