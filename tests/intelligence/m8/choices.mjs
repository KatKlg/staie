// Test-only proposal. Never applied to an existing grant.
export const core={
  own:['Private requests and Perspective'],
  conversation:['Help with our messages on request',true],
  automatic:['Look for ideas as we chat',true],
  risk:['Check new messages for hurtful language or pressure',true],
  activities:['Ideas for games, Exchange and weekly highlights',true],
  initiative:['Notice plans and opportunities',true],
  receiveInitiative:['Offer me timely ideas'],
  sharedLearning:['Learn from shared text and revealed contributions',true],
  learning:['Remember my private preferences for me']
}
export const extras={
  history:['Save my Perspective history'],
  drafts:['Help with my unsent drafts'],
  draftRisk:['Check my drafts for hurtful language or pressure'],
  transcribe:['Transcribe voice notes I send'],
  transcripts:['Use transcripts in shared help',true],
  notifications:['Send me AI notifications']
}
export const proposal=accept=>Object.fromEntries([...Object.keys(core).map(k=>[k,accept]),...Object.keys(extras).map(k=>[k,false])])
