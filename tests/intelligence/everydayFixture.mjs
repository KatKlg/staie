// MARK: - Scripted outputs for the registered M4 tasks. No phrase detection.
export const quiet=(moment='settled')=>({observation:{moment,points:[]},candidates:[]})
export const connection={contribution:'Listen to the story',delivery:'text',senderFact:'none',recipient:'free'}
export function guidance(output,quote,role='A05') {
  const {guide,recognise,personalise}=output
  const source=recognise.references[0]
  return {observation:{moment:'open',points:[{id:'p',source,quote,move:'disclosure',state:'open'}]},
    candidates:[{role,points:['p'],guide,recognise,personalise,connection:output.connection || connection,
      premise:{action:guide.skill,concepts:[guide.semanticId],topic:'rehearsal',format:'conversation',
        source:'S01',evidence:[],fit:'direct',timing:'now',uncertainty:'low',useful:true,benefit:'strong'}}]}
}
export function wording(output) {
  const {wording,intent='Invitation',angle='Listen'}=output.express
  return {available:true,express:{wording,intent,angle},connection:output.connection || connection}
}
