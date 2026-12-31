// MARK: - Firebase adapters. No public client can choose a work item.
const {onDocumentCreated} = require('firebase-functions/v2/firestore')
const {onTaskDispatched} = require('firebase-functions/v2/tasks')
const {onSchedule} = require('firebase-functions/v2/scheduler')
const {getFunctions} = require('firebase-admin/functions')
const region = 'europe-west1'

module.exports = (db,config,recoverLearning) => {
  const enqueue = data => config.getPolicy().enqueue
    ? config.getPolicy().enqueue(data)
    : getFunctions().taskQueue('locations/'+region+'/functions/immediateAssessment').enqueue(data)
  return {
    revisionCommitted:onDocumentCreated({secrets:config.secrets,document:'sourceRevisions/{eventId}',region,retry:true}, async event=>{
      if (!event.data?.data().pendingIngress) return
      const {receiveRevision} = await import('./worker.mjs')
      return receiveRevision(db,config.getPolicy(),event.params.eventId,enqueue)
    }),
    immediateAssessment:onTaskDispatched({secrets:config.secrets,region,timeoutSeconds:20,
      rateLimits:{maxConcurrentDispatches:8,maxDispatchesPerSecond:12},
      retryConfig:{maxAttempts:3,minBackoffSeconds:1,maxBackoffSeconds:6}}, async request=>{
      const {processRisk} = await import('./worker.mjs')
      const outcome = await processRisk(db,config.getPolicy(),request.data.workId)
      if (outcome?.status === 'ready') await (config.getPolicy().enqueue
        ? enqueue({workId:request.data.workId})
        : getFunctions().taskQueue('locations/'+region+'/functions/immediateAssessment')
          .enqueue({workId:request.data.workId},{scheduleDelaySeconds:1}))
    }),
    recoverImmediate:onSchedule({secrets:config.secrets,region,schedule:'every 1 minutes'},async ()=>{
      const {recoverRisk} = await import('./worker.mjs')
      await Promise.all([recoverRisk(db,config.getPolicy(),enqueue),recoverLearning()])
    }),
  }
}
