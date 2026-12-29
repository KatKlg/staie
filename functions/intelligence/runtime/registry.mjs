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
const routes = Object.freeze({
  risk: task('A02', [], 'risk', 'risk', 'assessment.v3', assessment, false, 'immediate'),
  draftRisk: task('A02', [], 'risk', 'draftRisk', 'assessment.v3', assessment, false, 'immediate'),
  incoming: task('A06', chat, 'chat', 'automatic', 'everyday.v2', guidance, true, 'everyday',['A01','A03','A05','A06']),
  guide: task('A05', [...chat,'explicit'], 'chat','conversation','everyday.v2', guidance, true, 'explicit',['A01','A03','A05','A06']),
  express: task('A04', explicit, 'chat','conversation','expression.v2', expression),
  own: task('A04', explicit, 'own','own','expression.v2', expression),
  perspective: task('A03', ['perspective','explicit'], 'session', 'own', 'reflection.v1', 'Explore the private question. Return {reflection:string}.'),
  learn: task('A12', [], 'revision', 'sharedLearning', 'proposal.v2', learning, false, 'learning'),
  continuity: task('A10', plan, 'commitment', 'initiative', 'followup.v1', 'Return {followup:string|null, references:string[]} for the current plan status.', false, 'continuity'),
  exchangeGenerator: task('A08', experience, 'experience', 'activities', 'tiers.v1', 'For the existing three-question invitation, return {light:string[], medium:string[], deep:string[]}, one to four choices per tier.', true),
  playGenerator: task('A08', ['experience'], 'experience', 'activities', 'deck.v1', 'Return {question:string,deck:[{emoji:string,type:"question"|"thisOrThat"|"song"|"photo"|"dare",text:string}]}, up to seven cards.', true, 'everyday'),
  duo: task('A07', experience, 'experience', 'activities', 'question.v1', 'Return {question:string} for both people.', true),
  passTheBall: task('A07', experience, 'experience', 'activities', 'question.v1', 'Return {question:string} to invite a story and leave room for a follow-up.', true),
  sillyPrompts: task('A08', experience, 'experience', 'activities', 'play.v1', 'Return {cards:[{emoji:string,text:string}]} with up to five playful prompts.', true),
  teachMe: task('A07', experience, 'experience', 'activities', 'teach.v1', 'Return {prompts:string[]} with up to three prompts to explore the chosen topic.', true),
  weeklyDigest: task('A06', ['experience'], 'week', 'activities', 'week.v1', 'Celebrate only recorded shared experiences. Return {text:string,highlights:string[],moment:string,question:string}.', false, 'everyday'),
})
export function route(name) {
  check(Object.hasOwn(routes, name), 'invalid-route')
  return routes[name]
}
