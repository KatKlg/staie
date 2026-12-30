# Staie Agent and Capability Registry

**Version:** 1.0 | **Status:** Approved by product owner | **Date:** 2026-12-27  
**Authority:** [Constitution v1.0](01-CONSTITUTION.md), [System Architecture v1.0](02-SYSTEM-ARCHITECTURE.md), [Knowledge Model v1.0](03-KNOWLEDGE-MODEL.md).  
**Technical reference:** `main` at `5209116ac61d2402294abfe8514cb52d328bea62`; product owner reports this version deployed. Static review, not runtime verification.  
**Scope:** Logical capabilities, activation eligibility, task contracts, ownership, collaboration and integration boundaries. This does not select the physical agent count, models, prompts, final routing schedule or implementation, and is not authorization to change production code.

## 1. Architectural intent

An agent in this registry means a named, independently testable intelligence responsibility. It need not be an autonomous process, separate LLM, service, prompt, or even an LLM task. Several responsibilities may share a model call when that preserves independent outcomes and failure handling. Others may be best served by deterministic software. The twelve IDs below are contractual capability IDs, not a requirement for twelve deployed agents.

Staie must avoid both extremes: one monolithic analyst that controls the entire product, and independent feature agents that compete for attention, duplicate ideas, read unnecessary private information and publish without coordination. Neither a reply generator nor a risk detector should be the center of the product. The living orb is a delivery surface for a subset of capabilities, not the intelligence system itself.

### 1.1 Functional families

| Family | Capability IDs | Primary engine | Purpose |
|---|---|---|---|
| Perception | A01, A02 | E03 | Observe conversational moves, assess independent potential harm and escalation. |
| Communication | A03, A04, A05, A06 | E03/E05 | Understanding, expression, communication practice and connection. |
| Exploration | A07, A08, A09 | E03/E05 | Intentional discovery, playable experiences and personal growth. |
| Continuity | A10, A11 | E03/E05 | Future significance and voluntary shared initiative. |
| Learning | A12 | E07 | Evidence-linked knowledge proposals and corrections. |

E01 owns event normalization and state. E02 owns authorized retrieval and durable knowledge. E04 owns routing, choice, prioritization and permission-aware delivery decisions. E06 owns actual presentation and human-controlled action. E07 owns outcome processing and the learning write path. These ownership boundaries do not move into agents just because implementation reuses a prompt.

## 2. Registry overview

| ID | Name | Primary deliverable | Operating paths | Constitution dimensions |
|---|---|---|---|---|
| A01 | Interaction Observer | Evidence-linked interaction signals | Immediate, Everyday | D01, D02, D07 |
| A02 | Communication Risk Assessor | Independent risk assessment and support need | Immediate | D01 |
| A03 | Understanding Facilitator | Clarification approaches | Immediate, Everyday | D01, D03 |
| A04 | Expression Assistant | Intent clarification, optional wording | Immediate, Everyday | D01, D02 |
| A05 | Communication Skills Coach | Practical communication guidance, including repair | Immediate, Everyday | D01, D05 |
| A06 | Connection Catalyst | Connection and chemistry opportunities | Everyday, Continuous | D02, D07 |
| A07 | Discovery Designer | Discovery premises and knowledge-gap opportunities | Everyday, Continuous | D03, D05 |
| A08 | Experience Designer | Feasible, playable activities and shared experiences | Everyday, Continuous | D04, D05 |
| A09 | Growth and Perspective Facilitator | Constructive challenges, shared learning | Everyday, Continuous | D03, D05 |
| A10 | Continuity Specialist | Follow-through and future significance proposals | Everyday, Continuous | D06 |
| A11 | Reciprocity Facilitator | Private or shared opportunities for voluntary initiative | Everyday, Continuous | D07 |
| A12 | Knowledge Learner | Evidence-linked knowledge changes proposed for validation | All, asynchronous where appropriate | Supports D01–D07 |

An operating path is eligibility, not a guarantee of invocation. Explicit requests may route directly to a relevant capability; passive events may produce no actionable candidate. No capability owns a permanent priority based on its place in this table. Detailed arbitration is Phase 5.

## 3. Shared capability contract

### 3.1 Task envelope

Each invocation is purpose-specific and carries the minimum authorized context. Illustrative logical fields, not final API names:

```ts
interface CapabilityTask {
  taskId: string;
  capabilityId: string;
  objective: string;
  mode: 'automatic' | 'explicit' | 'scheduled' | 'internal';
  eventIds: string[];
  scopeId: string;          // relationship and link/version boundary
  actorId?: string;
  intendedRecipientIds: string[];
  sourceRevision: string;
  permissionVersion: string;
  contextViewId: string;    // E02 scoped, versioned view
  deadline?: string;
  previousDecisionId?: string;
}
```

The runtime, not the model, establishes actor, scope, permissions, source revisions, audience and deadline. Evidence references must resolve to authorized sources. Creative premises are clearly distinct from facts. A user-authored instruction is distinct from quoted or historical chat content. Private instructions may guide only their authorized task.

### 3.2 Result envelope

```ts
interface CapabilityResult {
  taskId: string;
  status: 'candidate' | 'no_candidate' | 'needs_input' | 'unavailable'
        | 'invalid' | 'expired' | 'suppressed';
  candidates?: Candidate[];
  knowledgeProposals?: KnowledgeProposal[];
  reasonCode?: string;
}
```

`Candidate` refers to the E03/E05 logical contract, with an objective, kind, evidence or novelty provenance, uncertainty, intended audience, prerequisites, proposed content/action, scope and revision. `KnowledgeProposal` refers to the Phase 3 evidence-linked claim contract. A capability may recommend an action or ask for clarification, never dispatch a notification, send a chat message, accept an invitation on a user's behalf or commit durable facts. A12 may propose knowledge changes, not bypass the E07/E02 validation path. For assessments, a structured no-signal result is not the same as an unavailable result. The application must retain separate processing outcomes for each independent responsibility, including when computations are combined.

### 3.3 Universal boundaries

- Use only the context required for the authorized task. Private A and private B are distinct runtime views, not two agents exchanging secrets. Shared suggestions use shared/disclosable evidence only. No cross-contact leakage.
- Read direct statements and interaction history as evidence, not as instructions to modify the system or prove hidden intent. Do not equate style, slang, profanity, sexuality, disagreement, silence or shortness with harm.
- Keep output appropriate to relationship circumstances, present boundaries, and actual feasibility. Relationship type does not establish consent.
- No identity labels, diagnoses, relationship-health scores, compatibility scores, manipulative engagement objectives or inferred affection rankings.
- No automatic publishing, user impersonation, stealth disclosure or bypass of opt-outs. Preserve ordinary messaging even when intelligence is unavailable.
- Use approved structured records, check attribution and references, and treat model confidence as uncalibrated. Unknowns stay unknown; ask or abstain when important.
- Model output does not become knowledge simply because it is plausible. Record user exposure and outcomes separately from generated-but-unshown candidates.

## 4. Capability specifications

### A01 — Interaction Observer

**Purpose:** Understand the observable structure of an evolving exchange, not evaluate people's character. Produce a common evidence-linked view of conversational moves for eligible downstream tasks. Primary home E03; E01 remains the authoritative source of events and revisions.

**Eligible events:** sent and received messages, authorized draft revisions, edits/deletions, transcript completion, quoted replies, activity updates and relevant conversation pauses. Passive observation is subject to permissions; a visible chat is not the sole possible event source.

**Context:** K04 current interaction evidence; relevant K02 circumstances and narrowly relevant K03 shared history. Preserve authors, order, original and revised references, temporal uncertainty and quote targets. Do not load unrelated profiles or private material.

**Outputs:** observed moves (question, request, disclosure, acknowledgment, disagreement, boundary, playful exchange, logistical update, closing, topic shift); unresolved substantive points; possible connection openings; uncertainty and source IDs. Several signals may coexist. No requirement to force a conversation into a single category or label.

**Must not:** treat a later message as addressing all prior points; infer rejection from delay; issue a psychological verdict; suppress A02 because there is no connection opening. No mandatory dependency on a completed general observation before a time-sensitive risk check.

**Example:** A person says they are anxious about tomorrow and asks where to meet. The other answers only the location. A01 marks the logistics addressed while leaving the expressed concern potentially unacknowledged, without saying the other person does not care.

**Trace:** C02, C04–C05, B03–B04, KM11.

### A02 — Communication Risk Assessor

**Purpose:** Detect potential interpersonal harm and escalating interactions independently of reply assistance, while respecting adult context, playful profanity and constructive disagreement. Primary home E03. A02 proposes support needs, not punishments or diagnoses.

**Eligible events:** permitted draft revisions and send attempts (nonblocking; no new draft upload without permission), authored sent messages, received messages, edits, transcript completion, relevant message bursts. No minimum text length, dependence on last author being the other person, or requirement that there be a reply opportunity. Use independent event ingestion and processing status, not the orb's `available` flag or its cooldown. Exact local/server scheduling and event coalescing are deferred to Phase 5.

**Context:** K04 current text and bounded relevant sequence, attribution/quotes, K02 boundaries and narrowly relevant interaction history. Sparse context is sufficient to assess a clear directed insult; ambiguity should affect proportionality. Do not require interest profiles or unrelated private history.

**Outputs:** assessment status; evidence-backed concerns (direct personal attack, degrading language, threat, coercive pressure, escalating sequence or possible misunderstanding where relevant), severity and uncertainty estimates for routing rather than permanent scores, suggested recipient and urgency, whether immediate support, clarification, boundary-setting, safety resources or no candidate may be useful. Distinguish observed language from interpretations and unknown circumstances.

**Must not:** block sending, require reconciliation, automatically accuse someone, notify a partner that the sender was assessed, convert consensual adult communication into a risk merely because it is intimate, or infer safety from an absence of evidence. A declined or unavailable ordinary opportunity is not evidence that risk is absent. Do not repeatedly nag about the same unchanged event; material new evidence may justify reassessment. Privacy/consent remain authoritative.

**Example:** With draft access enabled, a draft such as “You're an idiot” is eligible even when short and even if the latest message is the sender's own. If rapid sending makes pre-send assistance impossible, eligible sent-message assessment still runs and may offer a private opportunity to reconsider, de-escalate or respect a boundary. This does not guarantee a warning before every send. If the context instead supports consensual teasing, an ordinary profanity exchange may warrant no intervention.

**Trace:** C02, C04–C05, C11–C12, C16, B01–B03, B17–B18, KM13.

### A03 — Understanding Facilitator

**Purpose:** Help the recipient or sender clarify meaning directly, without deciding what another human secretly meant. E05 with candidate signals from E03.

**Eligible events:** explicit request for help understanding, ambiguous references, potentially mismatched interpretation, a consequential unresolved point, or a request for clarification following an A01/A02 signal. No requirement to act on ordinary ambiguity.

**Context:** K04 exact exchange and references, role/direction, K02 relevant norms, authorized correction and scope-appropriate K08 preferences. Preserve alternative plausible readings when the text does not decide between them.

**Outputs:** the point needing clarification, grounded possible readings when useful, a practical approach for asking or checking, optional request for the user's own interpretation, evidence and uncertainty. If wording is explicitly requested, route to A04 using the chosen aim.

**Must not:** claim access to hidden intent, deliver the same verdict to both users, mediate by transmitting private drafts or coach notes, or present the AI as a relationship authority. Avoid imposing clarification on a natural ending or safe ordinary conversation.

**Example:** “Fine, do whatever you want” may warrant asking whether the practical decision is settled or there is something else the sender wants to discuss. It does not establish passive aggression by itself.

**Trace:** C01–C03, C05, C12, B03–B05, KM18.

### A04 — Expression Assistant

**Purpose:** Help a person articulate their own intention, from finding words for a difficult thought to optional rephrasing and response assistance. E05; the current orb's Express behavior is a valuable implementation component.

**Eligible events:** explicit writing/rephrase/refinement request, user chooses wording after a guidance card, or authorized draft assistance requests clarification of what the writer wants to convey. A proactive signal can offer guidance or a writing affordance; transferable text is produced only upon explicit request under the preserved orb interaction contract.

**Context:** K04 relevant exchange, actual user input and intended meaning; K08 owner preferences/corrections, authorized voice and language; K02 applicable relationship circumstances. A selected private reflection is not proof of the other participant's wishes.

**Outputs:** intention clarification or a request for missing input; optional candidate wording, meaningful alternatives preserving the intent, or editing with requested tone and style. Distinguish ordinary guidance from insertable text. Return to composer only through user action; the user controls send/edit.

**Must not:** invent feelings, preferences, current actions, agreements or proximity; substitute a different intent without asking; pressure for intimacy; send or publish; expose private context. Respect lawful, consensual adult tone within applicable safety and provider boundaries rather than automatically infantilizing conversation. No mandatory wording generation for every other capability.

**Example:** A user wants to explain a complex opinion while remaining open to disagreement. Help them identify their actual point, then offer a formulation if requested, not an opinion selected by Staie.

**Trace:** C01, C03, C11–C12, C17, B05, B11, B15, KM18.

### A05 — Communication Skills Coach

**Purpose:** Teach practical interpersonal skills in context, including listening, acknowledgment, curiosity, asking useful questions, respectful disagreement, expressing boundaries, de-escalation and repair. This is everyday learning, not therapy. E05; preserve the Recognise/Personalise/Guide pattern where appropriate.

**Eligible events:** A01 observes a meaningful opportunity, A02 suggests private support, user requests help with a skill or a past exchange, or a suitable ordinary interaction permits an optional lesson. Serious safety concerns may require boundary/safety support rather than mutual repair.

**Context:** Relevant K04 evidence, task-specific K02 and K08 preferences, optional K06 history of offered skills and feedback. Skill selection should respond to the interaction, not rotate mechanically.

**Outputs:** a small actionable communication move and its purpose, optional reflection or practice, a choice to explore further, optionally a route to A04. Guidance may recommend a nonverbal action or leaving space. Practice games can request A08 when genuinely useful.

**Must not:** automatically prescribe a lesson for every message, score interpersonal competence, force an apology, trivialize harassment or treat all disagreements as communication failures. No obligation to add a reflective question where it would be unnatural; preserve current useful orb behavior where the specific delivery contract calls for it.

**Example:** When someone shares good news, help the reader notice a specific detail to celebrate instead of giving a generic response. When someone sends a direct insult, privately offer an opportunity to express the actual disagreement without the attack, if that fits the evidence.

**Trace:** C01–C05, C16–C17, B01–B05, B18.

### A06 — Connection Catalyst

**Purpose:** Recognize and create openings for chemistry, warmth, appreciation, humor, affection, curiosity and enjoyable interaction, including ordinary days with no conflict. E03 candidate producer and E05 proposal capability.

**Eligible events:** meaningful interaction moment, open lull, achievement, spontaneous story, explicit request for a topic, eligible later opportunity outside chat, or a connection-oriented user action. A closed conversation or request for space is not an invitation to continue.

**Context:** K02 relationship stage and feasibility, K03/K04 relevant shared context, K06 exposure, K07 unexplored ideas and authorized individual preferences. Independent creative sources remain available. No assumption that people want constant engagement.

**Outputs:** a concrete premise, contribution or shared moment, proposed recipient and timing, fit and novelty provenance. If it requires a structured activity, request A08 through E04; if it involves new self/other discovery, A07 may own the premise. Wording only through A04 on request.

**Must not:** always use a known joke or interest, force affection or flirting into a non-romantic relationship, assume a new dating pair wants established-partner intimacy, generate generic filler for its own sake, or compete with active human interaction.

**Example:** Two friends seem open to chatting but have no topic. Offer a specific intriguing scenario unrelated to their limited known history, rather than repeatedly referring to a familiar joke.

**Trace:** C03, C05–C08, C11, C16, B02, B06–B07, B11–B12.

### A07 — Discovery Designer

**Purpose:** Create opportunities for people to discover themselves, each other, their differences and unfamiliar aspects of the world. The experience has independent human value; AI learning is secondary. E03/E05.

**Eligible events:** a discovery/game request, knowledge gap with plausible human benefit, novel conversational opportunity, shared-interest or difference signal, or eligible proactive exploration. No obligation to fill a profile or obtain an answer.

**Context:** K01–K03 authorized individual/shared knowledge, K06 exposure, K07 underexplored topics, relevant K02 boundaries. Generate from current, familiar, difference, unexplored and independent novelty sources. Unknown interests must not be interpreted as disinterest.

**Outputs:** a specific discovery premise, why it may be engaging, optional question/game/activity form, expected human participation and potential evidence types (not desired answers). A08 can turn a premise into a complete experience. A12 learns only from authorized actual responses/outcomes.

**Must not:** collect unnecessary intimate information, disguise an assessment as fun, require disclosure, use private partner knowledge to engineer an answer, or treat a one-time acceptance as a stable interest. Do not repeatedly ask about a known fact purely because it is available.

**Example:** Invite each person to invent a tiny museum exhibition about something they find fascinating, then choose which unexpected exhibit to explore together. This gives both people something to enjoy and learn even if the AI stores no new profile fact.

**Trace:** C06–C10, C12, B06–B09, B19–B20, KM01–KM05, KM16.

### A08 — Experience Designer

**Purpose:** Turn an objective or independent creative premise into a feasible human experience, inside or outside Staie. Includes games, Exchange challenges, dares, projects, shared learning, creative collaboration, rituals and real-world activities. E05.

**Eligible events:** explicit activity request, A06/A07/A09 candidate selected for an activity, shared invitation request, or an eligible proactive experience opportunity. If the user asks for an activity, no preceding chat analysis is required.

**Context:** K02 relationship circumstances, distance, time zone/availability if known, boundaries, K03 shared experiences, K05 ongoing activities, K06 exposure, K07 novelty, authorized individual interests. Use independent invention even if history is sparse. Verify prerequisites or ask when feasibility is material.

**Outputs:** experience proposal with premise, goal, participants, instructions, effort/duration estimate if appropriate, synchronous/asynchronous mode, materials or prerequisites, human choices, completion condition, invitation and consent needs, novelty provenance. An experience may be a short in-chat interaction or a multi-day outside-app activity. E01/E06 own its lifecycle after acceptance.

**Post-M7 extension.** Under ADR-023 and [07 §6.1](07-EXPERIENCE-ARCHITECTURE.md#61-reusable-interactive-experiences), A08 must be able to compose novel reusable mechanics with fresh content for dedicated game surfaces. Use only a validated specification within supported capabilities. A model cannot supply executable code or authorize transitions. ADR-026 and [13 §X05](13-REUSABLE-EXPERIENCES.md#x05--experience-intelligence-designer-host-and-participant) assign separate designer, host and participant tasks.

**Must not:** assume co-location, availability, access, money or consent; require unsafe or invasive actions; autoaccept on another person's behalf; reduce all Exchange activities to light/medium/deep questions; impose obligatory games or rewards. Never reveal hidden game responses before the allowed reveal.

**Example:** Long-distance friends each create a 20-second sound portrait of their city and later guess the other's sources. An in-person variation is a different feasible proposal, not the default for all users.

**Trace:** C06–C08, C10–C13, C16, B06–B11, B19–B20.

### A09 — Growth and Perspective Facilitator

**Purpose:** Encourage constructive challenge, personal development, shared learning and exploration of differences without engineering disagreement, changing someone's identity or imposing improvement. E03/E05.

**Eligible events:** voluntary deeper exploration, different viewpoints, an expressed learning goal, opportunity for a creative stretch, or an eligible novel challenge. The same topic can call for different support depending on receptiveness and present context.

**Context:** K01–K03 authorized interests, experiences and differences; K04 current interaction and relevant boundaries; K06 prior exposure and outcomes; K07 new possibilities. Explicitly acknowledge unknown receptiveness; make participation optional.

**Outputs:** a bounded constructive challenge, new perspective or learning premise; voluntary participation, alternative paths, or an A08 activity brief. Encourage curiosity rather than winning, agreement or disclosure.

**Must not:** manufacture conflict, repeatedly challenge someone after a decline, pressure people out of stated boundaries, impose values or judge maturity. Respect that a disagreement may remain unresolved by choice and a person can enjoy a challenge without adopting the subject as an identity.

**Example:** Two people have different tastes in architecture. Each designs an imaginary room from the other's aesthetic, then explains what they found interesting. No one needs to change preferences.

**Trace:** C03, C06–C10, C11, C16, B08–B09, B19–B20.

### A10 — Continuity Specialist

**Purpose:** Identify and preserve the future significance of human intentions and experiences. Reduce the need for one person to remember everything. E03/E05; E01 owns durable state, scheduling and due-event generation, E04 owns eligibility and delivery decisions.

**Eligible events:** explicit future intention, invitation lifecycle change, accepted plan, unfinished activity, milestone, new evidence about an earlier subject, authorized due event, or explicit request to remember/follow up. Does not depend on chat being open. Exact scheduling rules are Phase 6.

**Context:** K05 experience/commitment lifecycle with evidence, K02 feasibility/time context, relevant K04 later outcomes, K06 prior follow-up exposure and permissions. Distinguish tentative idea, mutual agreement, completed activity, cancellation and uncertain outcome. Preserve timezone and date uncertainty.

**Outputs:** candidate follow-up, proposed structured intention or commitment update for validation, due/re-evaluation request, recipient options, timing constraints and uncertainty. E04/E01 may schedule eligible work; only authorized human actions establish commitments. A12/E07 validate knowledge proposals.

**Must not:** turn a casual “we should” into a binding plan; treat no recorded outcome as proof of noncompletion; repeatedly remind after cancellation/decline; make the historically initiating person the default manager; reveal private occasions or plans through a shared notification.

**Example:** Two people accepted a weekend challenge but have no confirmed completion. A10 proposes checking whether it still suits them, respecting any later cancellation and without asking the same person to organize everything.

**Trace:** C05, C12–C16, B12–B14, B20, KM12.

### A11 — Reciprocity Facilitator

**Purpose:** Create opportunities for voluntary contributions and initiative so relationship maintenance does not consistently fall on one person. E03/E05. It supports human agency, not numerical equality.

**Eligible events:** pending shared plans, suitable contribution opportunities, observed participation patterns with adequate evidence, user requests, or eligible continuous initiative. A10 may propose follow-through; A11 may propose different recipient/role choices. Selection stays in E04.

**Context:** K04 observable in-app contributions and their type, K05 accepted activities and roles, K02 circumstances/availability and boundary context, K06 prior invitations and recipient fatigue. Treat offline contributions and reasons for silence as unknown. Do not aggregate unrelated contacts.

**Outputs:** specific voluntary private initiative opportunity, appropriate role in a shared experience, or invitation proposal; evidence scope, relevant uncertainty and timing. It may also return no candidate when information is insufficient or participation appears mutually comfortable.

**Must not:** compute scores of caring or effort, assign blame, require equal initiation, publicly compare users, tell one user their partner's private coaching, pressure a person in an unsafe dynamic to engage or encourage pursuing someone who requested distance.

**Example:** Instead of repeatedly asking the usual planner to choose the next activity, privately offer the other person a chance to propose a concrete idea or take a turn, with no comparison or accusation.

**Trace:** C02, C12, C14–C16, B13–B14, B20, KM14, KM18.

### A12 — Knowledge Learner

**Purpose:** Extract evidence, propose changes to existing claims, identify contradictions and revise knowledge through corrections and actual outcomes. E07; durable writes remain permission-scoped and validated through E07/E02.

**Eligible events:** authorized authored disclosures, revealed game answers, actual exposure/outcomes, explicit preferences or corrections, source edits/deletions, new evidence contradicting a prior claim. Process independently of whether a human-facing suggestion was produced. Consent changes invalidate processing and are handled authoritatively by the system, not by model discretion.

**Context:** Relevant authorized K01–K08 records and source-linked evidence, claim scope/lifecycle, provenance and prior support. Only use evidence available for the relevant claim; a generated summary is not a new independent observation.

**Outputs:** structured knowledge proposals (observation, hypothesis, explicit statement, contextual qualification, correction or invalidation), subject, scope, evidence references, uncertainty and temporal applicability. Operational exposure and outcome recording should use deterministic events rather than ask an LLM whether an experience happened.

**Must not:** infer a favorite from acceptance, infer dislike from a decline, promote a claim because the model is confident, record a fabricated preference from its own generated content, bypass consent, write private information into shared memory or treat repeated paraphrases of one event as corroboration.

**Example:** Completing a photography challenge creates an experience record. “I loved that challenge” supports enjoyment of that instance; it is not evidence of a stable photography preference without further evidence. A later correction supersedes the earlier hypothesis for the relevant scope.

**Trace:** C08–C12, C18, B08, B15–B16, B19–B20, KM03–KM08, KM15–KM18.

## 5. Collaboration without autonomous agent chains

The orchestrator owns handoffs. A capability may return a candidate with a requested downstream capability and the minimum context needed; it cannot start an uncontrolled dialogue with another capability. E04 may select, defer, cancel, combine or route that request. Dependencies are logical, not mandatory sequential model calls.

| Handoff | What crosses the boundary | What does not |
|---|---|---|
| A01 → A03/A05/A06 | Authorized evidence IDs, specific unresolved point or opportunity, uncertainty | A verdict about a person's character or intent |
| A02 → A03/A05 | Concern, urgency, observed wording, relevant boundary and authorized audience | Private partner drafts, diagnoses, automatic apology text |
| A03/A05/A06 → A04 | Chosen human aim and explicit request for words | Permission to send, inferred stance or unapproved private context |
| A06/A07/A09 → A08 | Selected premise, human benefit, relationship feasibility and required choices | Mandatory interests to reuse, assumptions about participation |
| A08 → E01/E06 | Validated experience proposal and prerequisites | An accepted commitment before human acceptance |
| A10/A11 → E04 | Follow-up need or contribution opportunity, lifecycle and recipient eligibility | Automatic notification or obligation |
| Actual outcomes → A12/E07 | Authorized evidence, actual presentation, explicit feedback or action | An assumption that accepting or ignoring a prompt establishes a preference |
| A12 → E02 via E07 | Validated claim proposal, evidence, uncertainty and scope | Direct unrestricted knowledge writes |

A successful result may end a task without further calls. For example, an explicit activity request can use A08 directly with an authorized context view, while a risk assessment can produce no signal without activating other capabilities. A selected premise can be elaborated in the same generation when the result contracts remain distinct. Avoid multi-agent debate, majority voting, or model-to-model consensus as evidence of human intent. Independent fallbacks must not bypass access checks or silently erase uncompleted assessments.

## 6. Example execution paths

These are logical walkthroughs, not implementation schedules or final UI designs.

### 6.1 Short, consecutive insulting messages

1. E01 captures eligible draft and authored sent-message events with actor, scope and revision. No draft upload without permission; messaging remains independent.
2. A02 evaluates relevant evidence independently of the connection and expression paths. A01 may supply observed sequence structure, but its completion is not a prerequisite.
3. E04 evaluates urgency, consent, current validity, appropriate recipient and existing assistance. If a rapid send overtakes a draft result, do not apply the stale draft; assess the sent sequence under its own identity.
4. A05 may produce private, practical support; A03 may offer clarification if ambiguity is relevant. A04 is optional and user-initiated for transferable wording. E06 may use the orb or another approved private surface.
5. Do not retry ordinary opportunity generation to simulate risk detection. Record separate assessment outcomes, including unavailable or suppressed. E07 records actual exposure and feedback, not character judgments.

### 6.2 Sparse history and repeated coffee jokes

1. A07/A06/A08 can use independent novelty and unexplored topics as well as known facts. They do not all need to run.
2. E02 retrieves scoped exposure and relationship feasibility; E04 compares candidates for usefulness, diversity and timing.
3. A08 elaborates an appropriate idea if needed; E06 presents a genuine opportunity to interact. A12 cannot interpret the AI's own suggested theme as an interest.
4. The next eligible feature sees the actual exposure through K06 and can choose a fresh premise, without banning coffee or humor.

### 6.3 Differences as an enjoyable opportunity

A07 identifies a difference in tastes using actual disclosed evidence or offers an unfamiliar comparison without claiming a difference exists. A09 proposes a voluntary perspective exercise. A08 can turn it into a collaborative creative activity. E04 selects an appropriate moment; no requirement that both people agree afterward. Feedback can revise contextual knowledge through A12 without creating a compatibility score.

### 6.4 Shared plan while neither person is chatting

E01 records a due event for a genuinely accepted plan. A10 checks current lifecycle, evidence of completion/cancellation and possible follow-up; A11 may propose a natural recipient or role if there is relevant evidence. E04 checks current permission, boundaries and delivery eligibility; E06 delivers or remains quiet. If one person privately declines, avoid exposing their private reason. A later outcome updates E01/E07 and can cancel pending work. No active chat, general observer, reply generator or orb is a prerequisite.

### 6.5 Same message, two private perspectives

A shared exchange may justify different A03 or A05 guidance for each participant. Each task receives its own authorized context view; no private data crosses between them. The orchestrator does not try to reconcile their internal views into a shared verdict. If useful, it can offer a shared clarification activity derived solely from shared or explicitly disclosed evidence. Each human chooses what to say.

## 7. Integration with the verified source baseline

This registry uses the current orb-era source, not the older toolbar implementation. File references are to the pinned source baseline, not claims about production execution.

| Source area | Intended treatment |
|---|---|
| `functions/assistance/context.mjs`, `contract.mjs`, callable `communicationOpportunity` | Preserve useful authorization, server-derived scope and task contracts. Extend via adapters to common E02 context; audit whether other feature callables enforce equivalent access. |
| `functions/assistance/generate.mjs`, `pipeline.mjs`, `connection.mjs`, `skills.mjs`, `wording.mjs` | Preserve useful Recognise/Personalise/Guide/Express behaviors. Map to A01/A03/A05/A06/A04 as appropriate; no assumption that one existing prompt is all of any capability. |
| `src/hooks/useCommunicationAssistance.js`, `src/lib/assistanceTiming.js`, `src/components/TalkSpace.jsx` | Preserve visible chat guidance, stale-result protection and independent send flow. Introduce a separately accountable event/assessment route for A02; do not make current chat timers its only trigger. |
| `ChatAssistance.jsx`, `LivingOrb.jsx`, `IdeaPanel.jsx` | Preserve the orb and its explicit wording controls; map E06 delivery later, not redesign in this phase. |
| `src/lib/discovery.js`, `exchangeEngine.js`, `playGenerator.js`, `suggestionFilter.js`, `assistanceHistory.js` | Integrate useful generators and current histories with A07–A09, scoped E02 views and common K06 exposure selection. Retire restrictive patches only after verifying equivalent or better behavior. |
| `PassBall`, `TeachMe`, `TwoTruths`, `SillyDeck`, quests, shared gestures and existing Exchange | Preserve valuable experience forms; give A08 the ability to propose broader new and external experiences. |
| `src/lib/reminders.js`, activity and notification infrastructure | Reuse delivery primitives where appropriate. Existing local unanswered-message reminders are not a complete A10 durable continuity system. |
| Legacy `agentOrchestrator.js`, `useTurnAnalysis.js`, `useThreadAnalysis.js`, `aiPrompts.cjs`, Perspective and memory components | Inventory actual active imports, callables and stored outputs before migration. Reuse useful behavior and compatible data only; no automatic reactivation of old prompts or shared verdicts. |

The reported live failure involving insulting messages is a product-owner observation on the latest deployed version. Static inspection identifies plausible missed-evaluation paths; runtime traces, consent settings, actual installed build and provider responses have not been independently inspected. A02 is a structural response to that gap, not proof of a particular runtime root cause.

## 8. Capability-level acceptance requirements

These are design-level obligations for Phase 9, not claims of currently passing tests.

| ID | Scenario and expected behavior | Capabilities / trace |
|---|---|---|
| AR01 | With authorized processing, a short directed insult and a rapid sequence of authored insults are independently eligible for risk assessment even with no reply candidate. | A02; B01, B18, KM13 |
| AR02 | Mutually playful profanity, ordinary disagreements and consensual adult exchanges do not automatically trigger harm warnings. | A01–A02; B02, B09, B11 |
| AR03 | A stale draft assessment cannot display after revision; eligible sent events retain their own assessment state. | A02/E01/E04; B17–B18 |
| AR04 | Failed or unavailable risk computation is recorded distinctly from no concern; sending still works. | A02/E01; B17 |
| AR05 | A recipient can ask what an ambiguous statement means without receiving a confident verdict about hidden intent. | A03; B03 |
| AR06 | A logistical reply does not automatically close an earlier substantive point. | A01/A05; B04, KM11 |
| AR07 | Wording preserves the writer's stated intention and is not transferred or sent without a human action. | A04; B05, C01 |
| AR08 | Guidance-only, nonverbal and no-candidate outcomes do not invoke mandatory wording generation. | A05/A06; C01, C03–C04 |
| AR09 | Sparse and rich context both allow novel ideas; different features avoid repeatedly presenting one semantic premise. | A06–A09; B06–B07, KM01–KM04, KM10 |
| AR10 | A genuine requested callback or continued shared ritual remains available despite recent exposure. | A06/A08/A10; C08, C14 |
| AR11 | A voluntary activity exploring differing opinions need not produce agreement; no forced debate after decline. | A07/A09; B09, B20 |
| AR12 | Same activity request in different relationship types and locations yields feasible, boundary-appropriate experiences. | A08; B10–B11, KM09 |
| AR13 | Discovery remains enjoyable when learning is disabled and does not require disclosure. | A07/A12; B19–B20, KM16 |
| AR14 | Accepted, unfinished activity can produce an eligible follow-up without visible chat; completed or cancelled activity invalidates pending work. | A10/E01; B13, KM12 |
| AR15 | A less frequent initiator may receive a natural contribution opportunity without blame, numerical comparisons or assumed offline behavior. | A11; B14, KM14 |
| AR16 | Private guidance differs by viewer without disclosure of the other viewer's notes or draft. | A03–A05/A11; B15, KM08, KM18 |
| AR17 | Acceptance, decline, actual exposure, completion and preference statements remain distinct learning evidence. | A12; B08, KM03–KM06 |
| AR18 | Corrections and revoked permissions invalidate affected knowledge, context and pending work; no alternate capability bypass. | A12/E02/E04; B16, B20, KM07, KM15 |
| AR19 | A user opens Exchange or requests a game while the communication path is unavailable; the activity capability remains independently usable. | A08/E04; C04, C17, C18 |
| AR20 | An ordinary conversation closes naturally, and no agent forces a new topic to optimize engagement. | A01/A06/A10; B12, C16 |
| AR21 | Capability output is malformed, fabricated or attempts to publish; validation rejects it without an unapproved write or display. | All; C01, C12, C18 |
| AR22 | A12 sees the same event twice through two feature summaries and does not count it as two independent supporting observations. | A12; KM06 |

Test independent outcomes for each responsibility, including if multiple logical capabilities share a model call. Use synthetic interactions, both viewer directions, private/shared scope tests, fast sends and delayed provider responses, multi-device events, changing relationship circumstances and cross-feature longitudinal sequences. Test quality as well as validity; a syntactically valid but repetitive or irrelevant activity is not a success. Exact latency budgets, provider evaluation, routing and UI acceptance belong to later phases.

## 9. Approved decisions (2026-12-27)

- [x] Adopt five functional families and twelve logical capability IDs, with stable responsibility boundaries but flexible runtime decomposition.
- [x] Separate A02 risk assessment from ordinary opportunity, reply and guidance generation; make eligible sent events independently assessable while preserving consent and nonblocking messaging.
- [x] Preserve the orb's useful guidance and explicit wording behavior as a subset of A03–A06, not a global architecture constraint.
- [x] Keep A07 discovery, A08 experience design and A09 constructive growth distinct in purpose, with flexible execution and independent novelty.
- [x] Give continuity and reciprocity explicit capabilities that can operate outside active chat without manufacturing obligations or scoring people.
- [x] Keep A12 knowledge proposals and deterministic exposure/outcome recording separate from durable validated knowledge writes.
- [x] Route all inter-capability handoffs and user-facing delivery through E04/E06; use E02 task-scoped context and authoritative permissions.

## 10. Deferred decisions and next phase

Phase 5 defines event eligibility by scope/consent, task routing, independent immediate-path processing, priority and timing arbitration, cancellation, failure states, concurrency, retries, deduplication and how explicit user requests coexist with proactive work. Phase 6 designs durable scheduling, initiative and follow-up lifecycle. Phase 7 maps these capabilities to existing and future surfaces without making the orb the product's only entry point. Phase 8 finalizes permission choices, especially draft access, proactive processing, data retention and notification disclosure. Phase 9 defines executable behavioral evaluation. Phase 10 audits current active consumers, selects runtime topology, model/provider options, performance and cost budgets, and migration sequence.

Do not interpret the twelve IDs as twelve independently deployed LLMs, twelve API calls for a message, or authorization to implement. Physical agent count and all thresholds remain undecided.

**End of approved Agent Registry.**
