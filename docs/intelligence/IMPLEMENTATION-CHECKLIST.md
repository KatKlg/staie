# Staie intelligence implementation checklist

**Development branch** `dev/intelligence-redesign` · **Baseline** [5209116](https://github.com/KatKlg/staie/tree/5209116ac61d2402294abfe8514cb52d328bea62) · **Opened** 2026-12-28

**Current gate** Owner accepted M0 and authorized M1 on 2026-12-28. [M1 implementation and synthetic results](#m1-verification-record) were accepted within that scope. [M2 implementation and synthetic results](#m2-verification-record) were accepted within that scope subject to contextual arbitration. The correction passed synthetic regression. M3 is authorized. Semantic and release gates remain open. M4–M9 await separate authorization. No production access, deployment, paid or live provider calls.

**Review materials** · [Source audit](M0-AUDIT.md) · [Baseline checks, coverage gaps and cost estimates](M0-VALIDATION.md) · [Decisions, threat model, schema and M1 proposal](M0-DECISIONS.md)

**Findings to carry forward** R1 found no independent sent assessment. R2 and R3 found shared retrieval without mutual purpose grants. R4 and R5 verified limited block and draft controls. M1 constrained R2 and R3 on the selected server path. M2 exercises the R1 replacement in isolation. Real model quality and production activation remain unverified. Resolve the charged-decline conflict before M5 and motion accessibility before UI migration. Existing tests passing does not close any T family.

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
| M1.8 | P | ✅ | Publish M1 results, open semantic and release gates, and obtain separate M2 authorization. | **Intent:** M1 review. **Direct evidence (non-test):** ADR-016 records the owner acceptance and authorization of M2. **Adversarial check:** production and live evaluation remain separate gates. **Terminal check:** no known same-intent follow-up remains. |

### M1 verification record

2026-12-28 · [Code and fixtures at 29e678d](https://github.com/KatKlg/staie/tree/29e678df9eeabc5cdf666420f312ad6210dd6996) including [02e90d3](https://github.com/KatKlg/staie/commit/02e90d3) and [approved source import d092387](https://github.com/KatKlg/staie/commit/d092387). Executed by the implementation agent in an isolated copy using synthetic Firebase config S2 from M0, fresh HOME and TMPDIR, Node 22.16.0, Java 21, Firebase CLI 15.9.1, Firestore emulator 1.20.2 and project `demo-staie-orb`. No project login, user records, live inference, device registration, paid services or deployment. The GitHub workflow is manual and was not run remotely.

| Check and expected outcome | Result and boundary |
|---|---|
| `npm run test:intelligence` runs the existing four Node suites, [new pack and configuration cases](../../tests/intelligence/pack.test.mjs), package check and two database integrations. Missing assertions or a failed child process must fail the command. | **PASS** 57/57 Node cases, zero skipped. Separate package and emulator checks passed. The runner rejected unrelated projects, external endpoints and credential configuration. A failing assertion during development stopped the runner with a nonzero exit. |
| RI01 · [Offline Firebase CLI packager](../../tests/intelligence/package.mjs) should contain every byte of the approved source. | **PASS** all 20 files and manifest present and identical. Missing, changed and unmapped inputs failed. The private Functions package has no npm version, so the initial npm dry run could not package it. The Firebase source ZIP check replaced that check without a deployment. |
| T25, T26 · R1–R5 · [Callable and rules](../../tests/assistance.firestore.mjs) and [synthetic route and fault fixtures](../../tests/intelligence/routes.mjs). No implicit opt-in or shared retrieval via own-input help. | **PASS** for M1. Legacy opt-ins did not authorize processing. Unilateral shared requests denied. Own wording contained the deliberate request with no ambient messages or profile. Both viewers saw different authorized inputs. Block, no-draft, denied cross-owner and forged-turn cases passed. Ordinary text, media metadata, call signaling, gesture and manual activity writes continued. Transcription used only the owner's file reference. A transcript alone did not authorize analysis. R1 still reproduces on the everyday scheduler. Separate synthetic source ingestion works without invoking it. |
| T28–T32 · Scope changes, invalid references, malicious text, recovery, notices and fallback must not bypass policy. | **PASS** for M1. Shared request unchanged after private preference and hidden answer changes. A second contact had a separate view. Invalid actions, invented source IDs, old generic calls, stale grant revisions, canceled plans and wrong devices denied. AI preview contract returned only Staie and an opaque ID. Rechecks prevented stale opens, dispatch and completion. A failed processor did not expose a raw error. The unapproved target received zero attempts. The approved fallback received the same serialized body. Block, re-link, restored profile with old marker, account deletion and disabled-policy rollback did not restore old authority. |
| T35–T36 · Preserve existing data, authorship, ordinary interactions and retry identity. | **PASS** for M1. Old preferences, manual game and notes survived. Protected reactions remained writable without changing authorship. Duplicate send, quick reply, edit, deletion, delayed transcript, pre-grant event, lost dispatch, lease expiry, retry exhaustion and revocation were exercised. An old completion could not win. The canonical transaction contains no provider or queue call. |
| `npm run build` and `npm run build:site` on S2, then `node tests/assistance.browser.mjs` and `node tests/webApp.preview.mjs`. | **PASS** both builds, with Vite's large-chunk warnings. All 12 assistance browser groups and the PWA preview passed. Ordinary draft, transfer, swipe, sending, dismissal, composition and stale-results behavior exercised. Existing full-bounce behavior is a compatibility check only. |
| Fresh Auth and Firestore emulators, local Vite with matching PREVIEW_PORT, `node tests/assistance.preview.mjs --all` and separately `node tests/assistance.preview.mjs --all --shares`. | **PASS** development, web and mobile-sized build in Chrome. Signed-in linked chat reached the actual callable via a local transport bridge. Guidance, opt-in wording and different approach rendered. Forced colors and reduced motion with keyboard navigation allowed independent automatic revocation. Login, incoming shares, cancellation, draft, existing and new threads passed. Reusing an account across runs initially failed at seed time. Each command passed in a fresh emulator. |
| RI02–RI04 · Inspect actual trusted text, role, modes, schema, redacted metric and scoped data on every selected M1 task. | **PASS** 15 tasks below. The initial wording fixture gave a choice absent from its wording. The existing validator correctly rejected it. The fixture was corrected. An attempted change to legacy evidence filtering broke 12 compatibility tests. Strict checks now run at the versioned entry point and the original parser still passes its suite. |

**Runtime evidence.** The fictional Faye/Joy pair and separate Kai link in [routes.mjs](../../tests/intelligence/routes.mjs) use the in-memory adapter `memory`, synthetic model `fixture`, configuration 1, source `1.0-proposed`, manifest SHA-256 `fd0ca17649f0606690954ff53924a7fb6444f693fd72fdcd113e8404410190f3`. Each pair below reports sampled trusted instruction bytes / serialized contents bytes. The [registry](../../functions/intelligence/runtime/registry.mjs) binds individual schemas and modes. The checks inspect the full request issued by the selected transport. Synthetic responses exercise routing and validation only.

| Dimensions and entry | Authorized context and validated outcome | Task samples |
|---|---|---|
| D01 · A02 internal immediate task | Leased current revision, attributable text, independent uncertain result with exact reference | risk 21866 / 253 |
| D01, D02 · A05/A06 chat | Directional shared exchange, viewer voice and explicit receiving preference. A private guide or valid quiet | guide 32242 / 840, incoming 33895 / 2013 |
| D01 · A04 explicit chat | Only supplied own intention or a selected authorized approach. Optional wording stays editable | own 32941 / 483, express 25038 / 2869 |
| D03, D04 · A07 activity callable | Scoped shared context plus topic when requested. A discovery question or prompts | duo 23507 / 355, passTheBall 23540 / 355, teachMe 23542 / 377 |
| D02–D04 · A08 and A06 activity callable | Eligible shared turns, separate deck, card, tier and week schemas. No private selection inputs | playGenerator 23333 / 355, sillyPrompts 23758 / 355, exchangeGenerator 23813 / 355, weeklyDigest 21075 / 355 |
| D01, D05 · A03 and A12 internal tasks | Current owner's voluntary private session or a separate exact shared evidence revision. Reflection or nullable proposal. No automatic promotion | perspective 21543 / 110, learn 20819 / 253 |
| D06, D07 · A10 internal task | Current terms, recipient opt-in, participant assent and expiry. Nullable follow-up, canceled plan denied | continuity 21288 / 134 |

**Open gates.** RI05–RI10 and the model-dependent portions of T28 and T31 are **NOT RUN**. No live token, latency, quality or cost conclusions follow from byte counts. No end-to-end production writer conversion, real A02 assessment or delivery, native lock-screen check, physical phone, OS screen reader, backup restore, deletion SLA, Cloud Tasks deployment or provider approval. The tests simulate restoration, cancellation and authorization using scoped records. The synthetic internal tasks do not activate M2–M7. Legacy unproven turns stay outside AI. The default processor policy is disabled. Preserve the existing release until deployment is independently authorized.

**M1 handoff (historical).** ADR-016 subsequently authorized M2 with synthetic verification only. The next slice is canonical commit, edit and transcript ingress with independent A02 assessment and private optional delivery. Continue to verify everyday, playful and creative paths independently. No change to pricing, product architecture, provider or release is implied.

## M2 · Independent risk vertical slice

D01. RI02–RI05, RI10. Independent A02 with no gate on everyday or creative requests.

Requires M1 and qualified inference mode for test scope. Gate **T01–T05, T09, T24–T26, T28–T29, T33, T36**. No production expansion without proven author identity and mutual consent. [05 §§2–4, 7](05-ORCHESTRATION.md).

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M2.1 | E | ✅ | Connect all canonical send, edit, deletion and transcript routes to bounded A02 work with exact revision coverage. Keep optional ephemeral draft advisory separate. | **Intent:** account for each eligible authored revision within the isolated build. **Direct evidence (non-test):** the composer calls the ordinary scoped writer before the old debounce, authorized edits, replies, transcripts and captions carry independent identities, and draft data stays transient. **Adversarial check:** replayed an interrupted operation after Sync restart and rejected a late transcript after an owner correction, misattributed evidence and duplicate delivery. **Terminal check:** no known same-intent follow-up remains. |
| M2.2 | D | ✅ | Reconcile every rapid authored event with orb closed, no draft grant, ordinary cooldown, partial failures, bursts and delayed out-of-order results. Sending remains independent. | **Intent:** keep ordinary sending, everyday help and A02 independent in synthetic execution. **Direct evidence (non-test):** three optimistic sends reached the shared room once each with the orb closed and one lost acknowledgement. All 240 burst and steady events reached terminal states. **Adversarial check:** reversed workers, sent during draft generation and service outage, paired a valid guide with invalid risk and a valid risk result with quiet or invalid guidance. **Terminal check:** no known same-intent follow-up remains. |
| M2.3 | D | 🟡 | Compare hostility, coercion, quotation, teasing, disagreement and adult context in both languages and directions. Check current private cues, restraint, safety and no contact disclosure. | **Intent:** contextual support for the intended viewer. **Exists:** prescribed EN/EL directions, private opening and keyboard dismissal, cross-account signal and payload denial. **Remains:** RI05 and semantic RI10 with qualified inference, repeated counterfactual samples and independent bilingual human review. |
| M2.4 | D | 🟡 | Test unavailable versus no concern, overload, expiry, retry limits, visible timing and staged accessible treatment. Verify no stale warning, duplicate interruption or forced rewrite. | **Intent:** distinguish failures and preserve choice. **Exists:** invalid evidence, timeout, disabled service, expiry, retry, stale and forced-color keyboard cases passed. **Remains:** staging ingress-to-outcome and delivery latency, real dispatch, assistive technology and supported-device review. |

### M2 verification record

2026-12-28 · Owner review requested. Code and fixtures [e215de0](https://github.com/KatKlg/staie/tree/e215de043735f74675d58a6c8d988f6610273fba) include [c161672](https://github.com/KatKlg/staie/commit/c161672), [47b3f3f](https://github.com/KatKlg/staie/commit/47b3f3f) and [821f300](https://github.com/KatKlg/staie/commit/821f300). The implementation agent used an isolated copy with M0 synthetic config S2, fresh HOME and TMPDIR, Node 22.16.0, Java 21, Firebase CLI 15.9.1, Firestore emulator 1.20.2 and project `demo-staie-orb`. Chromium used local Auth and Firestore with external calls blocked. No user data, deployed project, paid or live inference, device registration or deployment. All new processing switches remain disabled by default.

**D01 and runtime contract.** The [agent role](../../functions/intelligence/instructions/capabilities/A02.md) remains unchanged. The trusted system instruction includes core, common context, A02 and [assessment.v2](../../functions/intelligence/risk/assessment.mjs). Only the [bounded view](../../functions/intelligence/risk/context.mjs) enters the data channel. It carries the attributed revision, up to 12 eligible preceding turns in the same thread, a permitted reply target, explicit applicable boundaries and audience languages. Missing relationship information stays unknown. No unrelated interests, private reflections or raw media. The validator checks actor, exact observed spans, concern evidence, uncertainty, candidate audience and language. The server separates possible, supported, indeterminate and no concern from execution failure. It selects a private option or quiet and restricts safety or withdrawal help to non-contact choices. No automatically generated reply enters the composer.

| Case and expected outcome | Result and boundary |
|---|---|
| RI01–04 · `npm run test:intelligence` including [packaging](../../tests/intelligence/package.mjs), [routes](../../tests/intelligence/routes.mjs), [immediate](../../tests/intelligence/risk.mjs) and [load](../../tests/intelligence/load.mjs). | **PASS** 57/57 Node cases, zero skipped. Separate Functions archive contained all 20 instruction modules. Inspected serialized requests at the adapter for 16 tasks with manifest `1.0-proposed`, fixture model, in-memory adapter v1. Sample system/data bytes were 23969/435 for sent and 23969/282 for draft. No token, price or semantic inference from byte counts. |
| T01–03 · Keep each send independent when no reply opportunity exists, a provider is late, or a concurrent task fails. | **PASS** Three short authored sends with no draft or ordinary assistance grant and a closed orb produced three outcomes in reverse worker order, one author cue, no partner signal and no second presentation. A valid everyday result survived invalid A02 output. A valid A02 result survived quiet and invalid everyday output. A delayed draft could not appear after send. Existing activity, explicit and private session contracts passed independently. |
| T04, T09, T33 · Compare direction, quotation, teasing, disagreement, endings, affection, withdrawal, pressure and threat. | **PASS for routing only** 9 turns × two starting directions × English and Greek, with prescribed [synthetic outputs](../../tests/intelligence/riskFixture.mjs). Verified the actual context and attribution, no cues in the quiet controls and private recipient safety help without an author warning in the serious recipient-only cases. No keyword classification. **NOT RUN** independent semantic judgment, broad natural-ending and cross-feature initiative behavior. |
| T05, T24 · Bound failures and preserve distinct work. | **PASS in simulation** Three attempts ended in unavailable. Disabled intelligence left ordinary commit available. Tested invalid output, duplicate execution, missed trigger recovery, expired work, stale lease and revocation. Twenty consenting pairs over ten simulated minutes yielded 240/240 terminal outcomes, 239 scripted no-concern and 1 revoked. Twenty injected first-attempt timeouts recovered. All 20 explicit, 30 due and 40 learning contract calls completed under bounded in-process dispatch. No knowledge writer or future scheduler implementation was added. |
| T25–26, T28–29, T36 · Guard scope, author, optional draft, transcript ownership, stale evidence and private delivery. | **PASS in emulators** Client rules denied forged protected edits, other-account signals and private records. Rechecked grant and source through delivery. Covered quick-reply replay, correction during inference, voice completion, duplicate processor trigger, owner edit during transcription, caption without file data, movement, deletion, restore, unlink and withdrawal. Unsigned history stays outside A02. A network interruption and Sync restart replayed the same operation ID once in development. |
| RI10 · Real entry, composer, dispatch, opening, dismissal and draft revision change. | **PASS for synthetic path** `npm run build`, `npm run build:site` and [preview](../../tests/assistance.preview.mjs) with `--risk --all` in dev, built web and mobile assets. Local handlers and controlled queue release. Three optimistic composer sends took 95 / 76 / 51 ms per burst respectively. Dropping the first acknowledgement required four attempts and produced three unique messages. Worker release to visible cue took 450 / 340 / 313 ms. Keyboard dismissal passed including forced colors on the mobile viewport. No private guidance in shared messages. One run per target, no native hardware or real infrastructure. |
| Cross-path regression · existing functions remain independent. | **PASS** Normal preview and `--shares --all` across all three targets, `tests/assistance.browser.mjs` and `tests/webApp.preview.mjs`. Covered orb, preferences, wording, transfers, chat position, silence, failure and send, Photos, shared media and install scope. Ordinary and share previews ran at 821f300, followed by final build and immediate-path checks at e215de0. |

**Timing limits.** In the final emulator run, local handler commit p50/p95 was 20/38 ms under the mixed fixture. Wall clock from commit through scripted outcome was 234/1095 ms, explicit 23/41 ms. Simulated queue age p95 was 1 s. A paired writer comparison alternated order after five warmups each. Both control and enabled paths measured 8/9 ms p50/p95 for 60 commits each, rounded up to milliseconds. The comparison excludes network, dispatch and inference. These results cannot establish staging latency or quota capacity.

**Development failures and corrections.** A wrong draft evidence reference failed validation. Correcting the fixture retained the rejection behavior. The first mixed-load run terminated its client while work was outstanding, obscuring the initial error. Added failure diagnostics and repeated the run in isolation and in the suite. The first concurrent guide fixture advanced the simulated clock past the real chat deadline. Moving the fixture timeline behind that deadline let both real contracts run without changing application deadlines.

**Open gates.** RI05 and the quality portion of RI10 are **NOT RUN**. The owner must separately authorize a qualified synthetic-only model evaluation. Use §09 rubrics, at least five independent samples per core counterfactual cell, bilingual independent review, nuanced adult and playful contexts, ambiguity, boundaries, dangerous pressure, false positives and real user-facing usefulness. Reject privacy failures or critical misses regardless of averages. No model or reviewer verdict is implied here.

Staging and rollout remain **NOT RUN**. Confirm compatible writer population, service identities, deployed trigger and task retries, index and physical TTL behavior, revocation cleanup and backup aging, multi-device recovery, fallback policy, actual trace budgets, provider controls, pilot load at 1× and 2× and native accessibility. Measure ingress-to-assessment warm and cold/mixed p95 against 5 s and 8 s and end-to-end visible delivery separately. No production expansion or M3 start follows from these checks.

### M2 arbitration follow-up

2026-12-29 · Owner requested dependency-specific review under [05 §§3–4, 7](05-ORCHESTRATION.md). **PASS in synthetic scope** for OR19, KM11, T02, T03 and T36. The previous head comparison discarded an earlier concern on any send. The writer now suspends the display of pending advice while preserving the original private candidate. The latest A02 task checks the intervening conversation for each recent prior turn without seeing private coaching or presentation status. The `assessment.v3` contract requires exact prior and current evidence. Unresolved support can resume under its original token and deadline. Resolved support is retired, uncertain or incomplete context stays withheld. An empty media upload has no new authored text. A withdrawal restricts previous advice. Edited or deleted sources fail the source check. [Regression](../../tests/intelligence/risk.mjs) exercised unresolved, repaired and uncertain outcomes in both worker orders, same-device resume, cross-device exclusion and original event accounting. Live contextual judgment remains open under RI05.

## M3 · Knowledge and learning foundation

D03/D05. A12, RI02–RI04, RI08, RI10. Learning must leave room for novelty.

Requires M1. Can proceed independently of ongoing M2 UI work while preserving M2 context. Gate **T10–T15, T17–T18, T25, T28–T29, T31–T32**. [03 §§2–10](03-KNOWLEDGE-MODEL.md).

| ID | Type | Status | Outcome and acceptance | Evidence |
|---|---|---|---|---|
| M3.1 | E | 🟡 | Build scoped K01–K08 projections and evidence/claim lifecycle with provenance, uncertainty, time and tentative legacy classification. Validate A12 proposals through E07/E02. | **Intent:** learn only from permitted sources. **Exists:** scoped partitions, A12 v2 through the real serialized adapter and independent queue, evidence references, control operations, projections and legacy exclusion. **Remains:** user-facing review, deeper lifecycle coverage and regression. |
| M3.2 | D | 🟡 | Verify no trait from one acceptance, duplicate, decline or generated premise. Corrections, contested evidence, deletion and revoked exports change actual retrieval and pending work. | **Intent:** corrections and withdrawal prevail. **Exists:** emulator confirmed temporary exceptions, contest, deletion, mid-call revocation and no resurrection. **Remains:** review path and regression on additional evidence sources. |
| M3.3 | E | 🟡 | Add authorized semantic reservations, separate confirmed presentation and outcome records, expiry and atomic deduplication. | **Intent:** coordinate delivery without learning from generation. **Exists:** atomic cross-feature contention, expired unseen dispatch, confirmed display and idempotent subsequent effects verified locally. **Remains:** longitudinal context and pending invalidation checks. |
| M3.4 | D | 🟡 | Replay empty, sparse, rich and feedback-loop histories. Twin-world private sentinels must leave shared inputs, selection and dedupe unaffected. | **Intent:** preserve choice and privacy across histories. **Exists:** cold start and an actual shared request identical across changed private records and a private presentation. **Remains:** long histories, richer feasibility and model-dependent review. |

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
