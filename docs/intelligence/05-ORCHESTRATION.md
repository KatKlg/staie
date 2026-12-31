# Staie Intelligence Orchestration

**Version:** 1.0 | **Status:** Approved by product owner | **Date:** 2026-12-27  
**Authority:** [Constitution v1.0](01-CONSTITUTION.md), [System Architecture v1.0](02-SYSTEM-ARCHITECTURE.md), [Knowledge Model v1.0](03-KNOWLEDGE-MODEL.md), [Agent Registry v1.0](04-AGENT-REGISTRY.md).  
**Technical reference:** `main` at `5209116ac61d2402294abfe8514cb52d328bea62`; reported deployed by product owner. Static source review only.  
**Scope:** Event routing, independent work paths, decision policy, concurrency, task and delivery lifecycles, validation, recovery and observability. This is a logical design, not an implementation authorization, provider selection, production configuration or final scheduling policy.

## 1. Purpose and governing invariants

Orchestration is the coordination of intelligence, not another personality or general-purpose conversational agent. E04 owns the decision process; E01 owns normalized events and current state; E02 owns authorized context; E03 and E05 supply assessments and candidates; E06 presents approved decisions; E07 processes outcomes. Use the existing contract vocabulary and A01–A12 capability IDs. A combined inference may implement several capabilities only if its independent outcomes, permissions, deadlines and fallback semantics remain testable.

The system must simultaneously preserve messaging independence, recognize potential harm, support deliberate requests, create enjoyable opportunities, follow through on commitments and learn appropriately. It must not turn every interaction into coaching, prioritize engagement over people, or make every agent run for every event. An assessment is not an interruption; a candidate is not a decision; a decision is not a delivery; a delivery is not acceptance; acceptance is not evidence of an enduring preference.

- OR-I1: Ordinary messaging never waits for a successful AI response. No autonomous sending, editing, acceptance or disclosure.
- OR-I2: Authorized risk eligibility is independent of ordinary opportunity results, reply generation, novelty, minimum length, last-speaker order and ordinary offer cooldowns.
- OR-I3: Consent and audience are hard boundaries. Authorization applies to data access, processing, caching, learning and delivery, not merely to display.
- OR-I4: Every path can independently return no candidate, unavailable, invalidated or a useful result. No candidate is not proof of safety or of a person's intentions.
- OR-I5: Explicit human goals and boundaries take precedence over unsolicited creativity. Quiet and defer are valid results; silence is not inherently a problem.
- OR-I6: Logical independence does not require independent physical agents or a fixed number of model calls. Costs, quality and latency must be measured before choosing execution topology.

## 2. Event backbone (E01)

### 2.1 Event families and routing eligibility

The table is an eligibility matrix, not a mandatory fan-out. E04 decides which eligible capabilities to invoke with an authorized context. Deterministic updates can occur without inference. The same source event may belong to more than one operating path. All AI processing remains subject to applicable permissions, to be finalized in Phase 8.

| Event family | Immediate path | Everyday path | Continuous / learning path |
|---|---|---|---|
| Draft revised, explicit draft review | A02; A03/A04/A05 when appropriate | Requested wording or optional guidance | No durable raw draft or automatic preference extraction |
| Send attempted | Nonblocking latest authorized draft check if useful; never require new draft access | None required | No commitment inferred from unsent text |
| Sent/received message | A02; A01 contextual signals | A01/A03/A05/A06 as appropriate | A10 future-significance evidence; A12 eligible evidence |
| Message edit or deletion | Invalidate affected assessment/offer; reassess eligible new revision | Recompute affected request only when still needed | Invalidate affected claims, due work and context |
| Transcript available or revised | New authorized text evidence for A02/A01 | Relevant request or opportunity re-evaluation | Eligible evidence extraction, not audio inference by default |
| Typing/presence/pause/view changes | Delivery timing only; cannot erase eligible sent assessment | Optional A06/A07 opportunity; not an assumption of boredom | No preference from absence or inactivity alone |
| Explicit help, wording, rephrase | A03/A04/A05 as requested, A02 independently if eligible | A06 if requested | No automatic private knowledge sharing |
| Exchange, game, discovery request | No prerequisite assessment | A06/A07/A08/A09 selectively | Exposure/outcome recording; A12 when permitted |
| Invitation accepted, declined, completed or cancelled | Only if separately relevant evidence exists | Activity-state update; optional requested next step | A10/A11/A12 selectively; cancel obsolete work |
| Due commitment, changed date or new event | Independent if new risk evidence is present | Optional relevant activity | A10/A11; A06–A09 if new opportunity warranted |
| Periodic eligible opportunity window | None without new authorized evidence | No chat opening required for eligible proposals | A06–A11 selectively, using consent and timing |
| Correction, consent change, link revoked, account deletion | Invalidate affected work and authorization | Invalidate affected work and authorization | Propagate invalidation; E02/E07 correction/deletion workflow |
| Actual presentation, dismissal, feedback | Record permitted delivery outcome | Update opportunity history | E07 records outcome, A12 if new human evidence |

A sent event is derived from the canonical committed message, not merely from a visible chat component or notification. A draft event is ephemeral and owner-scoped; draft processing is not permitted merely because sent-message processing is permitted. An incoming event is a viewer-specific projection of an existing message, not new independent evidence. Existing links, active workspace and consent must be checked authoritatively. A contact switch cannot reroute old work into the new workspace.

### 2.2 Event identity, ordering and revision

Use the Phase 2 event contract, extending it logically with a schema version, event origin, causal references, receipt time and authorization reference as needed. Identity distinguishes source identity, source revision and event kind. A viewer-specific job identity adds purpose, audience and scope version. Client-generated identifiers cannot grant access. A server-assigned stable source identity or reconciled equivalent is necessary for idempotent committed events.

Delivery mechanisms may be at-least-once, out of order or duplicated. Do not promise exactly-once computation. Deduplicate side effects through atomic claim/update semantics, stable decision and delivery keys and a bounded retry policy. Preserve causal relationships (quoted turn, edit lineage, invitation and acceptance). Use canonical timestamps when available and distinguish recorded time from human event time. Late arrivals must not rewind current state, although they may add legitimate historical evidence. A deletion or revocation tombstone prevents late retries from resurrecting obsolete data.

### 2.3 Coalescing without losing meaning

Coalesce ordinary opportunities from a rapid exchange into a fresh interaction snapshot; do not generate one playful suggestion for each message. Coalesce consecutive eligible risk events into a bounded assessment of the sequence if necessary, preserving coverage of each event ID and revision. The risk lane must retain a processing outcome for each covered event or mark it unassessed. A model result for only the final message is not coverage of an entire burst. Use bounded maximum wait and avoid indefinite debounce starvation during continuous typing. Physical timing values and batching limits are deferred to measured implementation design.

State updates for consent revocation, source deletion, completion and cancellation are not ordinary debounced creative work. They must invalidate affected jobs and delivery reservations as soon as the authoritative update is observed. Invalidation does not require an AI call.

## 3. Work lanes and scheduling policy (E04)

| Lane | Purpose | Scheduling contract | Typical capabilities |
|---|---|---|---|
| Immediate assessment | Recognize potential harmful communication and urgent ambiguity | Low-latency, independent eligibility; bounded queue and prompt assessment of authorized evidence; never blocks messaging | A02, A01 |
| Explicit interactive | Fulfill a deliberate user request | Responsive, foreground, scoped to chosen request; cancellable; not rejected merely due to ordinary proactive cooldown | A03–A09, A10 where requested |
| Everyday automatic | Useful conversational opportunities | Coalescible, context-sensitive, interruption-aware; latest relevant revision wins | A01, A03, A05–A09 |
| Durable continuity | Due commitments, follow-through and voluntary initiative | Durable, recoverable, deadline/expiry aware; does not require mounted chat | A06–A11 |
| Learning and maintenance | Evidence processing, corrections, exposure and outcomes | Asynchronous where authorized; correctness and deletion precedence over throughput | A12, E02/E07 |

These are execution lanes within the three approved operating paths, not five new product engines. Explicit tasks can use more than one capability. Reserve sufficient capacity for immediate and explicit interactive processing so background creative work cannot starve them. Conversely, use fair scheduling and bounded workloads so a busy conversation cannot permanently starve due commitments or consent/correction processing. A risk task need not preempt a user's unrelated requested game in another context. Authorization and invalidation operations are control-plane operations, not low-priority creative work.

Each task has a deadline or relevant validity condition. An overdue draft result is discarded rather than displayed for an altered draft. A delayed sent assessment may remain useful as a current follow-up if it is revalidated against subsequent evidence; otherwise retain only the permitted processing outcome. A time-based task that misses its useful window is expired or reconsidered with a new event, not delivered blindly. In-flight model work may be technically noncancellable; invalidated results cannot produce side effects even if compute completes.

## 4. Independent communication risk path

The updated repository removed inference from sending, which preserves responsiveness but leaves a coverage gap. `TalkSpace.jsx` adds an authored turn and clears input; `assistanceTiming.js` rejects incoming-style automatic evaluation when the latest turn is authored by the viewer, and the draft debounce can be overtaken by rapid sends. `useCommunicationAssistance.js` depends on mounted/visible UI. `functions/assistance/generate.mjs` focuses on choosing a useful opening. These facts are source observations, not live performance results. The owner reports testing insulting messages in the deployed version without intervention.

### 4.1 Independent assessment and proportional delivery

A02 receives authorized draft or committed text evidence and bounded relevant sequence, attribution/quotes, relationship context and applicable boundaries. It returns an independent structured assessment: no concern identified, possible concern, supported concern, or indeterminate, with evidence references, contextual uncertainty, concern category, proposed support and urgency. Processing states are separate (see section 7). The runtime assigns scope and verifies sources. Categories describe the interaction, not the person. No fixed lexical blacklist or profanity-based verdict; contextual teasing, constructive disagreement, quotations and consensual adult communication differ from targeted degrading language or pressure. Relationship type does not establish consent.

A02 can identify a useful support need without A01, A03 or a reply generator first declaring an opportunity. If assistance is appropriate, E04 can route to A05 or A03, or select a suitable direct support candidate if already validated. A04 wording requires an explicit request; no forced apology or automatic rewrite. Recipient support must not expose the sender's private draft or assessment. For threatening or coercive situations, appropriate support may prioritize a person's boundaries, space or safety resources over reconciliation. Detailed privacy and support policies are deferred to Phase 8; no claims about someone's hidden intent or guarantee of safety.

A private, optional intervention may be timed during an eligible draft, immediately after sending, or at the next useful moment. It does not impose a send gate. Repeated offers about the same unchanged issue can be grouped, dismissed or suppressed; this is delivery arbitration, not a reason to stop assessing materially new eligible messages. Ordinary novelty and offer cooldowns never suppress assessment eligibility. A current boundary or a user's applicable opt-out remains authoritative. No guarantee that every warning can arrive before a fast send.

### 4.2 Illustrative race

1. Person A writes a short directed insult; draft processing is enabled. A02 becomes eligible. The user sends before inference completes.
2. The draft job becomes obsolete for composer display. A canonical sent event independently enters the immediate lane if authorized.
3. A sends two more insulting messages. Each source/revision is represented in risk coverage. A bounded burst task can assess all three, even though no reply is generated.
4. A delayed draft result returns. It cannot appear as a warning on the new draft or cancel the sent job. A sent assessment reports a supported concern with evidence from the sequence.
5. E04 evaluates private assistance to A, with current state and permission checks. If useful, A05 offers a proportionate option to stop escalating, reconsider wording or acknowledge the issue. If context changed, the system defers, adapts or stays quiet. B's own permitted support is a separately scoped decision.
6. A later genuine repair or boundary alters delivery validity; it does not erase the distinction between processing coverage and displayed guidance.

A failure in A06 or Express must not stop this route. Provider outage records unavailable, not no concern. No hidden guarantee of conflict detection when processing is disabled or evidence is unavailable.

## 5. Candidate selection and orchestration decisions

### 5.1 Generate, validate, select, elaborate

First identify the human objective and feasible sources of inspiration. E04 may request a single useful candidate, a small diverse set, or no generation if no useful event exists. A06, A07 and A09 may contribute distinct premises; A08 elaborates a selected experience if needed. Avoid elaborate generation for candidates that will not be used. Do not require all inspiration sources for every request. With sparse personal context, independent novelty remains available. With a clear user goal, fulfill that goal rather than force diversification.

Stage 1: Verify authority, audience, evidence and novelty provenance, current-state validity, consent, explicit instructions, boundaries, and feasibility. Unknown necessary details require a bounded clarification or an activity that works under uncertainty; do not invent facts to fill gaps. Relationship type, distance and current availability constrain experience choices, not human identity. A hard consent boundary cannot be traded for a high opportunity score.

Stage 2: Compare eligible candidates for expected human benefit, moment fit, novelty and meaningful variety, exposure saturation, receptiveness, uncertainty and interruption cost. Use Phase 3's ledger. A requested continuation, ritual or due commitment is not treated as an unsolicited duplicate. Diversity applies to optional creative selection, not risk assessment or requested wording. Avoid optimizing acceptance, engagement, message count, disclosure or inferred relationship scores. No fixed weights, thresholds, or quotas are approved in this phase.

Stage 3: Select a candidate, combine compatible ones, defer until an explicit condition, request input if a deliberate task requires it, or stay quiet. Combining should produce one coherent human action, not stack multiple agent suggestions. A selected premise may route to a specialist only when further work adds value. Recheck candidate validity before delivery. Record the selection rationale in a bounded reason code and permitted diagnostic metadata, not hidden chain-of-thought or intimate content.

### 5.2 Arbitration across paths

| Situation | Expected decision |
|---|---|
| Supported communication concern and ordinary playful idea compete for same moment | Assess independently; prioritize proportionate relevant support if authorized and useful. Defer or discard unrelated automatic idea; do not permanently disable creativity. |
| User explicitly requests a game while ordinary guidance is available | Fulfill deliberate request. Ordinary offer can wait or expire. An unrelated risk assessment remains independently eligible; do not gate the game on that assessment. |
| User wants space or conversation naturally ends | Do not push chat continuation; a future eligible commitment may be handled at a suitable later moment, if consistent with that boundary. |
| Two features propose substantially the same premise | Use authorized exposure and pending reservations to choose one appropriate presentation; rejected/unshown alternatives are not exposure. |
| Due commitment and novel activity compete | Check the actual commitment lifecycle and timing. Preserve valid follow-through; don't generate a replacement commitment or pressure participation. |
| Same event viewed by two people | Separate private context and delivery decisions. Shared activities require appropriate shared evidence and acceptance, not merging private guidance. |
| User declines a particular idea | Record the actual decline at the right scope. Do not infer permanent dislike or deliver the same unsolicited idea through another feature. |
| No useful eligible candidate | Quiet; this is a successful decision, not a demand to generate filler. |

Attention arbitration must distinguish explicit UI sessions from unsolicited interruptions. One foreground proactive opportunity at a time per viewer/interaction is the proposed default coordination behavior; explicit concurrent experiences are not globally serialized. Passive availability may coexist with a user-controlled request if it does not interrupt or disclose anything. Exact surface behavior and delivery rules are Phase 7 decisions. Avoid a universal priority number that ranks all relationship needs; priority depends on the task, moment, audience and authorization.

## 6. Cross-feature coordination and reservations

Maintain a logical pending-opportunity registry alongside the authorized exposure ledger. It records idea/semantic premise, scope, audience, decision, reservation validity and lifecycle, with minimal content as needed. It prevents concurrent orb and game generators from presenting duplicates before either exposure has been committed. Use an atomic claim of a presentation slot or equivalent conditional state transition. A reservation is not an exposure and should expire or release after cancellation, invalidation, failed delivery or abandoned generation.

Once an idea actually appears to its authorized audience, record the presentation idempotently; transport acceptance is not necessarily human view. Define surface-specific actual-presentation evidence during Phase 7. Record dispatch separately from display when needed. Acceptance, decline, completion and human feedback are separate events. Avoid penalizing a topic because many unshown candidates were generated. Private exposure and reservations remain private; shared selection may only use authorized shared history or approved privacy-safe signals. Never expose a private suggestion by blocking a shared choice in an identifiable way. If privacy prevents cross-audience comparison, accept some duplication rather than leak. Semantic keys and embeddings are not inherently anonymous.

## 7. Work lifecycle, failure semantics and validation

Preserve the Phase 4 task/result contracts. Add an orchestration envelope with stable job identity, lane, dependencies, attempt, validity conditions, lease/retry eligibility and permission version. Runtime owns all identifiers and authorization. Capability result status is separate from task execution and delivery states.

| Layer | Illustrative states |
|---|---|
| Job execution | queued, running, completed, unavailable, invalid, expired, cancelled, suppressed |
| Assessment/result | candidate, no_candidate, needs_input; for A02 also structured concern/no-concern/indeterminate assessment |
| Decision | selected, combined, deferred, quiet, needs_input, rejected |
| Delivery | reserved, ready, dispatched, presented, failed, withdrawn, expired |
| Human outcome | opened, dismissed, accepted, declined, completed, corrected; as applicable |

State transitions are controlled by application logic. An unavailable or invalid job cannot be recorded as no_candidate. A cancelled draft job cannot cancel an independent committed-message job. A quiet decision has a valid assessed basis; a permission suppression is not quiet. A deferred decision must have a reason and a re-evaluation event or expiry; no indefinite polling or endless proactive attempts.

### 7.1 Validity gates

Before loading context: verify current identity, link/version, scope, permission and source availability. Before inference: minimize payload and distinguish instructions from untrusted chat text, history and generated artifacts. After inference: validate schema, attribution, source references, task boundaries, audience, provenance, action feasibility and required human choices. A valid JSON schema cannot prove model interpretation is correct; uncertain claims need proportional handling. Before delivery or durable mutation: recheck permission, source versions, relevant current state, reservation and expiry. Recheck when a delayed client opens cached assistance or accepts an action. E07/E02 validate knowledge proposals independently of delivery.

Use dependency-specific invalidation rather than reset the entire system on every change. Draft edits invalidate draft-bound work; new relevant conversation can invalidate or refresh an everyday candidate; commitment completion cancels associated reminders, not unrelated games. Revoked consent invalidates all tasks and derived caches dependent on that grant. Account/link transitions invalidate applicable scope. Data retention, legal deletion and in-flight provider handling need Phase 8 design; do not promise removal from a provider without verified capability.

### 7.2 Recovery matrix

| Failure | Expected handling |
|---|---|
| Provider timeout/unavailable | Preserve messaging, record unavailable per capability; bounded retry/fallback if permission, usefulness and deadline remain valid. Explicit request may show a local retry affordance. |
| Malformed or unsupported output | Reject unsafe/unverified output; optional bounded corrective retry; never publish fabricated fallback. |
| Partial combined inference | Keep independently validated results only; failed independent responsibility retains failure state and appropriate recovery eligibility. |
| Duplicate worker/device event | Stable job identity and conditional result/delivery writes; no duplicate notification or learning evidence. |
| Crash after dispatch | Reconcile delivery identity and actual presentation; retry only where delivery idempotency is supported; otherwise favor no duplicate interrupt. |
| Stale context or revoked consent | Discard output and invalidate reservations; re-evaluate only with new authorized context and current need. |
| Queue overload | Coalesce eligible work with coverage, apply backpressure, preserve priority and fair scheduling; mark missed/unassessed work distinctly rather than silently declare success. |
| Offline user | Preserve ordinary messaging behavior; do not promise remote assessment offline. Durable permitted work reconciles when available; obsolete draft results expire. |
| One feature or model path disabled | Other authorized lanes remain functional; shared outage may affect more than one path but each records its own result. |

No unlimited model loops, self-triggering chains of AI suggestions or autonomous agent-to-agent publication. Bound fan-out, retries, task depth and time budget. AI-originated content and internal events cannot become human evidence or create a perpetual proactive loop. A legitimate human response to a suggestion may trigger a new event. For due work, use durable versioned scheduling and recovery rather than endless periodic generation; Phase 6 specifies lifecycle details.

## 8. Learning and feedback

E06 reports actual outcomes; E07 records authorized exposure and behavior, deduplicates evidence and requests A12 only when learning is meaningful and permitted. Separate feedback about a suggestion's relevance from feedback about the topic itself. A dismissal may mean interruption, not dislike. An accepted activity is not a completed one, nor a confirmed preference. A human correction takes precedence over inferred claims within its scope; it invalidates dependent candidates and updates retrieval. No knowledge write from an unshown proposal or from an agent's own confidence.

Future decisions may use authorized evidence of repeated unwanted interruptions to improve timing and variety, not to profile compliance or manipulate engagement. A11 should identify natural invitations for voluntary contribution based on limited visible activity; no inferred care score, obligation or assumption about offline behavior. A person may decline a prompt without penalty. Explicit learning opt-out leaves otherwise authorized experiences useful without hidden profile extraction.

## 9. Integration with the verified repository

| Existing source | Preserve / change direction |
|---|---|
| `src/components/assistance/LivingOrb.jsx`, `ChatAssistance.jsx`, `IdeaPanel.jsx` | Preserve visual surface and explicit interaction. Receive eligible guidance decisions instead of owning global intelligence. |
| `src/hooks/useCommunicationAssistance.js`, `src/lib/assistanceTiming.js` | Preserve UI cancellation, debounce and draft consent; move independent committed-event eligibility outside mounted chat. UI visibility is delivery context, not global processing authority. |
| `functions/assistance/context.mjs`, `contract.mjs`, `pipeline.mjs`, `generate.mjs`, `wording.mjs` | Reuse scoped access, structured evidence checks, guidance and explicit wording capabilities where compatible. A02 requires an independently testable result contract. |
| `src/lib/assistanceHistory.js`, `discovery.js`, `suggestionFilter.js`, `exchangeEngine.js` | Migrate useful history and freshness logic into coordinated exposure/selection; avoid adding blanket topic filters as architectural substitute. |
| `functions/index.js` | Existing callable and Firestore triggers provide candidate integration points; inspect active consumers, authorization, duplicate delivery and deploy configuration before any migration. Existing notification triggers do not prove an independent AI assessment engine. |
| `src/lib/reminders.js` | Preserve useful reminder behavior; existing local unanswered-message reminders are not a durable shared-commitment scheduler. |
| Existing assistance tests and `docs/ContextualAssistance.md` | Retain verified behaviors and extend tests to independent risk coverage, cross-feature arbitration and continuous operation. Repository documents report prior tests; this design phase does not rerun them. |

This mapping is provisional until the migration audit confirms active execution paths, deployed configuration and data migrations. Do not restore the obsolete toolbar or old monolithic analyst merely to recover a missing behavior.

## 10. Acceptance requirements

| ID | Scenario and expected result | Trace |
|---|---|---|
| OR01 | A permitted short directed insult enters A02 without minimum length or reply prerequisite. | AR01, B01 |
| OR02 | Rapid consecutive sends cover all eligible canonical message revisions or explicitly record unassessed events. | AR01, AR03 |
| OR03 | Draft result arriving after send cannot display for new draft or cancel independent sent assessment. | AR03 |
| OR04 | Ordinary opportunity returns no candidate; A02 still has an independent outcome. | C04, B18 |
| OR05 | Ordinary offer cooldown, recent play or partner typing does not suppress risk eligibility; delivery is independently timed. | KM13, AR01 |
| OR06 | Playful profanity, quoted insults and constructive disagreement are assessed contextually; no automatic lexical warning. | AR02 |
| OR07 | User sends during outage; message remains usable, risk state unavailable, not no concern. | AR04, B17 |
| OR08 | Combined inference returns valid guidance and invalid risk result; guidance may remain valid, risk failure is visible to recovery. | OR-I4, AR04 |
| OR09 | Deliberate wording request remains available during ordinary cooldown; generated wording is not sent automatically. | AR07–AR08 |
| OR10 | User asks for a game during unavailable chat assistance; game path is not conditionally gated by chat analysis. | AR19 |
| OR11 | Natural goodbye yields quiet, not forced novel topic; later authorized due work is separately evaluated. | AR20 |
| OR12 | Concurrent features propose same semantic premise to same authorized audience; reserve and present at most one unsolicited duplicate. | KM10, AR09 |
| OR13 | Unshown candidate/reservation expires; no exposure or preference record is created. | KM10, AR17 |
| OR14 | User explicitly requests a shared ritual; exposure penalty does not veto requested continuation. | AR10 |
| OR15 | Same message produces different private assistance; no partner draft, hidden notes or private assessment leaks. | AR16 |
| OR16 | Link revoked or consent changes during inference; output and reservation cannot reach user or knowledge write. | AR18 |
| OR17 | Commitment completion on device B invalidates device A's pending follow-up; no stale reminder after reconciliation. | AR14 |
| OR18 | Repeated event delivery or worker retry does not duplicate knowledge evidence or human-facing presentation. | AR22 |
| OR19 | Late edit/transcript triggers relevant re-evaluation; outdated revision cannot overwrite latest state. | AR03, KM07 |
| OR20 | An ordinary unsolicited opportunity and proportionate risk support compete; choose/defer appropriately without disabling future play. | C04–C05 |
| OR21 | App closed; authorized durable commitment work remains eligible without visible orb; exact notification permissions apply. | AR14, C14 |
| OR22 | Background discovery load cannot starve immediate/explicit work; ongoing chat load cannot indefinitely starve due work or revocation. | OR-I6, B13, B17 |
| OR23 | Model output attempts to send a message or expand permissions; runtime rejects action. | AR21 |
| OR24 | Decline or dismissal updates actual outcome without durable preference inference or alternate-feature nagging. | AR17–AR18 |
| OR25 | No permission for draft access; neither sending nor another capability uploads draft to bypass that restriction. | B15, B20 |
| OR26 | Due work is no longer relevant after long outage; expire or revalidate, never blindly dispatch. | AR14, B17 |
| OR27 | Same authorized task fails twice; bounded retry policy terminates and preserves distinct failure diagnostics. | B17, C18 |
| OR28 | Artificially sparse and rich histories both produce varied opportunities without forcing all agents or sources to run. | AR09, KM01–KM04 |

Phase 9 will define executable fixtures, provider evaluations and acceptance thresholds. Include deterministic routing tests (fake clock, duplicated/out-of-order events, consent updates, races, deadlines), integration tests (Firestore rules, multi-device jobs, delivery reservation and lifecycle), model quality tests (contextual risk, creative diversity and evidence fidelity) and longitudinal human experience scenarios. Track per-capability coverage, routing correctness, false positives/negatives on labeled synthetic cases, stale deliveries, duplicate exposures, privacy violations, latency and resource usage. Do not optimize for raw notification count or time spent chatting.

## 11. Approved decisions (2026-12-27)

- [x] Adopt the event-driven router and five scheduling lanes within the three approved operating paths.
- [x] Preserve independent risk assessment eligibility and committed-event coverage, with bounded coalescing and nonblocking messaging.
- [x] Separate assessment from delivery; use proportionate contextual assistance and keep explicit user requests independent of unrelated automatic work.
- [x] Adopt staged candidate validation, comparative selection and quiet/defer outcomes; coordinate optional attention across features and authorized audiences.
- [x] Introduce a permission-scoped pending-opportunity registry alongside actual exposure history, with atomic/idempotent presentation semantics.
- [x] Maintain separate job, result, decision, delivery and human-outcome lifecycles; revalidate before side effects and handle failures explicitly.
- [x] Preserve useful existing UI and scoped assistance capabilities; route all durable changes and autonomous activity through approved system contracts.

## 12. Deferred decisions

Phase 6: durable initiative, recurring opportunities, due-work lifecycle, reminders, quiet periods and notification eligibility. Phase 7: exact experience surfaces, urgency presentation, controls and presentation evidence. Phase 8: consent defaults, sent-message processing authority, private draft handling, notification disclosure, deletion and retention, provider data boundaries. Phase 9: executable evaluation and quality/coverage targets. Phase 10: actual event transport, worker topology, client/server split, data store transactions, retry limits, scheduling intervals, model/provider choices, numerical weights, latency and cost budgets, migration and rollback. Phase 5 does not select fixed delays, new notification behavior, physical agent count or authorize production modifications. The deployed version remains reported by the owner rather than independently verified.

**End of approved orchestration architecture.**
