import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { checkPackage } from '../../../scripts/check-asset-package.mjs'

test('X06 preflight quarantines unknown files, changes, missing rights and incompatible builds',()=>{
  const base='packages/CatooWeb/Shapes/Fixture/Fixture'
  const hash=v=>createHash('sha256').update(v).digest('hex')
  const pkg={
    factory:{file:base+'.js',bytes:Buffer.from('inert synthetic source')},
    preview:{file:base+'.html',bytes:Buffer.from('synthetic preview')},
    entry:{type:'illustration',domain:'graphics',kind:'shape',package:'CatooWeb',import:'Fixture',file:base+'.js',
      description:'Synthetic',parameters:[{name:'round',type:'boolean'}],dependencies:[],source:'test',
      tags:['shape'],status:'approved',version:'1'}}
  const build={renderer:'test-v1',dependencies:[],fallbacks:['object-list'],maxBytes:2000,
    limits:{nodes:48,triangles:1000,texturePixels:4096,audioSeconds:0}}
  const review={approved:true,name:'Fixture',category:'Shapes',owner:'fixture',redistribution:true,
    licenseEvidence:'synthetic only',renderer:build.renderer,bounds:{...build.limits},fallback:'object-list',
    parameters:structuredClone(pkg.entry.parameters),factorySHA256:hash(pkg.factory.bytes),
    previewSHA256:hash(pkg.preview.bytes),entrySHA256:hash(JSON.stringify(pkg.entry))}
  assert.deepEqual(checkPackage(pkg,review,build),{name:'Fixture',category:'Shapes',digest:review.factorySHA256})
  for(const change of [{redistribution:false},{approved:false},{licenseEvidence:''},{owner:''},{category:'../../a'},
    {factorySHA256:''},{previewSHA256:''},{entrySHA256:''},{fallback:'remote'},{renderer:'new'},
    {parameters:[]},{bounds:{...review.bounds,triangles:1001}}])
    assert.throws(()=>checkPackage(pkg,{...review,...change},build))
  for (const entry of [{...pkg.entry,dependencies:['unknown']},{...pkg.entry,parameters:[{type:'code',name:'onload'}]}]) {
    const manifest={...review,entrySHA256:hash(JSON.stringify(entry)),parameters:entry.parameters}
    assert.throws(()=>checkPackage({...pkg,entry},manifest,build))
  }
  assert.throws(()=>checkPackage({...pkg,preview:{...pkg.preview,file:'../Fixture.html'}},review,build))
})
