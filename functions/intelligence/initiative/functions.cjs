const {onTaskDispatched}=require('firebase-functions/v2/tasks')
const {getFunctions}=require('firebase-admin/functions')
const {getMessaging}=require('firebase-admin/messaging')
const region='europe-west1'

module.exports=(db,config)=>{
  const queues={continuity:'personalFollowUp',significance:'futureSignificance',initiative:'optionalInitiative'}
  const enqueue=(lane,data)=>getFunctions().taskQueue('locations/'+region+'/functions/'+queues[lane]).enqueue(data)
  const handlers={}
  for (const [lane,name] of Object.entries(queues)) {
    handlers[name]=onTaskDispatched({secrets:config.secrets,region,timeoutSeconds:40,
      rateLimits:{maxConcurrentDispatches:lane==='continuity'?4:2,maxDispatchesPerSecond:4},
      retryConfig:{maxAttempts:3,minBackoffSeconds:5,maxBackoffSeconds:30}},async request=>{
      const policy=config.getPolicy()
      if (!policy.initiative) return
      const {processDue}=await import('./worker.mjs')
      const notify=policy.notify || (policy.initiativePush===true ? ({token,data,seconds})=>
        getMessaging().send({token,data,android:{ttl:seconds*1000,collapseKey:'staie-initiative'},webpush:{headers:{TTL:String(seconds),Topic:'staie-initiative'}}}) : null)
      await processDue(db,{...policy,notify},request.data.workId)
    })
  }
  return {handlers,recover:async()=>{
    const policy=config.getPolicy()
    if (!policy.initiative) return
    const {recoverDue}=await import('./worker.mjs')
    return recoverDue(db,policy,policy.enqueueDue||enqueue)
  }}
}
