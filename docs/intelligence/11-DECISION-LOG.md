# Staie Intelligence Redesign — Decision Log

## ADR-001 — Product Constitution as source of truth

- Status: Approved by product owner, 2026-12-27.
- Decision: Adopt Constitution v1.0, including D01–D07, C01–C18 and representative commitments B01–B20.
- Rationale: Prevent local optimizations from removing core product capabilities. Preserve communication, creative initiative, discovery, experience, growth, continuity and reciprocity.
- Consequence: Subsequent design and behavioral evaluation must reference the constitution. Approval does not select models, agents, schemas or UI changes.

## ADR-002 — Separate logical intelligence responsibilities

- Status: Approved by product owner, 2026-12-27.
- Decision: Seven logical engines for events/state, knowledge/context, opportunity/risk, decisions/orchestration, capabilities, delivery and learning.
- Alternatives: One expanded turn analyst; independently acting agents per feature; shared coordination with specialized responsibilities.
- Rationale: Prevent reply generation or risk detection from dominating unrelated capabilities, coordinate cross-feature exposure, and preserve independent event paths. Logical boundaries need not map one-to-one to services or LLM calls.
- Consequence: Additional contracts and lifecycle management need design. Actual performance and cost must be validated before implementation choices.

## ADR-003 — Updated repository baseline

- Status: Source baseline resolved, 2026-12-27; runtime verification open.
- Evidence: Main advanced from `b88f88e897410b571d1b7541670d96855678eb0` to `5209116ac61d2402294abfe8514cb52d328bea62`. The actual living orb implementation is present. Product owner reports current commits are deployed and clarifies that observed failures concern this version.
- Decision: Use the updated commit as the technical reference. Preserve the orb and its useful authorization and guidance/wording flow; do not restore obsolete toolbar or old analyst pipeline by default. No change to high-level architecture required.
- Remaining verification: Actual deployed build identity, active consumers, production configuration and test execution. No production modification based on assumptions.

## ADR-004 — Separate evidence, claims, context and exposure

- Status: Approved by product owner, 2026-12-27 (Knowledge Model v1.0).
- Decision: Adopt distinct logical knowledge domains, evidence-linked claim lifecycle, task-scoped context, private/shared boundaries, independent inspiration sources and a cross-feature exposure ledger. Treat novelty and familiarity as competing values rather than rigid quotas or topic bans.
- Alternatives: Unstructured memory prompt; independent feature-local deduplication; fixed personalization ratios; permanent preference extraction from behavior.
- Rationale: Prevent cold-start fixation, self-reinforcing AI inference and cross-feature repetition while maintaining creative initiative, privacy and user correction. Explicit boundaries remain authoritative.
- Consequence: Agent contracts must consume scoped context and propose learning rather than write claims directly. Exposure and experience outcomes must be distinct. Physical storage, privacy controls, thresholds, orchestration and tests remain to be designed.

## ADR-005 — Logical capability registry and independent assessment

- Status: Approved by product owner, 2026-12-27 (Agent Registry v1.0).
- Decision: Twelve named logical capabilities organized into five families. The orchestrator controls routing and delivery; capabilities do not autonomously publish or mutate durable knowledge. Independent A02 risk processing remains eligible for authorized short, consecutive and sent messages without dependence on ordinary opportunity or reply generation.
- Alternatives: One expanded analyst, fixed autonomous agents per UI feature, or stable logical contracts with flexible runtime decomposition.
- Rationale: Preserve the full product scope, the current orb's useful flow, independent communication assessment, creative discovery, durable continuity, voluntary reciprocity and evidence-linked learning.
- Consequence: The next phase must define event-to-task routing, timing, arbitration, validity, privacy and failure handling. No physical agent count, model selection, call count, thresholds or production modification is approved by this registry.

## ADR-006 — Event-driven orchestration and independent work lanes

- Status: Approved by product owner, 2026-12-27 (Orchestration v1.0).
- Decision: Adopt an event-driven router and five scheduling lanes within the three approved operating paths. Separate risk assessment eligibility from attention/delivery decisions, keep explicit requests independent, coordinate pending proposals and actual exposure, and use distinct job, assessment, decision, delivery and outcome lifecycles.
- Alternatives: Continue UI-mounted automatic assistance as the global scheduler; run all capabilities on every event; restore synchronous pre-send blocking; use independent event-driven responsibilities with coordinated delivery.
- Rationale: Preserve messaging and creative experience while correcting the current committed-message coverage gap, avoiding stale/duplicate outputs, respecting authorization and making failures observable.
- Consequence: Phase 6 must specify durable work and initiative; Phase 7 must specify presentation and controls; Phase 8 must finalize processing and disclosure authority. Numerical timing, infrastructure, retry budgets and models remain undecided. No repository changes authorized.

## ADR-007 — Durable continuity and permission-scoped creative initiative

- Status: Approved by product owner, 2026-12-28 (Proactive Intelligence v1.0).
- Decision: Distinguish human-grounded commitments and discretionary opportunity windows; track participant assent, durable due-work lifecycle and authorized delivery separately. Use existing A06–A12 capabilities for creative initiative, discovery, continuity and reciprocal participation. Coordinate attention, timing, exposure and correction across devices and features.
- Alternatives: Local reminder timers alone; constant AI polling of conversations; fixed-frequency prompts; or event-driven durable work and contextual optional opportunity selection.
- Rationale: Reduce unequal mental load while preserving agency, relationship differences, creative diversity and privacy. Avoid both forgetting plans and creating pressure to interact.
- Consequence: Phase 7 defines experience surfaces and human actions; Phase 8 finalizes permissions and privacy; Phase 9 evaluates longitudinal behavior; Phase 10 selects infrastructure, numerical budgets and migration. No notification cadence or production modification authorized.


## ADR-008 — Unified experience delivery, feature preservation and voluntary participation

- Status: Approved by product owner, 2026-12-28 (Experience Architecture v1.0).
- Decision: Preserve ordinary messaging, living orb, Home gestures and existing games; use shared E06 delivery with a distinct private immediate-assistance mode, broaden Exchange to voluntary experiences and invitations, refocus Perspective on private evidence-aware help, and provide continuity access through suitable existing surfaces. Separate actual presentation, participation, learning and human authorship.
- Alternatives: Expand the orb into a universal AI interface; create separate agent dashboards; restore the obsolete shared analyst; coordinate existing features through unified intelligence and extensible human experience contracts.
- Rationale: Keep Staie centered on human interaction, prevent the new architecture from crowding or replacing the UI, restore creative scope beyond questions and ensure independent risk delivery and shared initiative without coercion.
- Consequence: Phase 8 defines permission and disclosure policy; Phase 9 specifies behavioral, integration and usability tests; Phase 10 audits active routes and the existing reward economy, decides migration adapters and verifies feature preservation. Exact visual treatment, placement, notification policy, economy and other navigation changes remain unapproved; see ADR-009 for Perspective. No production modification authorized.


## ADR-009 — Dedicated Perspective experience

- Status: Approved direction supplied by product owner, 2026-12-28.
- Decision: A new dedicated Perspective screen accessible from Chat and Home, with an animated element related to the orb, contextual guidance and private conversation with the user's agent.
- Rationale: Deeper understanding and exploration need a deliberate space beyond live orb assistance, while preserving the orb as a small in-chat feature.
- Consequence: Use authorized, selected relationship context and existing capabilities; do not introduce a covert mediator or share private conversations. Exact UI and persistence/learning controls remain separately governed. EX35 records the experience requirement.

## ADR-010 — Purpose-specific consent and data boundaries

- Status: Approved by product owner, 2026-12-28 (Privacy and Boundaries v1.0).
- Decision: Separate private and shared audiences, require mutual shared-evidence processing authorization, independent opt-ins for drafts, learning, continuity, notifications and Perspective history, and permit explicit owner-only input assistance without ambient retrieval. Use per-link grants, no cross-contact pooling, revocation-aware execution and minimal scoped retention. Support adult communication without inferring consent or promising unrestricted provider generation.
- Alternatives: Blanket AI consent; room-wide shared memory; separate user permissions and mutual authorization for shared processing with a common policy boundary.
- Rationale: Preserve agency, protect private exploration and avoid silent data leakage while allowing independently functioning human interactions and authorized intelligence.
- Consequence: Phase 9 tests access, disclosure, revocation races and adult-context behavior. Phase 10 verifies provider capabilities, legal/security requirements, retention limits, all endpoints and migration compatibility. No repository changes authorized.


## ADR-011 — Behavioral evaluation and regression contract

- Status: Approved by product owner, 2026-12-28 (Behavioral Tests v1.0).
- Decision: Adopt six evaluation responsibilities implemented through five test layers (privacy/resilience cross-cutting), 36 scenario families, traceability to all upstream numbered acceptance requirements, longitudinal simulations, quality rubric and hard release invariants. Separate deterministic authorization from stochastic output quality; distinguish route coverage, assessed outcome and actual delivery.
- Alternatives: Isolated prompt examples, aggregate satisfaction score, only unit tests, or cross-layer scenario and requirement-level evaluation.
- Rationale: Prevent feature-local improvements from destroying system responsibilities; detect rapid-send gaps, repetition, ungrounded learning, privacy leakage, forgotten plans and unnecessary intervention.
- Consequence: Phase 10 establishes actual runners, release thresholds, infrastructure, migration sequencing, provider and deployment verification. No tests have been executed in this phase; no repository changes authorized.

## ADR-012 — Incremental technical migration and bounded Codex handoff

- Status: Approved by product owner, 2026-12-28 (Migration Roadmap v1.0).
- Decision: Retain the existing app stack; introduce a modular Firebase backend with trusted canonical events, isolated server-owned grants/state, separate work lanes, task queues and durable reconciliation. Use additive versioned migration, feature flags, provider qualification, independent risk vertical slice, shared knowledge, everyday/experience integration, continuity and dedicated Perspective. Require M0 source audit before any code, review each milestone and separate production authorization. The owner additionally authorized Codex to publish the architecture documentation and persistent implementation checklist on GitHub; audit documentation may be committed, but application code stays read-only.
- Alternatives: Full rewrite; one broad Codex implementation prompt; prompt patches on the orb; uncoordinated feature-specific services; or staged integration with traceable release gates.
- Rationale: Preserve existing working experiences while resolving latest-build failures, privacy gaps, legacy bypasses and fragmentation. Separate design approval from implementation and production authorization.
- Consequence: The roadmap sets proposed initial engineering targets, retention and rollback procedures. Actual provider/billing/terms, schema, latency and budget measurements, legal review, age assurance, platform tests, UI choices and deployed identity remain open. No repository changes or production access. First Codex task is source audit, not implementation.

## ADR-013 — M0 accepted and M1 authorized

The owner approved the technical audit and foundational implementation decisions on 2026-12-28. The [M0 proposals](M0-DECISIONS.md) now guide M1 within the defined scope. Ordinary engineering details are delegated. Existing historical approval limits describe their original handoffs. The new authorization covers branch implementation, isolated synthetic verification and GitHub publication through M1 only. Outstanding deployment, provider, legal, pricing, experience and release decisions remain open.

## ADR-014 — Runtime instructions and product outcomes

The owner's 2026-12-28 instruction to integrate and implement [12 v1.1](12-RUNTIME-INSTRUCTIONS.md) including §8 accepts that addendum and its [supplied baseline](../../functions/intelligence/instructions/manifest.json). Preserve the source version string `1.0-proposed` and digests for reproducibility. This decision records acceptance independently of asset labels. Server-owned task contracts resolve complete trusted instruction text and separate authorized data. Missing mappings and unqualified providers fail closed. M1 adds RI01–RI04 synthetic integration. RI05–RI10 remain tied to the applicable milestones. Confirm D01–D07 independently through actual outcomes, including ordinary joy and quiet. [The existing tracker](IMPLEMENTATION-CHECKLIST.md) governs progress. No parallel product plan, new agent or release permission.

## ADR-015 — M1 physical bindings under ADR-013 and ADR-014

2026-12-28 · Engineering record for the authorized synthetic slice. These bindings implement M0-A through M0-F in the existing Functions application. They grant no production access. The [checklist](IMPLEMENTATION-CHECKLIST.md) records verification and unresolved rollout gates.

| Version 1 record | Authority and contents | Access and invalidation |
|---|---|---|
| `aiLinks/{pair}`, `aiGrants/{pairOwner}` | Server only. Deterministic scoped keys, random link generation, authenticated members, current link markers and a monotone sequence. Each owner controls only their purpose flags, revisions, change times, activation watermarks and explicit export digest. | Read exact keys in a transaction. The profiles and room can deny eligibility. They never grant it. Default false, compare and set, recheck both parties. Revoke stale work by generation or revision. |
| `aiViews/{uid}/{links,preferences,exports}/{contact}` | Server writes the owner's choices and effective scope, private settings and deliberate export separately. No legacy setting is promoted. The callable requires a matching scope revision. | Only that owner can get an individual view. No lists or client writes. Current generation and export digest required for partner access through a scoped task. Drop stale projections on invalidation and generation change. Existing ordinary user documents remain intact. |
| `rooms/{pair}/turns/{id}`, `sourceOperations`, `sourceRevisions` | Synthetic trusted writer assigns authenticated actor, time, operation receipt and minimal versioned source metadata atomically. Legacy ordinary turns stay in place without AI eligibility. Protected edits require prior revision and author. Same rule for service-completed voice transcripts with separate authority. | Current generation, content revision and operation identity. Exact lookup or generation and sequence. Current turns use generation, kind and descending creation time. No raw content on the queue. A legacy write cannot forge authority. |
| `aiEvents/{event}`, `aiWork/{event}` | One receipt and work item per eligible revision. The immediate contract uses a 30 s freshness bound, 6 s lease, at most three claims and bounded reconciliation of 50 due references. | Exact IDs and lane, status, next eligible time. Revalidate at dispatch, claim and completion. Logical validity precedes later physical cleanup. Invalid, stale, expired and unavailable remain distinct from a negative assessment. |
| `aiDeliveries`, `aiCommitments` | Read-only synthetic references for testing recipient, device, grants, expiry, assent and cancellation. | No deployed AI notification sender, commitment planner or learning writer. Tests seed only fictional records. |

The default policy has no enabled transport. A separately switched canonical adapter exercises the writer protocol without converting ordinary Sync clients. Only isolated fixtures replace the policy in memory. Transcription has its own approved-processor contract restricted to a file in the uploader's media tree. Interaction tasks use bounded typed proposals. The legacy generic agent payload, undeclared roles and unversioned inference fail closed. Runtime diagnostics carry allowlisted codes, task, contract, version, byte counts and elapsed time. The captured synthetic requests are inspected in process. There is no production trace store.

Rollback disables optional processing and leaves ordinary records, invitations, user content and account balances in place. Keep authority rules during rollback. Never restore the generic inference route or infer consent from a restored client snapshot. Physical backup recovery, retention jobs, service identities, automatic production ingestion and future provider qualification require their own gates under the roadmap.

## ADR-016 — M1 accepted and M2 authorized

2026-12-28 · The owner accepted M1 within its foundation and synthetic verification scope and authorized the complete A02 implementation on the existing development branch. Preserve independent ordinary messaging and all other capability paths. Verify with synthetic data only. Real provider behavior, paid inference, production access, deployment and M3 remain outside this authorization. The owner explicitly requires the full registry role beyond the preliminary classifier. The approved [A02 contract](04-AGENT-REGISTRY.md#a02--communication-risk-assessor), [runtime instructions](12-RUNTIME-INSTRUCTIONS.md) and [T01–T05, T09, T24–T26, T28–T29, T33 and T36](09-BEHAVIORAL-TESTS.md) govern the existing [M2 checklist](IMPLEMENTATION-CHECKLIST.md#m2--independent-risk-vertical-slice).

### M2 implementation under ADR-016

[Implementation evidence and open gates](IMPLEMENTATION-CHECKLIST.md#m2-verification-record) · Synthetic scope only. The existing writer, purpose grants, provider adapter, instruction pack and Firestore outbox remain authoritative. The following bindings describe the implementation under the approved architecture. They grant no additional access.

- A separate writer switch selects compatible Sync clients. Only submitted ordinary changes enter the IndexedDB journal, scoped by actor, contact and generation. Acknowledgement clears the operation. Replay requires the same authenticated scope and operation ID, with a 24-hour retry bound. Stale rows are discarded during recovery. Draft text never enters this journal. Legacy unsigned history stays ordinary.
- Shared sent checks require mutual `risk`. Optional `draftRisk` requires the owner's draft permission and only adds shared context with mutual permission. `riskBoundary` is a voluntary purpose-specific input. Voice processing requires the uploader's grant and an approved processor, with separate mutual transcript use. All are off by default.
- Source commit, including authorized quick replies and transcript completion, never waits for inference or enqueue. A creation trigger and bounded reconciliation feed the immediate queue. Each lease permits one qualified attempt, three total within the 30-second freshness window. The separate everyday and specialized paths retain their existing contracts.
- Private candidates live in server-only `aiSupport`. The client can read only its opaque `riskSignals` pointer and must obtain a fresh scoped claim. A four-second presentation claim, 15-second interruption grouping with urgent escalation and 30-second expiry are provisional implementation timings. Presentation, opening and dismissal are separate. Server-side validity checks apply even before TTL deletion. Minimal decisions and outcomes expire after one day, event and work records after 30 days. No raw assessment history is retained.
- For rollback, disable immediate processing while keeping the ordinary protected writer and rules available. Pending work must be reconciled before retiring any adapter. Actual staged cutover, mixed-client validation, provider review and deployment remain separate gates.

## ADR-017 — M2 synthetic acceptance with arbitration correction and M3 authorization

2026-12-29 · The owner accepted the M2 synthetic results subject to correcting automatic supersession on a new message. The [arbitration follow-up](IMPLEMENTATION-CHECKLIST.md#m2-arbitration-follow-up) implements contextual revalidation within the original freshness and authorization bounds. The owner authorized M3 following that correction on the same development branch. Existing architecture, product outcomes, instructions and checklist remain binding. No production access, deployment or paid inference. Model-dependent evaluations and M4 require separate review.

### M3 implementation bindings within the approved storage groups

2026-12-29 · Development and synthetic scope only. No production rules migration. Existing default-deny rules keep the following service-owned records outside ordinary users and rooms.

- Partition `aiKnowledge/{key}` by server relationship generation and relevant grant revision. Shared partitions require both shared learning grants. Owner partitions add the authenticated owner and that owner's learning revision. Never query a private partition for a shared task. Revocation retires the partition with `aiInvalidations` for cleanup. Relationship and source checks apply before use even while cleanup is outstanding.
- Scoped `aiSharedEvidence` and `aiPrivateEvidence` store references and provenance. `aiClaims` store bounded attributed values, authority, uncertainty, time, revision and status. Index by scoped recency and source dependency. Source edits, correction and removal fence derived use. Unverified legacy records stay excluded. No import or backfill. Authenticated controls allow review, contest, correction, withdrawal and deletion.
- The existing `aiWork` outbox gains an independent learning lane. Jobs reference canonical revisions only. A12 submits structured proposals through the common runtime. E07 validates authority, revision and evidence before a transactional update. Suggested wording and generated prompts cannot independently establish interests. No draft or private session extraction.
- Scoped `aiReservations`, `aiSlots`, `aiPauses`, `aiExposures` and `aiOutcomes` separate unseen preparation, presentation and response with bounded expiry and idempotent identity. Only minimal semantic descriptors are retained. The audience and current authorization govern both deduplication and selection. Existing user-facing generators retain their own delivery paths until M4–M6.

## ADR-018 — M2 correction and M3 accepted for synthetic scope, M4 authorized

2026-12-29 · Owner accepted the M2 correction and M3 within their synthetic scope on `dev/intelligence-redesign`. M4 may integrate everyday assistance with the existing orb. Relevance, timing and human benefit must inform selection alongside variety. Learning is optional and never grants another purpose. Model-dependent and performance gates remain open. No live data, paid inference, production access, deployment or authorization for M5.

### M4 implementation bindings

- Compose A01 observation with independent A03, A05 and A06 proposals for eligible guidance. A04 serves explicit expression. Preserve the approved instruction pack unchanged and isolate the older prompt generator from active inference. Keep A02 independent.
- E04 selects at the server. E06 distinguishes a visible cue from actual premise display and explicit opening. Scope foreground coordination by audience and generation. Use the existing reservation lifecycle with server-only short-lived `aiForeground` and `aiTransient` references when needed. Temporary coordination retains no raw drafts, generated text or personal claims. No long-term exposure without the relevant learning grant. No data migration.
- Keep visibility, typing and draft debounce on device. Coalesce ordinary activity, never gate a send, a deliberate request, a separately authorized game or A02 assessment on ordinary pacing. Do not start closed-app initiative, games migration or Perspective early.

2026-12-29 · [M4 implementation and synthetic verification](IMPLEMENTATION-CHECKLIST.md#m4-verification-record) submitted for review. Automatic evaluation uses a short lease in the viewer’s foreground record. Explicit requests bypass ordinary pacing. Private selection can consider authorized shared experience. Shared selection never consumes private exposure. Existing orb rendering, human sending and account balances remain unchanged. Live quality, performance and release decisions remain open. No M5 approval recorded.

## ADR-019 — M4 accepted and M5 authorized with Exchange clarification

2026-12-29 · Owner accepted M4 within synthetic scope on `dev/intelligence-redesign`. M5 covers A07–A09, discovery, games, quests and Exchange. No permission for live data, paid inference, release or M6.

- EX17 and T15 distinguish an ordinary Exchange decline from free negotiation. The first ordinary decline each week per recipient remains free. Later ordinary declines retain their one-diamond cost. No other penalties or inferred preferences. Anyone can leave an invitation unanswered or use the same free response field to refuse, change terms, suggest something unrelated or acknowledge the invitation. No matching effort, substitute, disclosure, purchase or agreement is required.
- EX18 preserves balances, weekly top-up to three, the flat one-diamond invitation, recipient completion rewards of one, two or three by tier, original refunds and legacy settlements. Expanded formats use these same tiers. Effort can reflect participation and complexity without increasing intimacy. Preserve existing quest payouts and capsule conditions. No new prices or incentives.
- A negotiation message alone cannot establish consent. New terms require fresh human assent. Optional private AI help inside the field may explore intent or offer editable wording. No automatic publication or classification of a person's reply as acceptance. Keep private assistance and unrevealed answers out of shared inference.
- These decisions supersede only the unqualified penalty-free wording for ordinary Exchange declines. All other participation, privacy and voluntary exit obligations continue. [M5 tracker](IMPLEMENTATION-CHECKLIST.md#m5--discovery-and-experiences).

### M5 implementation bindings

2026-12-29 · Development and synthetic verification only. The existing pinned instructions compose A07, A08 and A09 for `experience.v2`. One generation can produce distinct discovery, participation and constructive challenge fields. E04 applies authority, feasibility and shared semantic selection across a whole set of choices before E06 presents them. For the private `negotiation.v1` request, A03/A05/A04 see the current invitation revision, the author’s deliberately submitted instruction and permitted knowledge. The server cannot send a reply on this route. The existing user-controlled assistance and activity settings remain separate from durable learning.

- The server's `experiences` switch and link projection select the human transaction path. Model routes also require enabled, qualified inference and mutual activity authorization. The shipped policy remains off. Test accounts set switches in-process. The first authenticated sync upgrades only that room. The existing `rooms/{room}/meta/{exchange,quests,play,capsules}` documents retain the human record. Protocol 1 moves those writes into a membership- and generation-checked transaction. The existing gesture update remains independent. Older clients cannot overwrite an adopted account. Plan mixed-version rollout and rollback before any pilot.
- `experienceEffects` stores a scoped operation digest, action, clock and 30-day purge time. `experienceSecrets` holds sealed Duo responses, the hidden Two Truths index and unopened capsule text outside client-readable paths. Authorized reveal copies content into the human record and removes its secret. `experienceActive` is a link-generation projection of active game names and invitation status and effort. `experienceInvitations` projects a single addressed invitation and up to eight shared discussion entries for deliberate help. Terminal changes remove the projection. These server-only records cannot be queried by clients. Physical cleanup, including interrupted migrations, abandoned secrets and old link generations, remains a release check.
- `aiReservations`, `aiSlots`, `aiPauses`, `aiExposures` and `aiOutcomes` retain the approved M3 scope separation. A shared generated round must match the selected content, actor, permission epoch and conversation sequence on publication. Only actual visibility counts as exposure. A shared round has a one-day operational receipt, a private preview three minutes. The shared knowledge partition can record the last 12 activity outcomes for up to 30 days under the applicable grants. The summary contains action state, role, time and effort where applicable. It contains no answer text, private reasons, scores or new claims. Without learning authorization, ordinary game state and the transient coordination needed to play remain available.
- Invitation expiry is optional and human-selected. Refresh or the next successful room transaction reconciles expiry and refunds. The existing week-key formula now uses the server clock in managed rooms. Client-local calendar boundaries, native delivery and changes around midnight require separate release checks. No autonomous scheduling, new price, paid calls or production migration.

## ADR-020 — M5 integration corrections and M6 authorization

2026-12-29 · Owner accepted M5 in synthetic scope subject to verification of two corrections. Connect revealed human contributions to A12 and make private Exchange assistance conversational. After both checks, implement M6 on the development branch. Preserve permission defaults, invitation economics and human authorship. No production, deployment, paid inference or M7 authorization.

**Original onboarding question, resolved for product design by [ADR-029](#adr-029--one-card-for-the-full-experience).** The intended core intelligence and learning experience should activate following clear, informed acceptance without requiring manual assembly. Review the disclosure, purpose boundaries, individual and mutual choices, revocation and onboarding path with the owner before changing any defaults. This is a future decision, with no change to current consent.

**Correction bindings.** Stage a newly disclosed contribution under its shared learning partition in server-only `aiContributions` for one learning attempt cycle (one-day expiry). The existing learning queue carries a reference, actor and source metadata. Remove the excerpt on terminal processing. Bind sealed contributions to both grants at authorship and disclosure. No import of legacy secrets, guessed answers, lies, negotiation help, generated prompts as evidence or participation-derived preferences. Activity hypotheses require human confirmation to enter normal context. The existing controls retain attribution, correction and removal. The invitation field holds up to six turns of private help locally, scoped to the viewer, contact, invitation revision and current authorization. A follow-up explicitly submits those turns as untrusted context. No assistance transcript enters the shared invitation or learning path.

### M6 implementation bindings

2026-12-29 · [M5 corrections](https://github.com/KatKlg/staie/commit/7332792) passed the scoped checks in the [tracker](IMPLEMENTATION-CHECKLIST.md#m5-integration-follow-up). These bindings describe development code and synthetic settings. No production migration or deployment.

- The existing server policy and link projection gate M6 with `initiative`. The shipped policy remains off. Human plans and private reminders do not require model access or durable learning. Optional preparation needs both initiative grants and an eligible recipient. Automatic chat evidence also needs both automatic grants. Voice needs additional transcript grants. Activity evidence needs both activity grants. Shared learning and personal learning remain distinct. Notification opt-in is separate and device-specific.
- `aiCommitments` stores a stable identity, audience key, current terms and revision, per-person human assent, optional volunteer, time expression and optional confirmed window. Material changes renew assent. Private reminders may depend on a specific accepted revision. Terminal actions close work and remove active terms. The original conversation, historical activities, invitations and balances remain in their existing systems. An Exchange projection carries only lifecycle metadata and references its canonical invitation. A model can propose a possible plan or suppress obsolete follow-up. It cannot change human agreement.
- `aiSchedule` scopes message evidence pointers, limited timing information and distance signals to an authorized generation. `aiWindows` coordinates eligible Home visits. The existing `aiWork` index serves personal and human follow-up, significance and discretionary lanes. Use distinct rate-limited task handlers behind the existing periodic recovery hook. Only opaque IDs enter the queue. Version, source and role checks fence late results. The integrated path uses the pinned proactive instructions and common inference, knowledge and exposure infrastructure. No additional inference service or local alarm is authoritative.
- `aiInbox` holds one temporary private candidate or reminder reference. `aiForeground` coordinates optional surfaces. `aiAttention` contains viewer-level pacing time only. `aiPlanEffects` stores scoped request digests and receipts. `aiDeliveries` binds a generic notification reference to an authenticated owner, current device and valid work. Opt-in uses an existing OS-authorized push registration. External send starts in an ambiguous state to prevent blind replay. A transport receipt is distinct from visible exposure. Home access and taps recheck the underlying authority. Managed links retire local unanswered-message alerts. Ordinary messages, calls, gestures and human activity notifications continue independently.
- Synthetic tuning values are provisional. A visit can open one opportunity window per link per day. Activity completion can open another. These events allow consideration only. Compare shared premises and private exposures, suppress recent conflicts, respect quiet hours, roles and space, and leave silent moments alone. There is no automatic repeating conversation scan. A confirmed calendar window controls scheduling. For selected unambiguous date expressions, use the authored local calendar day for a later conditional check. Other uncertain expressions stay available for human clarification. No inferred precise alarm or outcome.
- The development schema bounds active plans per audience, recent chat evidence and pending points. Job retries, device registration age, deferrals and retention are test parameters. Validate these, TTL enforcement, authorization cleanup, migration, mixed clients, native OS behavior, regional scheduler configuration, cost and timing before any activation. No M7 authorization.

2026-12-30 · [M6 verification record](IMPLEMENTATION-CHECKLIST.md#m6-verification-record) submitted for owner review after isolated synthetic tests. Model quality, performance and release decisions remain open. No change to onboarding defaults or authorization for M7.

## ADR-021 — Evidence, opportunity eligibility and existing games

2026-12-30 · Owner accepts the M5 integration corrections and M6 within synthetic scope, with the following refinements. Record new checks in the [same checklist](IMPLEMENTATION-CHECKLIST.md#m6-refinements). M7.1 follows verification. No approval to ship, use real participant data or run paid inference.

- Clarify ADR-020. The requirement for confirmation applies to inferred preferences. Attributed, literal self-reports can personalize under current grants without a confirmation step. Keep observed events contextual and temporary conditions time-bound. Retain the source, uncertainty and separate confirmation status. Exclude fiction, guesses, the actual lie, mere participation and unrevealed answers. Preserve correction, deletion and revocation.
- Create one shared round order at creation and remap the concealed slot by position. Keep older rounds in their saved order. Questions accepts multiline answers and keeps wrapping through reveal.
- Supersede the one-day Home throttle. A relevant discovery, changed circumstance, upcoming occasion or explicit openness can independently make an evaluation eligible. The development binding coalesces repeated Home visits with unchanged conversation for 30 minutes. A new qualifying grant or openness choice can schedule one future evaluation after six hours, valid for up to a day. These are provisional scheduling parameters. A source may expire sooner. No repeating scan of conversations, fixed suggestion count or implied permission to notify.
- Use the existing due queue and scoped pointers. Recheck the cited message or current shared claim before inference, delivery and display. An optional opening must never displace a request for space or a commitment update. With learning disabled, other authorized routes still operate. Conversely, authorizing learning alone cannot open a chat-based opportunity when automatic assessment is off.
- The ADR-020 onboarding and release decision remains open. Review informed activation of core intelligence and learning without requiring manual assembly. Preserve all permission defaults.

## ADR-022 — Perspective review and motion

2026-12-30 · Owner authorizes M7.1 design and preservation review only. Retain ADR-009 and the intelligence and privacy boundaries of 07 §7, 08 §4 and 12. Reuse Staie’s screens, components, typography, palettes, glass and gradients. The exact visual proposal and preservation plan require owner approval before M7.2.

The approved Astral Nebula animation and smooth transitions stay intact across host settings. No separate reduced-motion mode or disabling logic. This supersedes earlier motion guidance in 07 §10 and 10 §6 and resolves the historical M0 design question. T35 checks full motion and equivalent understanding via labels, focus, keyboard and assistive technology. Physical-device and accessibility qualification remain open.

## ADR-023 — Reusable experiences and Constellation

2026-12-30 · Product scope approved. Schedule design and implementation **after M7 and before M8** in the [master checklist](IMPLEMENTATION-CHECKLIST.md#after-m7--reusable-experiences). Implementation is not authorized now.

**Mandatory checkpoint.** Present the reusable specification, branded component capabilities, execution model and integration contracts for dedicated owner design approval before implementation. Cover safety, authority, data preservation, validation, version compatibility and failure cases. [07 §§6.1–6.3](07-EXPERIENCE-ARCHITECTURE.md#61-reusable-interactive-experiences) and EX36–EX41 define the outcomes.

- Invent and replay new mechanics with fresh content through a validated, composable specification. Use Staie components only. No generated executable code. Include interactive and illustrative play, text, choices, private submissions, reveals, rounds, branching, counters, collaboration, contextual assistance and media including multiple photos and audio/song. Match controls, counts and completion to each experience.
- Allow authorized shared Home offers and relevant notification destinations while preserving private initiative. Keep generated experiences available in a simple collection without dashboards or extra lifecycle sections. Merge Playful/Silly Deck content into Prompts and place Experiences in its wheel slot. Give every game its own interactive play and results surface.
- Link any appropriate Exchange tier to the same playable experience with its full controls. Preserve voluntary participation and the approved economy. Direct play remains independent of diamonds.
- Replace Answers with Constellation for all completed shared games and experiences. Use day horizontally, time vertically, glowing icon bubbles, delicate chronological lines, complete authorized records and previous months. On opening, dust-inspired bubbles fall into place, lines trace and the whole glows briefly before settling. Preserve shared memories without scoring or engagement targets.

## ADR-024 — Perspective implementation

2026-12-30 · The owner accepted the M6 refinements within synthetic scope and approved the [M7.1 design and preservation plan](M7-PERSPECTIVE-REVIEW.md). Use a much larger starting orb, transition smoothly into its compact conversational size and keep the existing Astral Nebula motion. Leave the main surface open to the branded background. Keep individual messages, controls, typography and palette. Further visual tuning remains possible.

M7.2 and M7.3 are authorized on the development branch for synthetic verification. Preserve ordinary messaging, historical records, shared notes, existing permission defaults and the outstanding informed onboarding decision. Stop for review before M7X.1. No experience-engine implementation, production access, deployment or paid inference. Model-dependent, performance, native and release gates stay open.

### M7.2–M7.3 implementation details

- Home and Chat open the same per-contact screen. The existing LivingOrb starts at 3.5 times its compact scale (2.5 on short screens) and moves into place over 760 ms. The background stays visible through the conversation. Back ends the working session and restores the original surface. A separate editable preview adds only approved wording to a chosen draft. Sending always requires a human action in Chat.
- The server gates `privatePerspective` on both intelligence and Perspective policy. Private questions require the current relationship and the owner’s `own` permission. A selected message additionally needs mutual `conversation` permission, a current canonical revision and, for voice, transcript access. Include at most eight turns through the selection, four later turns and a referenced reply target from that thread. The server resolves the words. An ordinary draft, old analysis, hidden answer or partner-private record never serves as a source.
- The existing runtime’s `dialogue.v1` replaces the preliminary internal reflection route. A03/A05/A09 handle private discussion with the first goal and up to five recent exchanges. A request can route once to A06/A07/A08/A09 for exploration or to A04 for optional wording. Require evidence in the latest request for a model-selected handoff. Preserve explicit wording requests, corrections and the choice to stop. Client dialogue confers no permissions. Recheck scope, evidence and source changes through generation and transfer.
- History and learning remain independent and off by default. Opted-in history records only each new completed question and answer with an opaque session reference. Turning history off stops new saves. Deliberately saved private notes and retained exchanges are reviewable and individually deletable. Their service-only location is `aiKnowledge/{fingerprint(['perspective',generation,uid])}/perspectiveEntries/{id}`. Existing link retirement retires both owners’ separate archives. Neither archive supplies inference or automatic learning. Deliberate private preferences use the existing knowledge controls for review, correction and removal.
- Roll back by disabling Perspective policy. No legacy record or Chat schema conversion is required. Retain the original notes and archives in place. The [verification record](IMPLEMENTATION-CHECKLIST.md#m7-verification-record) tracks outstanding release checks. ADR-020 informed activation and the separate ADR-023 design checkpoint remain open.

## ADR-025 — M7 synthetic acceptance and resilient retries

2026-12-30 · The owner accepted M7.2 and M7.3 in synthetic scope subject to retry and cancellation checks. An unchanged retry within the same private session keeps its logical turn ID. For opted-in history, an owner-scoped transaction leases the turn and commits the single exchange and receipt atomically. A matching retry can recover the authorized archived answer. A changed request cannot reuse it. Deletion replaces the receipt with an opaque marker so retries cannot recreate the exchange. Transient wording remains outside the archive.

Leaving discards pending UI work. An acknowledged cancellation before commit prevents a late archive write. A completed authorized turn remains deletable. A network failure can prevent cancellation reaching the server. With history off, no dialogue or retry receipt is persisted. Repeating a failed request in this mode may invoke inference again and cannot append history. Learning remains independent.

## ADR-026 — Experience engine and delivery

2026-12-30 · The owner supplied and authorized [X01–X10](13-REUSABLE-EXPERIENCES.md) on dev/intelligence-redesign. The source reconciliation in document 13 satisfies the ADR-023 design checkpoint. M7X.1 is approved. M7X.2–M7X.6 are internal checkpoints under one implementation authorization. Preserve all prior constraints on voluntary participation, scoped learning and Exchange. Record evidence at each increment. Stop for owner review at M7X.6. Maintain ADR-020 for M8. Phase 2, the developer workshop, changes to asset-library, real provider calls, production access, spending and deployment are outside scope.

**M7X.6 implementation record** · 2026-12-31 · [Evidence and limits](IMPLEMENTATION-CHECKLIST.md#m7x6-owner-review) were submitted for review. See ADR-027 for the outcome. The development implementation pins immutable versions and uses server transactions and viewer-specific projections. Required media gates play. Both direct play and Exchange open the same player, with settlement kept in the existing Exchange ledger. The host sees the meaning of revealed choices. Replay carries prior prompts only from resolved rounds. Global composition is isolated from relationship data. Constellation uses canonical instants and viewer-local month boundaries. The synthetic review leaves RI05–RI10, device behavior, release qualification, ADR-020 and M8 open.

## ADR-027 — Conditional M7X review

2026-12-31 · The owner accepted the foundation and synthetic evidence at [64802a5](https://github.com/KatKlg/staie/tree/64802a545e6e495aa2a280f721f5c407ff25d3e8) conditionally. Continue M7X on the same development branch. [Document 13](13-REUSABLE-EXPERIENCES.md#m7x-correction-contract) binds the corrections to the existing engine and runtime. Revisit [the evidence](IMPLEMENTATION-CHECKLIST.md#m7x-correction-review) with the owner before M8.

Keep accepted mechanics authoritative. Allow event-triggered creative challenges within the declared opportunity and editable structured contributions with attribution. Isolate inventory generation and review from all personal sources. Use trusted lazy 3D geometry with the existing Canvas fallback. Expand shared eligibility through the existing initiative gates. Keep media production disabled and separate synthetic transport and package checks from live qualification. Investigate concurrent reminder admission with the original workload intact.

Owner review remains open. Preserve ADR-020 for the informed activation decision. No changes to permission defaults, production, deployment, live inference, spending, the external asset library or the Phase 2 workshop.

## ADR-028 — M7X accepted and offline M8 authorized

2026-12-31 · The owner accepted [7b0f1bf](https://github.com/KatKlg/staie/commit/7b0f1bf20a007a047e389ba54828fc33d764263b) within synthetic scope. Proceed through M8.1–4 on the development branch. Preserve all external qualifications. Under ADR-020 propose one informed core acceptance with individual choices and distinct mutual, personal and sensitive processing. Present actual screens before any default change. [Q1](M8-QUALIFICATION.md) freezes proposed evaluation criteria for owner review. No live inference, charges, production, deployment, separate library modification or M9.

## ADR-029 — One card for the full experience

**Requested and approved by the product owner on 2026-12-31.** The owner explicitly requested this change and asked for the approval to be recorded. This resolves the ADR-020 onboarding direction and revises ADR-010 only where it required separate first-use actions. It supersedes the nine-on, six-off proposal in 7b52b13.

Show [one branded benefits card](M8-REVIEW.md) with a small underlined explanation of how context helps, linked terms and one initially empty, required acknowledgment, “I understand and have read the terms.” Acknowledging and choosing “Turn on the full experience” requests all disclosed current features together, including notifications. Users can change any feature later in Settings. Users who skip AI can still use ordinary Staie. Each participant decides independently.

Keep individual permission records, private boundaries, mutual checks for shared data and device authorization. Acceptance cannot turn on unsupported processing, bypass the operating system, override existing refusals or extend to future purposes. Owner approval covers product design. Final terms, data processing review, production wiring, permission changes for real users, live evaluation and release remain separate.

## ADR-030 — Owner-authorized client release

**Requested by the owner on 2026-12-31.** Deploy Staie to the existing Firebase project, including the Android APK and in-app update. Preserve all user data. Reuse existing Gemini credentials and billing only if valid and eligible under the approved $5 spending cap; a billing blocker must not delay the client release.

This authorization covers the production client release. It does not close M8 qualification or authorize a real-data migration. The existing Gemini key was verified for model discovery, but paid billing eligibility and remaining $5 cap could not be verified. Therefore the Hosting, APK and OTA release proceeded without deploying Functions, Firestore rules/indexes or changing user records. Leave the currently deployed backend and intelligence untouched until the paid cap state is verifiable. See [the release evidence](M8-EVIDENCE.md#owner-authorized-production-client-release).
