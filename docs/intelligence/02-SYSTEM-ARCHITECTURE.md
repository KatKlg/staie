# Staie Intelligence System Architecture

**Version:** 1.0 | **Status:** Approved by product owner on 2026-12-27 | **Date:** 2026-12-27  
**Authority:** [Approved Product Constitution](01-CONSTITUTION.md), v1.0.  
**Scope:** Logical system boundaries, responsibilities, information flows and invariants. This is not authorization to modify production code.

## 1. Architectural intent

Staie is a messaging and shared-experience product whose intelligence serves communication, connection, discovery, experience, evolution, continuity and reciprocity (D01–D07). It is not a reply generator with unrelated games attached. All capabilities participate in a coordinated intelligence system, without requiring every event to invoke every capability.

The central architectural distinction is between observing a situation, proposing possible value, deciding whether to act, producing an experience and learning from its outcome. These are separate responsibilities even if a future implementation combines some computations. A text generator must not implicitly decide whether the system detects conflict, remembers a promise or creates an experience. Equally, a risk detector must not control the entire ordinary experience.

### 1.1 Constraints and non-goals

- Preserve messaging, the deployed orb, useful existing reply assistance and other valuable app functions. UI form is not specified here.
- No fixed agent count, model provider, service topology, database migration, personalization percentage or intervention frequency is prescribed.
- Do not use engagement, reply count, time spent or acceptance rate as the optimization target.
- Support ordinary adult interaction across relationship types, including consensual intimacy, humor and differences; distinguish content from interpersonal harm.
- Respect privacy, consent, personal boundaries and user control at every stage, including learning and proactive delivery. In potentially unsafe dynamics, safety takes precedence over reconciliation or reciprocity.
- Do not implement the document by merely expanding one prompt or adding a large set of exceptions to existing prompts.

## 2. Logical system map

```mermaid
flowchart TD
  Sources[Chat, drafts, edits, voice, games, Exchange, time events, user requests] --> E[01 Event and State]
  E --> K[02 Knowledge and Context]
  E --> O[03 Opportunity and Risk]
  K --> O
  O --> R[04 Decision and Orchestration]
  K --> R
  R -->|No action| Quiet[Quiet / defer]
  R -->|Selected task| S[05 Specialized Capabilities]
  K --> S
  S --> R
  R -->|Validated result| D[06 Experience and Delivery]
  D --> H[People and shared experiences]
  H --> E
  H --> L[07 Learning and Feedback]
  L --> K
  L --> E
  P[Cross-cutting privacy, safety, permissions and observability] -.-> E
  P -.-> K
  P -.-> R
  P -.-> D
  P -.-> L
```

Arrows indicate permissible logical dependencies, not mandatory synchronous calls. A fast draft assessment, a requested reply and a scheduled Exchange reminder can take different routes. A decision can be revised as newer events arrive. Feedback is an input to future decisions, not a license to automatically manipulate people.

## 3. Seven engines

| Engine | Owns | Must not own |
|---|---|---|
| E01 Event and State | Normalized events, current interaction state, event identity, revisions, experience lifecycle, due-work state | Psychological conclusions, user-facing content |
| E02 Knowledge and Context | Authorized knowledge retrieval and representation, source provenance, relationship circumstances, knowledge gaps, exposure history | Delivery decisions, unapproved disclosure, invented facts |
| E03 Opportunity and Risk | Evidence-based candidate signals, ambiguity, urgency, potential value, independent creative exploration | Sending messages, persistent identity claims, final delivery choice |
| E04 Decision and Orchestration | Task routing, priorities, permissions, timing, arbitration, validity checks, quiet/defer decision | Authoring on behalf of humans, rewriting historical facts |
| E05 Specialized Capabilities | Task-specific assistance and experience proposals | Autonomous publishing, unrestricted memory access, unrelated global policy |
| E06 Experience and Delivery | Presentation, recipient, consent UX, action lifecycle, dismissals and cross-surface consistency | Inventing conclusions or independently selecting a different objective |
| E07 Learning and Feedback | Evidence extraction, outcomes, corrections, knowledge proposals, exposure and initiative signals | Treating acceptance as durable preference, hidden relationship scoring |

Privacy, safety, permissions, observability and behavioral evaluation are cross-cutting concerns. They are enforced at data access, task execution and delivery boundaries; a prompt is not a substitute for authorization.

### E01: Event and State

Normalize events from existing product features rather than placing all intelligence inside the chat composer. Sources include draft revision (with permission), send request, sent message, received message, message edit/deletion, completed transcription, explicit request, game response, Exchange invitation/acceptance/completion/decline, shared commitment becoming due, correction, consent change and time-based eligibility.

Distinguish a technical message from a communicative move that may span several bubbles. Distinguish an answered message from an addressed point and an unresolved point from a deliberate pause. Represent the possibility of overlapping activities and subjects rather than forcing each interaction into one emotional mode.

Track immutable event identity, source revision, relevant scope, timestamps and processing state. Duplicate delivery, offline replay, simultaneous activity and stale responses must not create duplicate or outdated assistance. Delayed transcription and edits must invalidate affected analysis. No new automatic upload of drafts is assumed; design consent and local/server execution separately.

### E02: Knowledge and Context

Provide a task-specific context view rather than indiscriminately attaching all known facts. Include the current situation, relevant evidence, feasible relationship context, appropriate private or shared information, and what is unknown. Use stable participant IDs, not display names, for role assignment.

Maintain logically separate stores for personal knowledge, shared facts and intentions, interaction evidence, exposure history, and candidate inferences. Detailed schemas, access rules, evidence weighting and retention will be designed in 03-KNOWLEDGE-MODEL.md and 08-PRIVACY-AND-BOUNDARIES.md. Do not equate relationship type with consent, or location with permission to suggest a physical meeting.

Support two modes of context: evidence for understanding what is happening now and inspiration for generating possibilities. Sparse inspiration must not impair risk assessment; known facts are optional inputs to creative exploration, not required anchors for every experience.

### E03: Opportunity and Risk

Produce zero or more candidate signals from events, the current interaction state, relevant memory, knowledge gaps and independent exploration. Signals are hypotheses about what might be useful, not diagnoses or final recommendations. Separate time-sensitive risk detection from reply generation and ordinary opportunity generation so one cannot disable the other.

| Signal family | Examples |
|---|---|
| Communication | Ambiguity, missed substantive point, articulation difficulty, personal attack, coercion, escalating exchange, constructive disagreement |
| Connection | A bid for attention, good news, appreciation, humor, a natural opening for deeper conversation |
| Discovery | Unexplored interest, complementary or different perspectives, a possible shared discovery |
| Experience | A novel activity, game, dare, collaborative project or real-world opportunity |
| Evolution | Creative challenge, new viewpoint, shared learning, a chance to practice a skill |
| Continuity | A due commitment, an unfinished challenge, a relevant follow-up or milestone |
| Reciprocity | An opportunity for someone to initiate or contribute based on observed participation and context, not a judgment about care |

Signals may coexist; no forced single classification or conflict-centric mode. Silence, a disagreement, a decline and a short message are valid outcomes. Evidence may be sparse, and an unavailable assessment is distinct from no signal. Use uncertainty-aware behavior rather than treating self-reported model confidence as calibrated truth.

### E04: Decision and Orchestration

The orchestrator owns the choice to remain quiet, make an optional affordance available, deliver a private suggestion, offer a shared invitation, defer or schedule an eligible follow-up. It chooses the objective, recipient, timing, intensity, privacy scope, required consent, appropriate capability and delivery surface.

Use deterministic checks for hard conditions (permissions, stale revisions, participant access, consent, feasibility where established, duplicate deliveries). Use contextual reasoning or ranking for soft choices (timing, relevance, novelty, fit, receptiveness, interference with an ongoing conversation). Keep these distinct. A diversity preference must not suppress a time-sensitive safety signal.

When several candidates compete, consider urgency, impact, uncertainty, user request, existing commitments and interruption cost. A direct request usually gets a direct answer, subject to safety and permissions. Do not automatically interrupt casual chat to promote an unrelated experience. Select a coherent experience instead of showing seven unrelated agents' outputs. If the best action is silence, no generation is required.

For time-sensitive drafts, route to a minimal assessment path; do not make delivery depend on generation and validation of reply starters. A late result must not operate on a newer draft. Preserve the user's ability to send if the assessment is unavailable; a private prompt is not permission to block messaging. If a message has already been sent, use a distinct post-send assistance decision rather than displaying a stale pre-send warning.

### E05: Specialized Capabilities

These are logical skills, not a final registry of agents. A later phase decides which use LLM calls, deterministic code, retrieval, generation or combinations.

| Capability group | Tasks |
|---|---|
| Understanding | Clarify ambiguous communication, expose possible readings with uncertainty, help ask directly |
| Expression and skills | Clarify intended meaning, rephrase without changing stance, scaffold replies, provide optional skill practice |
| Prevention and repair | Recognize observable harmful expression and escalation, help express concerns constructively, support boundaries and personal safety |
| Connection and reply | Existing contextual starters/continuations, listening, curiosity, acknowledgment, appreciation, humor and conversational initiative |
| Discovery and creative experience | Interest exploration, positive debate, games, challenges, dares, remote and real-world activities, original ideas and collaboration |
| Evolution | Shared learning, constructive challenge, creative growth, unfamiliar perspectives |
| Continuity and reciprocity | Convert eligible commitments into useful follow-up opportunities, invite voluntary participation and initiative |
| Verification | Check authorship, evidence, uncertainty, role, privacy, feasibility and appropriateness of generated output where required |

A capability receives only authorized task context and returns a structured proposal. It cannot grant permissions, create hidden commitments or send an invitation on a person's behalf. A generated alternative must preserve the user's intended meaning, unless they choose to change it. A private disclosure is not a discovery prompt for the other person.

### E06: Experience and Delivery

Unify access to intelligence without requiring one UI surface to perform every function. The existing orb remains a valuable reply-assistance interface and may express other forms of assistance subject to experience design. Exchange must support experiences, not just questions; games and prompts participate in the discovery cycle; Perspective must distinguish possible readings from verified meaning and provide different relevant assistance to each person.

Deliver through appropriate private or shared surfaces. A shared idea is an AI-originated invitation, not a message authored by either user. If it requires commitment, both users must choose to accept; a decline or pause does not imply a lack of care. Notification policy, visual treatments, quiet hours and action mechanics remain deferred. Record delivery and exposure centrally so a suggestion shown in one feature affects selection in other features when relevant.

### E07: Learning and Feedback

Capture outcomes with their original context: shown, opened, declined, accepted, completed, explicitly liked/disliked, corrected, shared or revoked. These have different meanings. A shown suggestion is not evidence that it was liked. A single completed challenge is not a durable favorite. Lack of response is ambiguous. Explicit preferences and corrections override conflicting inference.

Generate evidence-linked knowledge proposals and update knowledge only within authorized scope. Keep observed behavior separate from model interpretation. Use optional, enjoyable discovery experiences to fill genuine gaps, but do not covertly interrogate users or optimize activities for data extraction. Track exposures separately from preference evidence so repetition can be reduced without treating a familiar topic as banned.

## 4. Three operating paths

### Path A — Immediate communication assistance

Example: a user drafts a direct insult. An authorized draft event triggers minimal contextual risk assessment independent of reply order and length. The orchestrator considers a private intervention, selects expression assistance if needed, and validates the result against the current draft. The interface offers a choice to revise or continue. If assessment fails, messaging remains available; failures are observable. Playful profanity in a different context may yield no action. A sequence of already-sent attacks can still be assessed through a separate event route.

### Path B — Everyday opportunities and deliberate requests

Example: two friends share a funny story. The system may find a natural connection opportunity or simply stay silent. If a user opens the orb for ideas, the reply capability is routed immediately with appropriate context. If they open Exchange or request a new activity, the discovery capability is routed independently. A novel activity may be appropriate without any known interests. No need to run an intervention check as a prerequisite to opening a game.

### Path C — Continuity and creative initiative outside active chat

Example: two long-distance friends agree to a remote challenge. Track the accepted commitment and its lifecycle independently of message history. When a relevant time or state change occurs, evaluate eligibility, availability, consent and whether the commitment is still active; offer a proportionate follow-up. Independent exploration may also generate new ideas for later delivery. Proactive work must be durable and event-driven or scheduled, not dependent on a chat component staying mounted. It must not monitor people covertly, infer availability from silence, manufacture obligations, or disclose private data through notifications.

## 5. Personalization without fixation

A common cause of repetition is asking a generator to personalize every output using a tiny set of memories. Staie should instead support multiple candidate sources: current interaction, relevant known knowledge, complementary/different interests, knowledge gaps and independent novelty. The decision layer compares their fit, timing and value. Candidate sourcing and selection are distinct from learning.

```mermaid
flowchart LR
  A[Current interaction] --> P[Candidate pool]
  B[Relevant known interests] --> P
  C[Differences and combinations] --> P
  D[Unexplored areas] --> P
  E[Independent novelty] --> P
  P --> F[Fit and diversity selection]
  G[Exposure history] --> F
  H[Relationship and boundaries] --> F
  F --> I[Selected opportunity or silence]
```

Use cross-feature exposure history, semantic themes and outcome evidence to avoid repeating the same idea in different wording. Novelty is a soft selection objective, not a rule forbidding any topic after a single use. Genuine follow-through on an accepted commitment is continuity, not unwanted repetition. User-requested repetition and established shared rituals remain valid. No fixed ratios or cooldowns are selected in this phase; evaluate sparse and rich contexts before tuning.

## 6. Individual, relationship and shared scopes

| Scope | Illustrative contents | Access intention |
|---|---|---|
| Personal A / B | Own private draft, preferences, self-disclosures, feedback, private coaching | Owner and explicitly authorized task only |
| Shared relationship | Mutually shared conversations, activities, agreed intentions, confirmed shared facts | Authorized participants and relevant shared processing |
| System operational | Event status, policy decisions, minimal exposure metadata and diagnostics | Least-privilege services; avoid raw sensitive content in logs |

A shared interaction can yield two distinct private suggestions from the same authorized evidence. A partner's hidden draft is never input to the other partner's coach. Abstract summaries can leak private information too, so no automatic agent-to-agent transfer of private inferences. Use the same authorization and disclosure checks for summaries, generated suggestions, notifications and stored outputs. Consent revocation and deletion must propagate to pending work and derived knowledge as designed in the privacy phase.

## 7. Logical contracts

The following are illustrative interface shapes, not physical database schemas or finalized API definitions.

| Contract | Minimum conceptual fields |
|---|---|
| Event | eventId, eventType, sourceId, sourceRevision, actorId, scope, occurredAt, authorized payload reference |
| Context view | request/task identity, participant IDs, relationship context, interaction revision, authorized evidence references, knowledge gaps, constraints, uncertainty |
| Candidate | candidateId, objective/dimension, kind, evidence references or novelty provenance, proposed recipient, urgency, uncertainty, validity scope |
| Decision | selected candidate or quiet/defer, reason code, task type, authorized context scope, delivery intent, validity revision, expiry/reevaluation condition |
| Capability result | taskId, proposed content/action, evidence and assumptions, intended recipient, required user choices, validation status |
| Experience record | experienceId, type, scope, participants, lifecycle state, linked decision, consent/acceptance state |
| Outcome | experience or decision reference, event identity, action, actor, time, explicit feedback if provided |
| Knowledge proposal | subject, scope, claim, evidence references, claim type, uncertainty, observed time, correction/consent state |

A candidate is not a decision, a decision is not a sent message, an accepted invitation is not a completed experience, and a completed experience is not a confirmed preference. Keep those transitions explicit. Stable IDs and revision checks matter more than exact field names at this stage.

## 8. Execution and failure invariants

- Messaging is independent of AI availability. AI outages never silently turn into confirmed absence of risk or knowledge.
- Fast assessments, interactive tasks and durable proactive work have distinct latency and retry needs; exact service targets are deferred.
- Permission checks and evidence scope must be authoritative, not trusted from a model or client payload alone.
- Treat conversation content and generated text as untrusted data; validate structured outputs and do not let chat text redefine system permissions or execute arbitrary actions.
- Deduplicate work and delivery across devices, retries and listeners. Recheck validity before acting; a revoked permission, changed draft, completed commitment or deleted item invalidates affected work.
- Do not allow generation of a reply, game or plan to overwrite shared facts. Separate user-confirmed writes from model proposals.
- Store minimal decision diagnostics (route, outcome, reason, revision, latency, error category and version) rather than raw private drafts by default. Allow testing and debugging without exposing partner data.
- Ensure current events remain meaningful if a feature is off, a user declines assistance, the app is backgrounded or a model fallback occurs.
- Keep an explicit quiet outcome and distinguish it from unavailable, skipped, expired, failed, and suppressed by permission.

## 9. Connection to existing repository

The technical baseline is `main` at commit `5209116ac61d2402294abfe8514cb52d328bea62`, verified in GitHub on 2026-12-27. The product owner reports the latest commits are deployed. The earlier toolbar snapshot (`b88f88e`) is historical only. Deployed runtime identity and tests have not been independently verified. This is a static integration map, not implementation authorization.

| Existing area | Possible responsibility to preserve or evolve |
|---|---|
| `TalkSpace.jsx`, `useCommunicationAssistance.js`, `assistanceTiming.js` | Event adapters and independent immediate assessment. Current send flow posts without dedicated risk evaluation; automatic draft evaluation is conditional and debounced. |
| `functions/assistance/`, `communicationOpportunity` in `functions/index.js` | Preserve authorized per-viewer context, Recognise/Personalise/Guide/Express and explicit wording requests as specialized capabilities. |
| `ChatAssistance.jsx`, `LivingOrb.jsx`, `IdeaPanel.jsx` | Preserve living orb and existing useful interaction flow; delivery is not the central intelligence engine. |
| `aiContext.js`, `useBridgeStore.js`, `firestoreSync.js`, `assistance/context.mjs` | Common authorized context, scoped knowledge, evidence and revision-aware synchronization. |
| `assistanceHistory.js`, `discovery.js`, `exchangeEngine.js`, `playGenerator.js` | Integrate cross-feature exposure, varied candidate sources and outcomes without leaking private assistance. |
| Games, quests, gestures, Exchange, reminders and activity infrastructure | Preserve useful features; integrate with common events and knowledge, and audit durable continuity. |
| Legacy analysis, prompts and Perspective components | Inventory actual active consumers and preserve relevant behavior, not obsolete pipelines. |

The updated version deliberately removed the old pre-send inference path. Automatic assistance is visible-chat-scoped and gated by permissions, debounce and current activity; a sent message authored by the viewer does not independently trigger an assessment. A prompt focused on connection opportunities is not an independent risk assessor. This explains plausible failure paths for the reported missed intervention, without establishing the exact runtime cause. Preserve consent and sending independence while separating immediate, everyday and continuous intelligence. The high-level architecture is unchanged by the updated baseline.

## 10. Traceability and system-level acceptance

| Requirement | Engines responsible | Constitution trace |
|---|---|---|
| Independent proactive assessment; short and consecutive hostile messages assessed | E01, E03, E04, E05, E06 | D01, C02, C04, B01–B03, B17–B18 |
| Ordinary play, disagreement, silence and adult tone respected | E02, E03, E04, E05 | D01–D02, C04–C05, C07, C11, B02, B09, B11–B12 |
| Articulation and useful reply assistance retained | E04–E06 | D01–D02, C01, C03, C17, B05, B18 |
| Cold-start diversity and independent creativity | E02–E05, E07 | D03–D05, C06–C10, B06–B09, B19 |
| Feasible, relationship-aware activities inside/outside app | E02, E04–E06 | D04, C11, C13, B10–B11 |
| Durable follow-through, voluntary mutual initiative | E01–E04, E06–E07 | D06–D07, C14–C16, B13–B14, B20 |
| Separate private coaching, correction, revocation | All, especially E02, E04, E06–E07 | C09, C12, C16, B15–B16, B20 |
| Versioned diagnostics, no silent regressions or stale results | All | C18, B17–B18 |

Phase 9 evaluation must test not only content quality but route selection, timing, recipient, privacy scope, state transitions, absence of unnecessary intervention, cross-surface diversity and recovery. No system component may be declared complete solely because it generates attractive output.

## 11. Approved decisions

- [x] A common intelligence architecture with seven logical engine responsibilities, not seven mandatory services or model calls.
- [x] Independent fast communication assessment, ordinary opportunity discovery and durable proactive continuity paths.
- [x] One logical orchestration authority over competing suggestions and delivery, even if execution is distributed.
- [x] Independent creative candidate sources and shared exposure awareness across features.
- [x] Separate personal and shared knowledge, consent and delivery scopes.
- [x] Explicit event, candidate, decision, experience and learning contracts, with revision-aware handling.
- [x] Preserve the deployed orb and other useful capabilities; defer interface and migration decisions until their design phases.

## 12. Open design decisions

Next: 03-KNOWLEDGE-MODEL.md must define evidence and claim types, personal/shared scopes, correction, retention, knowledge gaps, novelty and exposure selection. Then design the agent registry and orchestration rules, including how capabilities are composed, timing and event routing, and the degree of autonomy permitted for proactive tasks. Design privacy and safety controls before authorizing any implementation. Agent count, actual model selection, call budgets, data schemas, thresholds, schedule intervals, notification design and migration steps remain open.

**End of approved architecture.**
