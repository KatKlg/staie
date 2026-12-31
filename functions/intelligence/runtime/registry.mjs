import { composePlay, hostOutput, participantOutput, catalogOutput } from '../experiences/engine/prompt.mjs'
import { discuss, explore, expressPrivately } from '../perspective/contracts.mjs'
import { significance, opportunity } from '../initiative/contracts.mjs'
import { design, negotiate } from '../experiences/design.mjs'
// The server chooses purpose, evidence view, instructions and validation together.
// Preview tasks are server-internal contracts, never actions accepted by a public callable.
import { guidance, expression } from '../everyday/contracts.mjs'
import { objective as learning } from '../knowledge/proposal.mjs'
import { objective as assessment } from '../risk/assessment.mjs'
import { check } from '../contracts.mjs'
const chat = ['chat-guidance']
const explicit = ['explicit']
const experience = ['experience', 'explicit']
const plan = ['proactive']
function task(role, modes, view, purpose, schema, objective, creative = false, lane = 'explicit', roles = [role]) {
  return Object.freeze({ role, roles:Object.freeze(roles), modes: Object.freeze(modes), view, purpose, schema, objective, creative, lane,
    policy: lane === 'immediate' ? 'immediate' : 'interactive' })
}
function designer(role,auto=false) {
  return task(role,auto?['experience']:experience,'experience','activities','experience.v2',design,
    true,auto?'everyday':'explicit',['A07','A08','A09'])
}
const routes = Object.freeze({
  risk: task('A02', [], 'risk', 'risk', 'assessment.v3', assessment, false, 'immediate'),
  draftRisk: task('A02', [], 'risk', 'draftRisk', 'assessment.v3', assessment, false, 'immediate'),
  incoming: task('A06', chat, 'chat', 'automatic', 'everyday.v2', guidance, true, 'everyday',['A01','A03','A05','A06']),
  guide: task('A05', [...chat,'explicit'], 'chat','conversation','everyday.v2', guidance, true, 'explicit',['A01','A03','A05','A06']),
  express: task('A04', explicit, 'chat','conversation','expression.v2', expression),
  own: task('A04', explicit, 'own','own','expression.v2', expression),
  perspective: task('A03',['perspective','explicit'],'dialogue','own','dialogue.v1',discuss,
    false,'explicit',['A03','A05','A09']),
  explore: task('A07',['perspective','explicit'],'dialogue','own','exploration.v1',explore,
    true,'explicit',['A06','A07','A08','A09']),
  expressPrivately: task('A04',['perspective','explicit'],'dialogue','own','privateExpression.v1',expressPrivately),
  learn: task('A12', [], 'revision', 'sharedLearning', 'proposal.v2', learning, false, 'learning'),
  significance: task('A10',plan,'future','initiative','significance.v2',significance,false,'continuity'),
  followThrough: task('A10',plan,'opportunity','initiative','initiative.v1',opportunity,true,'continuity',['A10','A11']),
  initiative: task('A11',plan,'opportunity','initiative','initiative.v1',opportunity,true,'initiative',['A06','A07','A08','A09','A10','A11']),
  continuity: task('A10', plan, 'commitment', 'initiative', 'followup.v1', 'Return {followup:string|null, references:string[]} for the current plan status.', false, 'continuity'),
  createPlay: task('A08',['experience','explicit','designer'],'play','activities','play.v1',composePlay,true,'explicit',['A06','A07','A08','A09']),
  offerPlay: task('A08',['experience','proactive','designer'],'play','activities','play.v1',composePlay,true,'initiative',['A06','A07','A08','A09','A11']),
  catalogDesign: task('A08',['catalog-designer'],'global','catalog','procedural.v1',catalogOutput),
  hostPlay: task('A08',['adaptive-host'],'play','activities','host.v2',hostOutput,false,'explicit',['A08','A09']),
  joinPlay: task('A08',['creative-participant'],'play','activities','participant.v2',participantOutput),
  exchangeGenerator: designer('A08'),
  playGenerator: designer('A08',true),
  duo: designer('A07'),
  passTheBall: designer('A07'),
  sillyPrompts: designer('A08'),
  teachMe: designer('A07'),
  truthsTheme: designer('A07'),
  questIdea: designer('A09'),
  negotiation: task('A04', experience, 'negotiation', 'activities', 'negotiation.v1', negotiate,
    false,'explicit',['A03','A05','A04']),
  weeklyDigest: task('A06', ['experience'], 'week', 'activities', 'week.v1', 'Celebrate only recorded shared experiences. Return {text:string,highlights:string[],moment:string,question:string}.', false, 'everyday'),
})
export const personalTasks=Object.freeze(Object.keys(routes).filter(name=>name!=='catalogDesign'))
export function route(name) {
  check(Object.hasOwn(routes, name), 'invalid-route')
  return routes[name]
}
