# Staie intelligence implementation checklist

**Development branch** `dev/intelligence-redesign` · **Baseline** [5209116](https://github.com/KatKlg/staie/tree/5209116ac61d2402294abfe8514cb52d328bea62) · **Opened** 2026-12-28

**Current gate** Owner accepted M0 and authorized M1 on 2026-12-28. Development and synthetic checks only. M2–M9 await separate authorization. No production access, deployment, paid or live provider calls.

**Review materials** · [Source audit](M0-AUDIT.md) · [Baseline checks, coverage gaps and cost estimates](M0-VALIDATION.md) · [Decisions, threat model, schema and M1 proposal](M0-DECISIONS.md)

**Findings to carry forward** R1 found no independent sent assessment. R2 and R3 found shared retrieval without mutual purpose grants. R4 and R5 verified limited block and draft controls. Address the trust boundary in M1 before M2 assessment. Resolve the charged-decline conflict before M5 and motion accessibility before UI migration. Existing tests passing does not close any T family.

Use the [index](00-INDEX.md), [roadmap §5](10-MIGRATION-ROADMAP.md#5-migration-milestones-and-acceptance-gates) and [decision log](11-DECISION-LOG.md) together. The [constitution](01-CONSTITUTION.md) protects the outcome. [09 §§3–9](09-BEHAVIORAL-TESTS.md) defines how to observe it. A better reply must never mask a missing intervention, a private disclosure, loss of human choice or a repeated experience. Check the actual route, recipient, effects and quality. Include cases where the right outcome is quiet.

## How to maintain this record

- Read the current milestone, dependencies and linked requirements before starting. Keep approved files intact. Record proposed changes separately for explicit owner approval before adoption. No implicit approval by passing a test.
- Each row has an ID, type, status, intended result and evidence. D checks a direct human outcome, E enables it, P records a decision or release gate. ❌ Pending, 🟡 partial, ✅ verified scope, ⚠️ blocked, ⏸️ deferred only by owner decision. Record partial or blocked evidence and the exact outstanding work. Do not equate an inventory with a passing scenario.
- Update the relevant rows with every coherent change. Link dated evidence for the actual SHA, command, fixture/config revision, test and upstream IDs, expected and actual outcome, runner/environment, traces, failures and owner. Use PASS / FAIL / BLOCKED / NOT RUN for individual cases. Keep case variants separate. For quality add provider, model, prompt, sample count, rubric and independent reviewer. No raw private evidence.
- Check direct behavior at least every third task where permitted. Before closing a slice, reproduce the old failure where possible, test the active replacement, inspect other consumers, check negative cases and rollback, then run targeted and cross-path regressions. Reopen incomplete rows. Keep milestones ordered. Overlap only where explicitly allowed with stable contracts.
- Every milestone ends with evidence review and **separate owner authorization** of the next scope. The T sets below are mandatory subsets. Keep the whole [183-requirement index](09-BEHAVIORAL-TESTS.md#9-complete-requirement-traceability-index) and [system matrix](02-SYSTEM-ARCHITECTURE.md#10-traceability-and-system-level-acceptance) in scope. No excluded failures or retroactive threshold changes.

## M0 · Read-only baseline and design reconciliation

Depends on the approved documents. Exit with a source-backed audit, explicit unknowns and a bounded M1 proposal for owner review. Roadmap §§2–11 and ADR-012 apply.

| ID | Type | Status | Outcome and acceptance | Evidence or blocker |
|---|---|---|---|---|
| M0.1 | P | ✅ | Pin approved documents and scope on a dedicated branch. | **Intent:** preserve the approved source of truth. **Direct evidence (non-test):** 538b5e4 adds only the twelve supplied files to 5209116. **Adversarial check:** all 183 upstream IDs and texts match 09 §9, both trace directions cover T01–T36. **Terminal check:** no known same-intent follow-up remains. |
| M0.2 | E | 🟡 | Pin builds, configuration, CI, activation paths and verification limits. | **Intent:** bind evidence to a reproducible build. **Exists:** [audit §2](M0-AUDIT.md#2-scope-and-build-identity) pins source, shells, local builds and CI. **Remains:** separately authorized deployed metadata, installed versions, runtime rules and regional configuration. |
| M0.3 | D | ✅ | Trace fast, successive messages and edits through all writers to assessment and delivery, including the no-orb case. | **Intent:** trace the intervention gap at the pinned source. **Direct evidence (non-test):** [audit §3](M0-AUDIT.md#3-message-ingress-changes-and-delivery) traces local, shared, edited, voice, old and ticketed writes and the create-only push. **Adversarial check:** [R1](M0-VALIDATION.md#3-focused-checks-against-new-requirements) contrasted both authors and draft flags. **Terminal check:** no known same-intent follow-up remains. |
| M0.4 | E | ✅ | Inventory AI consumers, endpoints, payloads, permissions, storage, lifecycle, diagnostics and external recipients. | **Intent:** identify source paths and owners. **Direct evidence (non-test):** [audit §§4–7](M0-AUDIT.md#4-inference-and-active-consumers) covers 21 exports, 15 generic keys, scoped assistance, storage and recipients. **Adversarial check:** distinguished dormant imports from callable keys and checked missing grants and blocks in R2–R4. **Terminal check:** no known same-intent follow-up remains. |
| M0.5 | D | 🟡 | Trace what people can actually open, share, spend, recover and receive, including obsolete routes and ordinary functions to preserve. | **Intent:** preserve human actions and surface conflicts. **Exists:** [audit §§5–7](M0-AUDIT.md#6-human-experiences-diamonds-and-continuity) records activity, history, payment and notification paths. U1/U2 verify selected browser behavior. **Remains:** installed and mixed-version verification, actual delivery, rollback and transaction evidence on isolated targets. |
| M0.6 | E | ✅ | Review runners for side effects, isolate existing safe checks, document execution, gaps and next test plan. | **Intent:** establish the authorized local baseline and gaps. **Direct evidence (non-test):** [runner inventory and isolation plan](M0-VALIDATION.md) distinguishes deploy, emulator, browser and live commands. **Adversarial check:** retained setup failures and failed probes alongside 54 passing Node cases, both builds and two browser checks. Blocked environments tracked separately. **Terminal check:** no known same-intent follow-up remains. |
| M0.7 | D | ✅ | Compare observable behavior with the architecture, trace tests and record conflicts and proposed controls including threat, schema and access plans. | **Intent:** reconcile design and implementation before making changes. **Direct evidence (non-test):** [engine mapping](M0-AUDIT.md#8-architectural-reconciliation) and [proposals](M0-DECISIONS.md) map controls, threat model and storage. **Adversarial check:** documented the EX17/EX18 conflict, motion conflict, denied paths and unsupported scenarios. **Terminal check:** no known same-intent follow-up remains. |
| M0.8 | E | 🟡 | Record provider, retention, capacity and cost evidence, estimate scenarios and identify blocked measurements. | **Intent:** expose cost and policy limits before spending. **Exists:** [C1 and three workload estimates](M0-VALIDATION.md#5-capacity-and-cost-envelope) and [lifecycle plan](M0-DECISIONS.md#3-proposed-schema-access-and-lifecycle-plan). **Remains:** contractual eligibility, live capacity, measured usage, retention/deletion proof and approved budget. |
| M0.9 | P | ✅ | Propose bounded M1 changes, review gates, rollback and publication evidence. | **Intent:** define the next reviewable scope. **Direct evidence (non-test):** [M1 proposal and rollback](M0-DECISIONS.md#5-bounded-m1-diff-proposal) accompanies the approved files and checklist on dev/intelligence-redesign. **Adversarial check:** scope excludes application changes in M0 and preserves consent and ordinary actions on rollback. **Terminal check:** no known same-intent follow-up remains. |
| M0.10 | P | ✅ | Owner reviews M0, resolves in-scope decisions and authorizes M1 separately. | **Intent:** obtain owner review. **Direct evidence (non-test):** approved M0 and M1 scope in ADR-013. **Adversarial check:** no approval for deployment or M2. **Terminal check:** no known same-intent follow-up remains. |

## Runtime gates across milestones

[12 §§5–8](12-RUNTIME-INSTRUCTIONS.md) applies alongside 09. Each milestone below inherits RI01–RI04 on newly selected paths and RI09–RI10 before capability completion. Record the actual route, instruction version, digest, candidate or quiet, delivery, failure and measured costs separately. Synthetic execution cannot close model-dependent outcomes.

## M1 · Foundation and authorization

D01–D07 foundations. RI01–RI04, representative routes only.

Requires accepted M0 and resolved permission/data policy for this scope. Gate **T25–T26, T28–T32, T35–T36**, including forged authorship, denied access and unchanged ordinary operations. Roadmap §§3, 6, 9. [08 §§2–3, 7–10](08-PRIVACY-AND-BOUNDARIES.md).

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M1.1 | E | ✅ | Pin approved storage, indexes, trust protocol and consent ADR. Add versioned contracts, disabled flags, synthetic runner and redacted reason codes. | **Intent:** versioned foundation. **Direct evidence (non-test):** [ADR-015](11-DECISION-LOG.md#adr-015--m1-physical-bindings-under-adr-013-and-adr-014), rules, indexes, policy and npm run test:intelligence. **Adversarial check:** external configurations, unknown roles, missing content and changed assets fail closed. **Terminal check:** no known same-intent follow-up remains. |
| M1.2 | E | ✅ | Implement server-owned identity, link generation, grants, mutual authority, scope checks, invalidation and isolated rules. Bound legacy and Admin access. | **Intent:** enforce owner and mutual authorization. **Direct evidence (non-test):** auth/access.mjs, generation-bound projections, restricted rules and profile invalidation. **Adversarial check:** direct internal writes, forged authors, stale revisions, asymmetric grants and restored links rejected. **Terminal check:** no known same-intent follow-up remains. |
| M1.3 | D | ✅ | Exercise new link, disabled and asymmetric grants, own-input help, relink, block and deletion on actual routes. Chat, media, calls and manual activities still work. | **Intent:** keep optional assistance voluntary. **Direct evidence (non-test):** settings and client adapters keep own input available independently of shared use. Ordinary chat, reaction, uploads, invitations, calls and gesture paths have no AI precondition. **Adversarial check:** symmetric and asymmetric emulator scenarios, blocked access, ordinary writes and three sharing previews. **Terminal check:** no known same-intent follow-up remains. |
| M1.4 | E | ✅ | Normalize trusted source/revision, consent watermark, transactionally coupled receipt and outbox, lease, retry and dedupe contracts. No historical replay. | **Intent:** account for each trusted revision independently of inference. **Direct evidence (non-test):** events/revisions.mjs, events/outbox.mjs and notificationReplies.cjs bind authenticated writes, source lineage and leased work. **Adversarial check:** pre-grant, duplicate, stale voice, superseded edit, deletion, queue outage, retry and lease checks. **Terminal check:** no known same-intent follow-up remains. |
| M1.5 | E | ✅ | Move sensitive context behind purpose adapters. Coordinate legacy route enforcement, provider boundary, fail-closed fallback and independent transcription. | **Intent:** constrain all active M1 processors. **Direct evidence (non-test):** service.mjs selects named contexts and typed responses. Separate transcription, chat and activity clients replace the generic payload. **Adversarial check:** seven activity calls and legacy denials, refusal, cancellation, fallback and fresh context checks. **Terminal check:** no known same-intent follow-up remains. |
| M1.6 | D | ✅ | Prove stale, cross-contact, forged and replayed effects fail safely, including logs, queues and old clients. Verify rollback and no model wait on send. | **Intent:** prevent stale and unauthorized effects in the M1 slice. **Direct evidence (non-test):** only opaque references leave the outbox. auth/notice.mjs fences synthetic previews and opens. Human commits have no provider dependency. **Adversarial check:** wrong device, canceled plan, revoked access, expired lease, cross-contact, restored profile, diagnostic and rollback checks. **Terminal check:** no known same-intent follow-up remains. |
| M1.7 | E | ✅ | RI01–RI04 trusted composition, approved source and synthetic path coverage. | **Intent:** RI01–RI04 instruction delivery. **Direct evidence (non-test):** pinned registry, complete source archive, production handler code and internal task entry point select the trusted channel. **Adversarial check:** 15 synthetic routes, independent viewers, sentinel changes, malformed evidence and exact fallback payload parity. **Terminal check:** no known same-intent follow-up remains. |
| M1.8 | P | 🟡 | Publish M1 results, open semantic and release gates, and obtain separate M2 authorization. | **Intent:** milestone review. **Exists:** synthetic implementation and passing M1 runner. **Remains:** record final evidence, report to owner and hold M2 for separate authorization. |

## M2 · Independent risk vertical slice

D01. RI02–RI05, RI10. Independent A02 with no gate on everyday or creative requests.

Requires M1 and qualified inference mode for test scope. Gate **T01–T05, T09, T24–T26, T28–T29, T33, T36**. No production expansion without proven author identity and mutual consent. [05 §§2–4, 7](05-ORCHESTRATION.md).

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M2.1 | E | ❌ | Connect all canonical send, edit, deletion and transcript routes to bounded A02 work with exact revision coverage. Keep optional ephemeral draft advisory separate. | |
| M2.2 | D | ❌ | Reconcile every rapid authored event with orb closed, no draft grant, ordinary cooldown, partial failures, bursts and delayed out-of-order results. Sending remains independent. | |
| M2.3 | D | ❌ | Compare hostility, coercion, quotation, teasing, disagreement and adult context in both languages and directions. Check current private cues, restraint, safety and no contact disclosure. | |
| M2.4 | D | ❌ | Test unavailable versus no concern, overload, expiry, retry limits, visible timing and staged accessible treatment. Verify no stale warning, duplicate interruption or forced rewrite. | |

## M3 · Knowledge and learning foundation

D03/D05. A12, RI02–RI04, RI08, RI10. Learning must leave room for novelty.

Requires M1. Can proceed independently of ongoing M2 UI work while preserving M2 context. Gate **T10–T15, T17–T18, T25, T28–T29, T31–T32**. [03 §§2–10](03-KNOWLEDGE-MODEL.md).

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M3.1 | E | ❌ | Build scoped K01–K08 projections and evidence/claim lifecycle with provenance, uncertainty, time and tentative legacy classification. Validate A12 proposals through E07/E02. | |
| M3.2 | D | ❌ | Verify no trait from one acceptance, duplicate, decline or generated premise. Corrections, contested evidence, deletion and revoked exports change actual retrieval and pending work. | |
| M3.3 | E | ❌ | Add authorized semantic reservations, separate confirmed presentation and outcome records, expiry and atomic deduplication. | |
| M3.4 | D | ❌ | Replay empty, sparse, rich and feedback-loop histories. Twin-world private sentinels must leave shared inputs, selection and dedupe unaffected. | |

## M4 · Everyday intelligence and orb integration

D01/D02. RI06–RI07. Ordinary humor, curiosity, meaningful guidance and quiet.

Requires M2 and M3. Gate **T03, T06–T15, T22, T24, T26, T34–T35**. [04 §§4–6](04-AGENT-REGISTRY.md), [05 §§5–8](05-ORCHESTRATION.md), [07 §3](07-EXPERIENCE-ARCHITECTURE.md).

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M4.1 | E | ❌ | Connect A01/A03–A06, unresolved points, hard eligibility then comparative selection, E04 arbitration and E06 presentation. Keep immediate and explicit lanes independent. | |
| M4.2 | D | ❌ | Preserve orb, Recognise/Personalise/Guide, reflection and optional Express. Exercise manual help, nonverbal guidance, language, alternatives, append/replace, gestures, scroll and unsent drafts. | |
| M4.3 | D | ❌ | Verify helpful action, endings, quiet/defer, contact switch, failure and foreground contention. Retire local timing authority only after parity. No toolbar revival. | |

## M5 · Discovery and experiences

D03/D04/D05. RI07. Shared experiences beyond questions, collaboration and differences.

Requires M3 and M4. Gate **T10–T18, T22, T28, T34–T35** plus transaction and refund tests. [07 §§4–6](07-EXPERIENCE-ARCHITECTURE.md), roadmap §6.3.

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M5.1 | E | ❌ | Integrate A07–A09 through S01–S05 candidate selection across games, decks, quests and Exchange. Check feasibility and audience before ranking. | |
| M5.2 | D | ❌ | Verify enjoyable varied, voluntary and remote activities with learning off. Preserve game mechanics, reveal boundaries, differences and requested repeats without theme fixation. | |
| M5.3 | D | ❌ | Exercise preview, actual invitation, changes, individual assent, pause, withdrawal, completion and expiry across non-question and existing question formats. | |
| M5.4 | D | ❌ | Prove idempotent debit, refund, mint, allowance and archive preservation. No new prices or economy change without approval. | |

## M6 · Durable initiative

D06/D07. RI08. Personal initiative beyond reminders and private voluntary reciprocity.

Requires M1, M3, M4 and M5 for shared experience follow-up. Gate **T19–T24, T29–T30, T34–T36**. [06 §§2–8](06-PROACTIVE-INTELLIGENCE.md).

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M6.1 | E | ❌ | Add A10/A11, separate human assent, personal reminders, optional windows and due-work state. Use indexed, bounded claims, tasks, reconciliation and cancellation. | |
| M6.2 | D | ❌ | Exercise plan changes, uncertain dates, time zones, completion and unknown outcomes across closed apps, retries, restarts and offline devices. No backlog burst or pressure. | |
| M6.3 | D | ❌ | Preserve Home and gestures. Verify private voluntary initiative without comparisons, quiet hours, roles, space, opted-in generic push, stale taps and no duplicate reminders. | |

## M7 · Dedicated Perspective

D01/D05. RI04, RI06, RI10. Dedicated private Perspective.

Requires M1, M3 and M4. May overlap M5/M6 once boundaries are stable. Gate **T06–T09, T13, T25, T27–T29, T32–T35**. [ADR-009](11-DECISION-LOG.md#adr-009--dedicated-perspective-experience), [08 §4](08-PRIVACY-AND-BOUNDARIES.md).

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M7.1 | P | ❌ | Obtain owner approval of visual proposal and legacy notes/archive preservation plan before UI switch. | |
| M7.2 | D | ❌ | Reach the same dedicated animated, private conversational space from Home and Chat. Verify selected contact, optional source reference, accessible controls, deep links and corrections. | |
| M7.3 | D | ❌ | Session-local by default. Verify history and learning separately, delete and switch, explicit preview-only sharing, no partner visibility of use and no old verdicts. | |

## M8 · Integration, migration and cutover rehearsal

D01–D07. RI01–RI10. Separate selected-route and qualified quality evidence per dimension, including cold-start, cross-feature and long histories.

Requires M1–M7. Gate **all T01–T36**, all 183 upstream assertions, 02 §10 and zero known hard invariant failures. Roadmap §§4, 6–10 and 09 §§5–9.

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M8.1 | E | ❌ | Freeze approved thresholds before benchmarks. Qualify actual provider, endpoint, data controls, retention, deletion, quotas, budget, regional and security arrangements. | |
| M8.2 | D | ❌ | Run deterministic, integration, quality, longitudinal and experience matrix with counterfactuals, faults, load, bilingual independent review, permission UI and accessibility on supported builds. | |
| M8.3 | D | ❌ | Rehearse resumable classified migration, restore, rollback and mixed-version switches. Preserve history, rewards, human features and revocations. Retire only verified obsolete routes in separate review. | |
| M8.4 | P | ❌ | Publish per-case evidence, failures, reviewer adjudication, release blockers and sign-offs. Obtain separate staging authorization before any staging operation. | |

## M9 · Controlled release

D01–D07. RI01–RI10. Repeat dimension-specific gates on release versions. No aggregate substitution.

Requires M8, legal, provider, security, retention and budget sign-off. Separate approvals for staging, pilot and production. Roadmap §9.

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M9.1 | P | ❌ | Record approved predeclared criteria, support and incident owners, cohort, duration, build IDs, disabled backend-first deployment and compatible client sequence. | |
| M9.2 | D | ❌ | Verify consented pilot, staged scope switches, independent disable controls, minimal aggregate monitoring and rollback smoke T05/T25/T29/T35/T36. No unsafe fallback. | |
| M9.3 | D | ❌ | Expand only after evidence review and release authorization. Reconcile queues, effects, retention and ordinary functionality for each cohort. Record actual outcomes and remaining limits. | |
