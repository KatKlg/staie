// MARK: - Bounded role-aware projections for existing consumers
import { partition, revision, day } from './scope.mjs'
import { readClaims, projectClaim, applicable } from './claims.mjs'
import { history } from './ledger.mjs'

export async function knowledgeView(db,tx,s,uid,now,{privateHelp=false,privateOnly=false,trackEvidence=false,focus='',claimId}={}) {
  const shared=!privateOnly && partition(db,s)
  const personal=privateHelp && partition(db,s,'private')
  if (!shared && !personal) return {}
  const roots=[shared,personal].filter(Boolean)
  const rows=[], exposures=[], versions=[]
  for (const root of roots) {
    rows.push(...await readClaims(tx,s,root,now))
    exposures.push(...await history(tx,root,now,16))
    versions.push(await revision(tx,root))
  }
  const saved=shared && s.state.experiences && s.records.every(r=>r.permissions.activities)
    ? (await tx.get(shared.collection('aiOutcomes').doc('recentActivities'))).data() : null
  const outcomes=saved && saved.scope===s.records.map(r=>r.revisions.activities).join('.') ? saved.items : []
  const normalized=(focus || '').toLowerCase()
  const relevant=row=>row.id===claimId || normalized.includes(row.topic.replaceAll('_',' '))
  const claims=applicable(rows)
    .sort((a,b)=>Number(relevant(b))-Number(relevant(a)) || b.observedAt-a.observedAt)
  const domain=key=>claims.filter(c=>c.domain===key).slice(0,4).map(c=>projectClaim(c,uid))
  const recent=exposures.sort((a,b)=>b.presentedAt-a.presentedAt).slice(0,16)
  const excluded=claims.filter(c=>c.predicate==='exclude' && c.authority==='owner-control').map(c=>c.topic)
  // A chat edit or an expiry can withdraw a source without a new claim write.
  // Keep the eligible set independent of the current question's relevance order.
  const evidence=trackEvidence?claims.map(c=>[c.id,c.version]).sort(([a],[b])=>a.localeCompare(b)):undefined
  return {...(trackEvidence && {evidence}),knowledge:{version:1,versions,roles:{author:'me',contact:'partner'},excluded,
    K01:domain('K01'),K02:domain('K02'),K03:domain('K03'),K04:domain('K04'),
    K05:[...outcomes.filter(e=>e.at>now-30*day).map(({actor,...e})=>({
      ...e,participant:actor===uid?'author':'contact'})),
      ...recent.filter(e=>['accepted','completed','enjoyed','cancelled','deferred'].includes(e.stage))
      .map(e=>({state:e.stage,topic:e.topic,at:e.updatedAt,participant:e.actor===uid?'author':'contact'}))].sort((a,b)=>b.at-a.at).slice(0,16),
    K06:recent.map(e=>({topic:e.topic,format:e.format,source:e.source,feature:e.feature,
      requested:e.requested,stage:e.stage,at:e.presentedAt})),
    K07:{unexplored:'unknown',allowIndependentNovelty:true,allowUnanchoredDiscovery:true,
      recentThemes:[...new Set(recent.filter(e=>!e.requested).map(e=>e.topic))].slice(0,6)},
    ...(personal && {K08:domain('K08')})}}
}
