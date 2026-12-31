# Staie Knowledge and Context Architecture

**Version:** 1.0 | **Status:** Approved by product owner on 2026-12-27 | **Date:** 2026-12-27  
**Authority:** [Product Constitution v1.0](01-CONSTITUTION.md) and [approved System Architecture v1.0](02-SYSTEM-ARCHITECTURE.md).  
**Technical reference:** repository `main` at `5209116ac61d2402294abfe8514cb52d328bea62`; product owner reports the latest commits are deployed. Static review only; deployed build identity and runtime tests remain to be verified.  
**Scope:** Logical knowledge, learning, retrieval, diversity, privacy and temporal contracts for E02 and E07. This is not a physical database schema, prompt rewrite, model-selection decision or authorization to change production code.

## 1. Design intent

Staie must learn about people without defining them. Knowledge exists to improve human interaction, not to maximize personalization, collect profiles or make people predictable. The AI must be equally capable of introducing a novel experience when nothing is known and of offering a relevant callback when rich knowledge exists. Its knowledge must not become a ceiling on creativity.

Four independent operations underpin the design: knowing (authorized evidence and claims), understanding (context-specific interpretation), selecting (usefulness and timing), and learning (evidence-linked updates). A generator cannot directly change durable knowledge, and a memory does not acquire a right to appear in an experience merely because it was retrieved. The system can have abundant knowledge and still choose something wholly new.

The word *partner* in existing code often means the other participant, not necessarily a romantic partner. All new logical contracts use person, participant, contact and relationship IDs. A user can have multiple independent relationships; no automatic pooling of other contacts' private or shared contexts is permitted.

## 2. Logical knowledge domains

These domains are data responsibilities, not necessarily separate databases. An observation can contribute to several domains through references without copying the underlying private text.

| ID | Domain | What belongs here | What does not |
|---|---|---|---|
| K01 | Individual knowledge | Self-described interests, tastes, skills, ambitions, language, communication preferences, explicitly shared experiences | Inferred personality labels asserted as facts; universal assumptions about an individual |
| K02 | Relationship circumstances | Relationship type and stage, distance, time zone, access to shared activities, availability if provided, agreed boundaries and interaction preferences | Automatic consent based on relationship label; assumed proximity or free time |
| K03 | Shared knowledge | Disclosed facts, mutually known memories, shared humor, collaborative interests, differences, jointly confirmed discoveries | Private coaching, hidden game answers, raw drafts, material from other relationships |
| K04 | Interaction evidence and state | Authored messages, revisions, selected excerpts, communication moves, topic threads, explicit questions and acknowledgments, temporary context | Permanent identity claims drawn from a single exchange; treating any reply as proof of understanding |
| K05 | Experience and continuity | Suggested/accepted/completed activities, invitations, intentions, commitments, dates, unresolved follow-ups, confirmed outcomes | Treating a suggestion as an agreement; rescheduling without consent |
| K06 | Exposure and feedback | Actual presentation events, topic/idea fingerprints, format, recipient, time, source themes, feedback and lifecycle references | Global scores of people; raw private drafts or unnecessary generated content |
| K07 | Exploration and knowledge gaps | Underexplored subject areas, optional discovery goals, new external or invented premises, provenance of novelty | Assumed dislike from missing information; required profile-completion targets |
| K08 | Private assistance and operational state | Owner-scoped coaching preferences, private corrections, authorized reflections, validity state, minimal task diagnostics | Shared verdicts about either person; covert exchange between private coaches |

### 2.1 Knowledge is multidimensional

Possible areas of discovery include interests, hobbies, favorite or disliked activities, creative skills, tastes, humor, ideas, experiences, aspirations, values, practical circumstances and communication preferences. They are open-ended rather than a fixed personality inventory. A person can like two conflicting things, have a context-dependent preference, explore a new interest, or decline to define themselves. The system can discover meaningful differences without generating similarity or compatibility scores.

### 2.2 Three contextual scopes and an explicit disclosure boundary

- **Owner-private:** The user's own private settings, authorized private reflections and coaching. Private items are never automatically promoted to shared memory.
- **Relationship-shared:** Material actually disclosed within that relationship and mutually confirmed information, each retaining its author and verification status. Shared does not imply jointly endorsed.
- **Operational:** Minimal event/decision identifiers and state used to ensure reliability, with appropriate partitioning and retention. A metadata identifier may itself be sensitive.

A user's cross-relationship personal profile may be useful for their *own* private assistance only if they explicitly permit it; whether and how to enable it remains a privacy-phase decision. Default to the selected relationship and its authorized owner context. An activity suggested to both people must not indirectly reveal a private preference, sensitive fact, private correction or information from another relationship. Even a paraphrase or semantic fingerprint can leak information. The audience of an input is distinct from the audience of an output.

## 3. Evidence and claims are different records

An evidence record identifies something that occurred or was stated. A claim expresses a bounded interpretation or fact supported by evidence. Do not copy all messages into a second AI memory database; use references to canonical data, with authorized excerpts retrieved only when needed. In particular, raw unsent drafts are transient by default and not durable evidence for a shared profile.

### 3.1 Evidence types

| Evidence type | Example | Permitted inference |
|---|---|---|
| Self-report | “I love making miniature models.” | The speaker states a positive preference, with its original context. |
| Other-person report | “She likes model-making.” | The other participant reports this; not owner confirmation. |
| Observed action | Joins a model-making challenge. | Participated in that particular activity. |
| Explicit experience feedback | “That challenge was fun.” | Reports enjoyment of that experience, not every activity in its category. |
| Repeated independent observations | Initiates several discussions about model-making at different times. | May support a tentative interest hypothesis; not identity or explicit preference. |
| Shared agreement | Both accept a particular challenge and agree on Saturday. | Shared commitment with the actual agreed terms, not proof it will happen. |
| Correction / withdrawal | “Actually, I only liked doing that with you.” | Replaces or narrows the claim in its relevant scope. |
| Missing evidence | No messages mentioning model-making. | Unknown, not dislike or lack of interest. |

Evidence is not an instruction to the model. Quoted language, sarcasm, fictional scenarios, forwarded messages, game roles and AI-generated text are distinguished from authored factual statements. An AI suggestion is not evidence that the suggested premise is true. User adoption of generated wording is evidence of the resulting authored message, with context, not independent corroboration of every extracted interpretation.

### 3.2 Claim types and lifecycle

| Type | Meaning | Example |
|---|---|---|
| Observation | Specific occurrence or expressed statement | Accepted a photography challenge on a date. |
| Hypothesis | Tentative possible interpretation supported by references | May be curious about photography. |
| Stated preference | Owner explicitly describes what they enjoy, dislike or want | “I prefer nighttime photography.” |
| Confirmed fact | Appropriate authorized confirmation of a fact | Both confirmed they live in different countries. |
| Shared agreement | Participants explicitly agree to something | Meet online Saturday to exchange photos. |
| Temporary state | Time-limited circumstance or preference | Busy until Friday; wants a quiet evening. |
| Derived summary | Bounded synthesis with references, not an independent source | Recent conversations have included three creative projects. |

Logical status: `candidate`, `active`, `disputed`, `superseded`, `expired`, `withdrawn`, `deleted`. These are not a mandatory linear progression. A direct self-report can support a stated preference immediately, while a hypothesis does not become a confirmed preference merely because a model assigns it a high score. A contested claim is withheld from personalization or used only as explicitly disputed context where authorized. A new temporary preference can guide the present without erasing a long-term preference. Owner corrections take precedence over model inference, but do not rewrite another person's authored history. Different accounts of an event may coexist without an AI verdict.

### 3.3 Logical records (illustrative, not finalized database fields)

```text
EvidenceRef {
  evidenceId, sourceType, sourceId, sourceRevision, authorId,
  scopeId, audience, occurredAt, observedAt, accessRevision,
  provenance, validityState
}
KnowledgeClaim {
  claimId, subjectId, relationshipId?, scopeId, audience,
  kind, topicId?, predicate, value, qualifiers,
  evidenceRefs[], sourceAuthority, uncertainty, status,
  observedAt, lastSupportedAt, validFrom?, validUntil?,
  supersedes?, correctionRef?, version
}
```

Source authority, support and uncertainty are distinct from topical relevance. Model confidence is not calibrated probability. Exact numeric promotion rules are deferred until tested. The record should permit uncertainty to be represented without inventing precision. Evidence may support more than one interpretation. Never write a private inference into shared knowledge without an explicit authorized disclosure mechanism. Do not create durable clinical or personality labels from observed interactions.

## 4. Learning engine and lifecycle

E07 receives normalized events with authority and revision. Extraction proposes bounded observations or claims; authorization, evidence validation and update rules determine whether they can be retained. No specialized agent directly writes durable knowledge. Human corrections, source edits/deletions and consent changes enter the same event system as learning events.

```mermaid
flowchart TD
  A[Authorized conversation or activity event] --> B[Evidence identity and provenance]
  B --> C[Extract observations and candidate claims]
  C --> D{Authorized and supported?}
  D -->|No| Q[Discard or keep transient uncertainty]
  D -->|Yes| E[Reconcile existing claims and scope]
  E --> F[Record observation or appropriate claim]
  F --> G[Relevant context for future tasks]
  H[Correction, deletion, consent change, time] --> E
  H --> I[Invalidate affected context and pending work]
  I --> G
```

### 4.1 Rules for evidence accumulation

- An accepted suggestion, completed activity, positive response and explicit preference are different events with different implications. The system may retain an experience outcome without changing any trait or preference.
- Multiple references to the same event, repeated model summaries, or two devices replaying a message are not independent evidence. Deduplicate by source identity and revision. Avoid reinforcing generated suggestions by feeding them back into the knowledge model as user interests.
- Repeated observations may justify a tentative hypothesis if independent and relevant. A claim's scope should remain as narrow as its evidence. Explicit self-report or correction controls whether a preference is owner-confirmed.
- Silence, a skipped prompt, delayed reply or declined invitation does not establish dislike, rejection, lack of care or a communication diagnosis. A decline applies to that invitation unless the user states a broader preference or boundary.
- A known dislike is different from a current lack of availability, a hard boundary, an unfamiliar activity and simple uncertainty. Explicit boundaries and safety are enforced; exploratory preferences can change without overriding consent.
- Revealed activities follow the same evidence distinctions as conversation (ADR-021). A literal, attributed self-report may inform personalization immediately under current shared learning and activity grants. Preserve its qualifications and self-report provenance separately from explicit confirmation. Keep contextual observations tied to the event, inferred preferences tentative, and corrections authoritative. Exclude fiction, guesses, unrevealed answers, generated premises and participation alone. Scope retrieval to the current grant epoch and honor contest, removal and expiry.
- Learning is not exclusively passive: revealed game answers, voluntary feedback, shared discovery and explicit profile settings supply evidence. Unrevealed answers remain private. Any processing of private material must be separately authorized; a game participation decision is not blanket consent to AI retention.
- A durable claim about a person's sensitive information is not required merely because the data exists; default to minimization and explicit control. Avoid inferring sensitive personal attributes when unnecessary. Detailed consent, retention, review and correction UX belong to Phase 8.

### 4.2 Time, contradiction and correction

Store event time separately from ingestion and processing time. Preserve date precision and time zone; do not convert “sometime next week” into a specific date without agreement. Temporary states expire or become uncertain when their evidence is no longer current. Stable self-reported interests do not automatically disappear on a timer; relevance can decrease without rewriting the claim. Contradictions trigger reconciliation rather than blind overwrite. The user's latest applicable statement is prioritized, including exceptions to general preferences. Recompute or invalidate dependent summaries, recommendations, context caches and pending work on correction, deletion, consent revocation or source revision. Do not allow a deleted claim to reappear from a stale summary or embedding. Preserve only necessary deletion/invalidity markers within retention policy; do not retain deleted content by relabeling it metadata.

## 5. Relationship knowledge is not two individual profiles combined

The relationship context has its own lifecycle, independent of the individuals' interests. Treat relationship type, stage, distance and boundaries as declared or unknown; they may change. Record who made a declaration and which participants confirmed it. Avoid using an old location or availability statement as present fact.

| Context dimension | Example | Consequence for selection |
|---|---|---|
| Type / stage | Siblings; friends; early dating; established adult partners | Appropriate tone and activities; no presumed romance, intimacy or consent |
| Geography / time | Different countries and time zones | Prefer remote or asynchronous options; in-person suggestions need feasible circumstances |
| Interaction style | Self-described appreciation for directness or playful debate | Use as guidance, not a requirement to respond in that style every time |
| Boundaries and permissions | Proactive prompts enabled; specific topic excluded | Authoritative gating before inference and delivery |
| Current availability | Explicitly busy tonight | Avoid assuming time for an activity; allow defer or decline |
| Shared experiences | Completed a project; an old inside joke | Candidate inspiration, not default topic |
| Differences | Different interests or opposing stated views | Explore constructively when appropriate, without attempting to resolve identity or opinion |

Do not infer adult status or consent from relationship type, previous content or a user's private report. Treat consensual adult communication, profanity and teasing in context rather than sanitizing ordinary expression, subject to applicable safety and provider limits. Relationship type must not override a current boundary. Avoid assuming that a person's permission to receive an invitation is the other person's permission to participate. When important feasibility is unknown, prefer a flexible idea or ask a concise question at the appropriate time.

## 6. Task-specific context retrieval

A context view is an authorized, versioned projection, not a full memory dump. E02 retrieves based on the task purpose, actor, recipient, relationship, current event, and permissions. E04 decides which capability to activate. Access checks are required at retrieval and before delivery; do not pass a private source into a shared generation task and expect a prompt to prevent disclosure.

```text
ContextRequest { taskId, taskPurpose, actorId, intendedAudience,
  relationshipId, eventRef, interactionRevision, consentRevision }
ContextView { requestId, authorizedParticipantIds, roleBindings,
  currentInteraction, relationshipCircumstances, relevantEvidence,
  applicableClaims, unresolvedPoints, openExperienceRefs,
  exposureSummary, optionalDiscoveryAreas, uncertainty, exclusions,
  validityRevision, expiresAt? }
```

| Task | Context to prioritize | Context not needed by default |
|---|---|---|
| Immediate risk assessment | Current draft only with permission, recent exchange including consecutive messages, sender/receiver IDs, immediate boundaries, uncertainty | Game preferences, hobbies, broad memories, unrelated private notes |
| Understanding / expression | Selected exchange, quotes, actual stated intent, owner's preferences and authorized relevant corrections | Other person's private coach, speculative diagnosis |
| Chat discovery | Current conversational openness, relevant shared experiences, available themes and exposure, unexplored domains | Full archive and private facts irrelevant to this opportunity |
| Exchange / game generation | Relationship circumstances, safe shared interests and differences, varied novelty, actual prior exposure and activities | Entire chat transcript; need not anchor to a known hobby |
| Continuity | Active commitment record, participants, lifecycle, agreed timing, changes, notification consent | Historical romantic/psychological analysis |
| Reciprocity | Evidence of activity initiation and contributions across permitted surfaces, uncertainty about offline interaction | Ranking, partner blame, inferred care or relationship scores |

Prioritize exact selected and recent evidence, unresolved points and time-relevant commitments; then add relevant durable evidence, semantic recall and alternative interpretations if useful. Retrieve meaningful spans and quoted context, not arbitrary truncation that removes the substantive point. Use bounded task-specific limits, not unbounded history. Mark gaps when context is unavailable. Relevance and source authority are distinct retrieval features. The task should know whether knowledge is unknown, inaccessible, stale or not applicable without learning the inaccessible contents. Stable IDs identify speaker roles even when display names coincide. Do not assume a turn was understood merely because the other person responded. Track the state of substantive points with evidence and uncertainty, rather than automatically marking all older points closed.

## 7. Diversity and exposure architecture — the cold-start solution

This section directly addresses the behavior that drove the earlier prompt restrictions. It is not a ban on repeating a topic. It changes how opportunities compete, what the system remembers about its own behavior, and how learning is updated.

### 7.1 Independent inspiration sources

| ID | Source | Example with sparse knowledge |
|---|---|---|
| S01 | Present interaction | An interesting detail someone just mentioned. |
| S02 | Familiar knowledge | Revisit a genuine shared interest when useful. |
| S03 | Difference / combination | Connect one person's skill with an unfamiliar activity for the other. |
| S04 | Unexplored aspects | Invite discovery of creativity or a way of thinking not yet encountered. |
| S05 | Independent novelty | Invent a small shared experiment, creative constraint or surprising topic unrelated to previous conversations. |

S04 and S05 require no personal fact anchor. They still obey feasibility, consent and timing. A candidate can be based on more than one source. The pool must not collapse to S02 when only a few facts exist. Generators may propose multiple diverse premises in one bounded call or draw from another approved source; the exact candidate count, models and call strategy remain open. No arbitrary fixed ratio between novelty and familiarity is approved. A user explicitly requesting a familiar subject overrides a diversity preference, but not consent or safety.

### 7.2 Cross-feature exposure ledger

Use one logical ledger for AI-introduced topics, premises and activities across orb, games, Exchange, quests, prompts and future surfaces. This is distinct from a person's preference profile. Record actual presentation, not merely a generated candidate that was discarded. Record user-initiated repetitions separately so their genuine interests are not penalized as AI overuse. Distinguish private display from a shared invitation and record the actual audience; no cross-user leakage of private offers. A shared proposal can use authorized shared exposure; private exposure belongs to the viewer unless expressly shareable in privacy-safe form.

```text
ExposureRecord {
  exposureId, ideaId, semanticPremiseKey, topicRefs[], format,
  inspirationSource, knowledgeRefsUsed[], feature, actorOrOrigin,
  audienceScope, relationshipId, presentedAt, sourceRevision,
  decisionRef, experienceRef?, outcomeRef?, visibilityState
}
```

A semantic premise is the underlying idea, not its literal wording. “Take a photo of something blue” and “Find a blue object and photograph it” are substantially the same premise. A new format alone is not novelty. Topic families and premise similarity are useful alongside exact hashes, semantic IDs, referenced knowledge and timing. Embeddings or comparable indexing may help, but choice and privacy implications are deferred. Semantic fingerprints are not guaranteed anonymous and must inherit access controls. Do not persist raw generated private guidance just to measure repetition.

### 7.3 Candidate selection, not prompt suppression

Selection is two-stage:

1. Check authority, consent, safety, audience, relationship fit, feasibility, current-state validity and explicit user intent. A hard boundary is not a soft ranking penalty.
2. Compare eligible candidates for expected human value, moment fit, novelty, meaningful variety, evidence quality, receptiveness, format fit and recent exposure. Reduce the relative attractiveness of overused AI-introduced themes and premises; diversify across different topics, formats and inspiration sources. Do not globally ban an interest or skill after one use. If no useful eligible candidate exists, defer or remain quiet rather than force low-quality filler.

Illustrative scoring terms (no numerical weights or implementation selected): `value + contextualFit + meaningfulNovelty + explorationValue - exposureSaturation - interruptionCost - uncertaintyCost`. For urgent communication assessment, diversity or cooldown for ordinary content must never suppress detection. When fulfilling an explicit request or following through on a commitment, assess that task on its own merits, not as a redundant unsolicited novelty suggestion.

The policy can use recency, semantic similarity, exposure frequency and concentration across surfaces to distinguish stale recurrence from useful continuity. A shared inside joke may be delightful in a fitting moment but should not become every game's premise. A repeated ritual requested by the people is not unwanted repetition. An accepted activity with pending follow-up is not an excuse to continually suggest similar new activities. Soft ranking penalties should relax when appropriate and be observable in testing; do not add accumulating rules that block entire categories. If generation is repeatedly stale, broaden the source pool or change the experience format rather than asking the same generator to try harder indefinitely.

### 7.4 Cold-start and discovery loop

With no history, the system knows very little about preferences; it does not know that people are uninteresting. Draw from a diverse set of feasible, relationship-appropriate experiences. Offer varied opportunities, e.g. collaborative imagination, small observation games, a story exchange or remote challenge, subject to the known relationship context. Where even the relationship context is unknown, keep it neutral and flexible. Knowledge gaps identify possibilities rather than missing required fields. Do not ask the user to disclose sensitive information or use a game as hidden assessment.

After an activity, capture the outcome separately from claims. An activity might reveal explicitly stated preferences, a new difference, a new shared interest or simply an enjoyable experience. An accepted novelty idea does not automatically dominate subsequent suggestions. Rich knowledge improves *choice*, not the obligation to use it. When a pair already knows each other well, S04 and S05 remain useful: the system can introduce a genuinely novel activity without assuming either participant will enjoy it.

Example: only known facts are that A enjoys music and B once made a joke about coffee. The next several experiences can explore imagination, a remote observation challenge, contrasting opinions about a harmless topic, a music-related collaboration if fitting, and a new activity neither knows. If B enjoys the remote observation challenge once, retain the specific experience and feedback; don't turn observation challenges into B's identity. If the couple explicitly wants a repeat, offer it. This sequence illustrates diversity, not a prescribed ordering or quota.

## 8. Knowledge about experiences and future significance

E01 owns current lifecycle; E02 exposes the associated knowledge; E04 decides actions; E06 handles delivery; E07 learns outcomes. Distinguish an AI suggestion, a human invitation, mutual acceptance, confirmed timing, activity in progress, completion, cancellation and expiry. A suggestion or unconfirmed intention cannot create a scheduled obligation. A commitment record keeps participant-specific assent, due window, explicit responsibility if agreed, relevant consent and validity state. An outcome is not automatically a stable preference.

```text
ExperienceKnowledge { experienceId, type, relationshipId,
  origin, audience, participants, linkedEvidenceRefs[],
  state, participantResponses[], agreedTimeWindow?, timeZone?,
  followUpPermission, followUpState, outcomeRefs[], revision }
```

Future significance is represented explicitly rather than relying on a chat model to rediscover old text. A task may query agreed commitments becoming due, unfinished experiences or relevant events with unknown outcomes. An uncertain event is not a completed event; a closed commitment is not reopened without new evidence. If someone defers, declines or cancels, update the lifecycle and invalidate pending work. Do not send reminders repeatedly until people comply. Proactive scheduling, recipient selection, deduplication and frequency are Phase 6 responsibilities.

For reciprocity, record meaningful contributions where authorized (initiating an experience, accepting an invitation, proposing an alternative, following through, sharing a discovery), not a message-count scoreboard. Offline effort and other forms of care may be invisible. These observations can inform private, natural opportunities to initiate, not comparisons or judgments. No participant-facing contribution score.

## 9. Integration with the current repository

The current orb already makes important advances. Preserve `functions/assistance/context.mjs` authorization, viewer-scoped communication settings, explicit sharing, the separation of guidance and wording, and stale-result handling in `useCommunicationAssistance.js`. Its Recognise/Personalise/Guide/Express process is a candidate specialized capability; the knowledge system should provide appropriate authorized context to it, not force all tasks through it.

| Existing area at pinned baseline | Design implication |
|---|---|
| `functions/assistance/context.mjs`, `contract.mjs`, `src/lib/communicationAssistance.js` | Reuse and audit existing per-viewer/context authorization; extend through a common scoped retrieval contract. |
| `src/lib/assistanceHistory.js`, `assistanceTiming.js` | Local 20-entry/7-day orb history and ordinary timing logic are useful but insufficient as global cross-feature exposure or immediate risk policy. Reconcile or migrate exposure by audience; don't expose private guidance. |
| `src/lib/discovery.js`, `exchangeEngine.js`, `playGenerator.js` | Existing history, recent shares, fact and joke filters show the need for unified candidate inspiration and exposure selection. Preserve useful generation behaviors, replace redundant ad hoc repetition rules only after regression tests. |
| `src/lib/aiContext.js`, `agentOrchestrator.js`, `useThreadAnalysis.js`, `useBridgeStore.js`, `firestoreSync.js` | Audit legacy memory claims and consumers, data migration, evidence provenance, role IDs and lifecycle. Do not assume old analysis code is active or trustworthy. |
| Daily Question, Pass the Ball, Teach Me, Two Truths, Silly Deck, Quests, Exchange | Supply authorized revealed answers, activity lifecycle and exposure events via adapters; no redesign prescribed in this phase. |
| `TalkSpace.jsx`, `useCommunicationAssistance.js` | The current send flow has no dedicated immediate risk evaluation; this is an event/orchestration responsibility, not a knowledge-retrieval fix. Keep sending independent of ordinary reply generation. |

Migration must not convert historical AI-generated emotions, lens profiles or unverified memory into confirmed facts. Where provenance is missing, label legacy material as tentative, seek confirmation when genuinely useful, or exclude it. Preserve human-authored shared data and active commitments. Device-local exposure history may be imported only under a scoped retention and consent policy; no requirement to reconstruct unknown historical exposures. Actual read/write paths, rules, deployment and tests will be verified in Phase 10. No source modifications in this phase.

## 10. Behavioral acceptance and traceability

| ID | Required behavior | Constitution trace |
|---|---|---|
| KM01 | Empty context produces a varied feasible discovery pool; no fabricated interests. | C06, C08, B06 |
| KM02 | One known joke cannot dominate orb, games and Exchange; real requested reuse remains available. | C08, B07 |
| KM03 | Acceptance once creates an experience observation, not a favorite. Decline once does not create dislike. | C09, B08 |
| KM04 | Independent creative candidates are available even with many known preferences. | C06, C08, C10 |
| KM05 | A person's self-report, a partner's report and an inferred interest remain distinguishable. | C09, C12 |
| KM06 | Replayed events, duplicate summaries and generated suggestions cannot amplify support. | C09, C18 |
| KM07 | User correction or source deletion invalidates derived claims and pending context. | C09, C12, B16 |
| KM08 | Private draft, hidden answer or cross-contact knowledge never leaks into shared proposals. | C12, B15, B20 |
| KM09 | Relationship type, current distance, consent and feasibility apply consistently across surfaces. Unknowns stay unknown. | C11, B10–B11 |
| KM10 | Exposure tracks semantic premises and actual presentation; a paraphrase is not necessarily novelty. | C08, B07 |
| KM11 | New message does not automatically close all substantive points. | C05, B04 |
| KM12 | Active commitment follow-up differs from repetitive unsolicited ideas; cancellation stops pending action. | C14, B13, B20 |
| KM13 | Immediate risk assessment is not penalized by exposure fatigue or lack of personal history. | C04, B01–B02, B18 |
| KM14 | Meaningful contributions are represented without care scores, false equality or offline assumptions. | C15, B14 |
| KM15 | Revoked consent applies to retrieval, learning, cached results and delivery across all relevant features. | C12, C16, B20 |
| KM16 | A discovery activity benefits the people even if nothing is retained by the AI. | C10, B19 |
| KM17 | Temporary circumstances and explicit exceptions override stale generalizations without erasing durable preferences. | C09, C11 |
| KM18 | One participant's private assistant can differ from the other's without sharing private evidence or verdicts. | C02, C12 |

Tests should cover controlled synthetic evidence, longitudinal sequences with changing context, sparse and rich histories, multi-contact isolation, simultaneous device events, both participants' perspectives, legitimate repeated activities, and semantic repetition across features. Measure user-facing usefulness, diversity, appropriateness, evidence correctness, privacy and continuity; do not optimize for disclosure volume, message counts or acceptance rates. Thresholds, test fixtures and evaluation methods belong to Phase 9.

## 11. Approved decisions (2026-12-27)

- [x] Adopt separate logical knowledge domains and distinguish evidence, claim, context, exposure and experience records.
- [x] Make learning evidence-linked, correction-aware and scoped; do not turn one-off behavior into a durable preference.
- [x] Use relationship-specific and task-specific context with owner-private and shared boundaries.
- [x] Use independent inspiration sources and a coordinated cross-feature exposure ledger; use soft selection against fixation rather than prohibitions on ordinary topics.
- [x] Represent knowledge gaps as discovery possibilities, not mandatory profile completion.
- [x] Represent experience lifecycle and future significance explicitly; record contribution opportunities without relationship scoring.
- [x] Preserve the new orb's useful authorization, retrieval and wording mechanisms while separating them from global intelligence responsibilities.

## 12. Deferred choices and dependencies

Phase 4 defines the agent registry and the precise capabilities that consume these context views and propose knowledge changes. Phase 5 defines event and task routing, independent immediate assessments, selection and arbitration. Phase 6 defines time-based proactive work. Phase 7 maps experiences and correction controls to UI. Phase 8 finalizes explicit consent, disclosure, deletion and retention policies, including whether cross-relationship personal context is permitted. Phase 9 defines evaluation. Phase 10 chooses physical schema, storage, search/indexing, exposure synchronization, migrations and compatibility, cost and latency budgets, and model/provider deployment after a current baseline audit. No fixed weight, cooldown, profile schema, agent count, embedding service or storage product is selected here.

**End of approved knowledge architecture.**
