const {onDocumentCreated} = require('firebase-functions/v2/firestore')
const {onTaskDispatched} = require('firebase-functions/v2/tasks')
const {getFunctions} = require('firebase-admin/functions')
const region='europe-west1'

module.exports=(db,config)=>{
  const enqueue=(data,delay=0)=>config.getPolicy().enqueueLearning
    ? config.getPolicy().enqueueLearning(data)
    : getFunctions().taskQueue('locations/'+region+'/functions/learnEvidence').enqueue(data,{scheduleDelaySeconds:delay})
  return {
    recover:async()=>{
      if (!config.getPolicy().knowledge) return
      const {recoverLearning}=await import('./worker.mjs')
      return recoverLearning(db,config.getPolicy(),enqueue)
    },
    handlers:{
      learningReady:onDocumentCreated({secrets:config.secrets,document:'aiWork/{workId}',region,retry:true},event=>{
        if (event.data?.data().lane==='learning' && config.getPolicy().knowledge)
          return enqueue({workId:event.params.workId})
      }),
      learnEvidence:onTaskDispatched({secrets:config.secrets,region,timeoutSeconds:30,
        rateLimits:{maxConcurrentDispatches:3,maxDispatchesPerSecond:4},
        retryConfig:{maxAttempts:3,minBackoffSeconds:2,maxBackoffSeconds:12}},async request=>{
        const {processLearning}=await import('./worker.mjs')
        if (await processLearning(db,config.getPolicy(),request.data.workId)==='ready') await enqueue(request.data,3)
      }),
      knowledgeRetired:onDocumentCreated({document:'aiInvalidations/{key}',region,retry:true},async event=>{
        const {eraseRetired}=await import('./scope.mjs')
        return eraseRetired(db,event.data)
      }),
    },
  }
}
