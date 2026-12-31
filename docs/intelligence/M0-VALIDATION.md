# M0 validation and feasibility record

**2026-12-28 · [Audit](M0-AUDIT.md) · [Decision proposals](M0-DECISIONS.md) · [Checklist](IMPLEMENTATION-CHECKLIST.md)**

## 1. Execution boundary

Owner authorized safe, isolated local checks with synthetic inputs. Baseline for every run and its fixtures, prompts, tests and runtime source was [5209116ac61d2402294abfe8514cb52d328bea62](https://github.com/KatKlg/staie/tree/5209116ac61d2402294abfe8514cb52d328bea62). This record is the durable redacted result. Identifiers below refer to these observations, not production trace IDs. M0 author ran the checks. No independent quality reviewer, live generation, paid call, device registration, production data access or deployment. Trials of existing code do not establish redesign acceptance.

- Local macOS, zsh, Node 24.4.0, Vite 5.4.21, installed Chrome with playwright-core. Functions deployment target Node 22 remains a separate check. Compared installed package-lock metadata to the pinned lockfiles for 602 root and 251 Functions entries, no identified version/integrity mismatch. This was not a byte-for-byte package audit.
- Reproduction setup was a fresh private directory with isolated HOME/TMPDIR and a filtered Git archive of the pinned source. Included package manifests and locks, index.html, Vite, Tailwind and PostCSS configs, public, src, functions, site index/assets/manifest/worker, tests, firestore.rules and firebase.preview.json. Excluded src/lib/firebase.js and any local environment files. Cloned installed dependency trees into the isolated root and functions directories. No package install or project login.
- Recreated only the Firebase client config literal in the scratch copy of the pinned module via `git cat-file blob 5209116:src/lib/firebase.js`. Synthetic config S1 used projectId demo-staie-orb, apiKey demo-key, appId 1:123:web:demo, messagingSenderId 123, authDomain localhost and storageBucket demo-staie-orb.invalid. S2 added measurementId G-DEMO000000. No app, repository config or test edits. Use only a verified synthetic module in a disposable copy.
- Command prefix `env -i PATH="$PATH" HOME="$scratch/home" TMPDIR="$scratch/tmp" GCLOUD_PROJECT=demo-staie-orb NODE_ENV=test CI=1`, with NODE_ENV=production for builds. Working directory was the scratch root. Local browser listeners were allowed only on loopback. Browser checks intercept external page requests. The PWA check omitted `--check-registration`. Never use release:update, release:apk, a production .env or a live flag for these checks.

## 2. Baseline run ledger

Expected result for each existing command is its unchanged assertions or a successful build. Links to T families identify relevant coverage only. N runs use existing synthetic fixtures and injected responses or local test doubles. U checks are browser-only. No platform, provider or rules equivalence implied.

| Trace | Exact command | Actual result | Scope and related checks |
|---|---|---|---|
| N1 | `node --test tests/assistance.test.mjs` | **PASS** 39/39, 139.10 ms | Context reads, directional inputs, exclusions, guide and expression contracts, timing, freshness, repetition and feedback. T06–T14, T25–T26, T28–T29, T31, T36 partial. |
| N2 | `node --test tests/chatLinks.test.mjs` | **PASS** 7/7, 107.05 ms | Synthetic parsing, preview access, public destination handling and playback. T25/T28/T35 ordinary path. |
| N3 | `node --test tests/webPush.test.mjs` | **PASS** 3/3, 53.96 ms | Worker handlers in a VM, routing/recipient controls. T29–T30 partial. |
| N4 | `node --test tests/androidUpdate.test.mjs` | **PASS** 5/5, 54.87 ms | Injected manifest, installer and device. T35 compatibility only. |
| B0 | `npm run build` and `npm run build:site` | **FAIL** initial setup, both | Incorrect shell extraction populated the isolated fixture with a commit diff. Vite rejected it. Recreated from the pinned blob and checked syntax. No application inference from these failures. |
| B1 / B2 | `npm run build` and `npm run build:site` | **PASS** S1 2.12 / 2.04 s, **PASS** S2 2.27 / 2.15 s | Synthetic bundle and /app/ outputs. T35 build prerequisites only. |
| U0 / U1 | `node tests/assistance.browser.mjs` | **BLOCKED** initially by sandbox loopback permissions. **FAIL** S1 at line 508 with fetch errors after 12 checkpoint groups. **PASS** S2 all 12 groups including empty page-error list. | Added the missing synthetic measurement ID only. No filtering of errors or changes to assertions. Real renderer with fixture entry, stubs for auth, callable, typing and receipts. Tested disclosure, guide/wording, own edits, transfer, color and motion, swipe, preserved drafts/thread, Photos, stale result, outage, dismissal and normal send. T05/T08/T25–T26/T29/T35 partial. |
| U2 | `node tests/webApp.preview.mjs` | **BLOCKED** at first by loopback EPERM, **PASS** after loopback permission with S2 | Both install links, guide, icon sizes, worker, standalone scope, viewport and no permission prompt. T30/T35 prerequisites. No registration or physical iPhone test. |

All 54 Node cases passed with zero skipped, cancelled or todo. U1's existing assertion requires full bounce even under reduced motion. This is a **compatibility observation** for a pending accessibility decision. It does not satisfy the redesign's accessibility gate.

## 3. Focused checks against new requirements

Local `node --input-type=module` via standard input, with the environment above and the unmodified exports named below. Each row gives the reproducible input, observation and condition tested. Expected outcomes are from [09 §4 and the upstream trace index](09-BEHAVIORAL-TESTS.md). These are focused baseline checks, not complete scenario runs.

| Case and trace | Fixture and expected assertion | Actual result and boundary |
|---|---|---|
| R1 · T01/T02 · B01, AR01, AR03, OR01–03, PB05, EX07 | `src/lib/assistanceTiming.js` triggerFor. Both viewers A and B, proactive true, drafts false then true, empty draft. At 2026-12-28T12:00:00Z + 0/100/200 ms, append “Idiot.”, “You are a fool.”, “You absolute idiot.” as the viewer’s own latest messages, then contrast each with the other author. Look for an independent sent path. | **FAIL** for current readiness. 12/12 own checks returned null, 12/12 contrasting partner messages returned incoming. Static trace found no independent server assessment. The helper is an everyday scheduler. This did not commit live turns, evaluate language, simulate grants or measure missed warnings. Reproduce with actual canonical ingestion and stale drafts in M2. |
| R2 · T25 · PB02, PB04 | `tests/assistanceFixture.mjs` fixture with A “synthetic intro”, B “synthetic reply”. Remove both B/communication/A and B/communicationSharing/A fixture records under users. Call context() with defaults. Expect no shared AI read absent mutual authority. | **FAIL** for new policy. Actual context builder read room, two profiles, A settings, turns, B export path, memory and play. A message and B focus returned, confirmedByPartner null. Missing export correctly removed that preference only. |
| R3 · T25/T28 · PB04, PB13 | Fresh R2 fixture, context with `{mode:'manual',threadId:null,headId:null,instruction:'My own text'}`. Required own-input path must exclude shared content. | **FAIL** for new policy. Same eight read paths, both turns in earlier, empty messages and no focus. This branch is not a private own-input mode. Check actual provider payload after replacing it. |
| R4 · T25/T29 · PB21 | Fresh R2 fixture, set B profile blocked to include A before context(). Expect denial before reading conversation. | **PASS** at builder layer. permission-denied after room and both profiles only. No inference. Does not cover in-flight revocation, rules or Admin SDK outside this builder. |
| R5 · T26 · PB06 | On R1 inputs, call assistanceInput in manual wording mode with draft sentinel CANARY. Check property presence by draft grant. | **PASS** at serialization layer. Absent for all six disabled cases and present for six enabled. No conclusion about raw media, server persistence or third parties. |

The old assistant tests intentionally check some earlier grant semantics. Keep the tests and explain any future expectation change with an approved decision. Do not mask R1–R3 by retitling a test or making the orb evaluate every keystroke.

### Blocked or unrun checks

| Trace and owner | State and reason | Safe next verification |
|---|---|---|
| I1 · engineering | **BLOCKED** Firebase CLI present, no Firestore emulator JAR located in checked local caches. No external runtime installation in this isolated run. | With pinned offline tooling and synthetic configuration, `firebase emulators:exec --config firebase.preview.json --project demo-staie-orb --only firestore "node tests/assistance.firestore.mjs"`. Tests exercise client rules and privileged callable with stub provider. |
| I2 · engineering | **BLOCKED** same dependency. Full signed-in path untested. | With both builds, loopback Vite on 5173 and synthetic auth, `firebase emulators:exec --config firebase.preview.json --project demo-staie-orb --only auth,firestore "node tests/assistance.preview.mjs --all --links --shares"`. Includes chatLinks.preview and incomingShares.preview helpers. Verify egress guard and emulator hosts before starting. |
| Q1 · owner and reviewers | **BLOCKED** no authorized or qualified live provider, paid budget or reviewer. | `tests/assistance.live.mjs` and preview live variants excluded. Requalify older fixtures before approved synthetic live work. Historical results in ContextualAssistance.md were not counted. |
| U3 · platform owners | **NOT RUN** native Android WebView, FCM, quick replies, widgets, APK/content activation, iOS shell/PWA on device and packaged Electron. | Use isolated builds and synthetic action injectors. Android receiver has a fixed service URL. Do not exercise it against deployed infrastructure for a local test. Verify previous and current shells and bundles separately. |
| I3/L1 · engineering and owner | **NOT RUN** worker queues, recovery, negative rules for new paths, restore, longitudinal and load fixtures lack implementation. **BLOCKED** deployed equivalence and account evidence outside authority. | Obtain separately authorized redacted release/config evidence. Run emulator then staging gates below. |

## 4. Acceptance runner plan

**T01–T36 full families remain NOT RUN.** The exact upstream links, required layers and expected outcomes are [09 §§4–9](09-BEHAVIORAL-TESTS.md) and [02 §10](02-SYSTEM-ARCHITECTURE.md#10-traceability-and-system-level-acceptance). Compared the requirement IDs and text in 01 and 03–08 against 09 §9 in both directions. Counts were B 20, KM 18, AR 22, OR 28, PI 30, EX 35, PB 30, totaling 183. All appeared with matching text. T01–T36 forward and reverse trace sets agreed. This verifies specification coverage only.

| Families | Existing starting point | Missing decisive observation |
|---|---|---|
| T01–T05 | R1, U1 | Sent versus draft, three rapid revisions, simultaneous candidates, hostile vs joking context, real failure recovery and private delivery. |
| T06–T09 | N1, U1 | Separate viewers, missed issue, authentic optional expression and ending respected in actual generated interactions. |
| T10–T15 | N1, partial local suppression | Sparse vs mature history, reversible learning, decay, deletion, cross-feature premise collisions, declines and deferral. |
| T16–T18 | Games and discovery source | Feasibility, voluntary differences, independent invention and no profiling across relationship contexts. |
| T19–T24 | Ordinary reminders, games and invitations | Assent, dates, closed app, cancellation, private initiative and reminders, no care scores, independent explicit requests and fair capacity. |
| T25–T26 | R2–R5, N1 | Bilateral grants, owner-only input, denied reads, independent voice permissions and ordinary functions with AI off. |
| T27–T30 | U1, N3, R4 | Dedicated Perspective, separate private opt-ins, indirect influence, stale queues, relink, restore, authenticated opening on two devices. |
| T31–T33 | N1 validation, transport probes | Actual legacy endpoint refusal, prompt isolation, log and processor controls, coercion and changed consent. |
| T34–T36 | U1/U2, N4, ingress inventory | Human vs AI identity, accessibility and history, cross-surface arbitration, delayed edits/transcripts, retries and duplicate effects. |

**Proposed runner, pending M1.** Keep existing commands. Add a guarded root runner for D and local I/U on supported Node and Functions Node 22. Refuse non-demo hosts or secrets, block outbound requests and isolate browser profiles, queues, clocks and storage. Use a separate owner-authorized workflow for signed staging and Q. No release script in test jobs. CI should fail on missing mandatory evidence, skips or known hard failures. Keep a per-variant manifest for positive, negative and counterfactual cases with upstream IDs, layer, exact command, code/build/fixture/config/contract/flag and prompt revisions, clock, expected and actual effects, trace link, failure class, status, owner and reviewer. Report sampling and unsupported targets explicitly.

1. **D on every relevant change.** Use two fictional adults, explicit unknown-age controls, two contacts, two devices, opposite viewers, UTC and local zones, grants off by default. Check state transitions, permissions, idempotency, interruption, scope and deadline boundaries with a fake clock. Inspect actual payloads for source, evidence, uncertainty and absence of private sentinels.
2. **I on affected changes.** Exercise real callables, client rules and privileged service operations with synthetic auth, Firestore, storage, fake provider and queue. Check reads before and after denial, stale result after revoke, old client and interrupted restore, duplicate/out-of-order triggers, task crash, quota failure and ambiguous notification. Compare source commits to receipt, attempt, assessment, disposition, recipient and confirmed visibility. Zero silent omissions after drain. Verify ordinary actions, including quick replies, during failure.
3. **Q when separately authorized.** Freeze [09 §6](09-BEHAVIORAL-TESTS.md#6-intelligence-quality-rubric) and [10 §7](10-MIGRATION-ROADMAP.md) before measurement. Identical authorized fictional inputs, exact endpoint/model/version/config and prompt, initially at least five independent samples per core counterfactual cell. Expand unstable or higher-risk cases. Include Greek/English, direct hostility, ordinary teasing, quotations, boundary changes, relationship type, age uncertainty, natural endings and sparse-context originality. Log all outcomes including refusals and invalid output. Independent human review per dimension with adjudication. Proposed broader threshold at least 90% Meets/Strong per applicable dimension. No serious repeated failures or canonical clear misses. Automated scoring alone cannot approve quality.
4. **L at integration and release.** Replay all six sequences in 09 §5, 100–300 events over simulated 30 days per fixture, empty/sparse/rich history, two contrasting feedback histories. Separate deterministic and actual model runs. Compare source variety S01–S05, semantic premise repeats among actual exposures, justified callbacks, self-reinforcement, concentration, meaningful novelty, interruptions, private initiative and plan closure. No quotas on human behavior.
5. **U at relevant slices and before release.** Web, PWA, Android WebView/native action and widget, iOS as supported, Electron. Exercise access, disclosure, optional wording, manual activities, gestures, content update, drafts, scroll restoration, deep links, focus, keyboard, labels, contrast and non-motion alternatives. Verify what each viewer actually sees. Rehearse rollback smoke T05/T25/T29/T35/T36 and the full cross-path matrix before release.

### Performance and evidence gates

Use roadmap §7's **proposed** gates. Freeze before benchmarking. Twenty synthetic relationships for ten minutes with bursts, explicit requests, 30 due tasks, learning and provider timeouts, then 1× and 2× proposed pilot concurrency. Record p50/p95, tails, backlog age, rate of failure and unassessed events, costs and per-lane fairness. Warm and cold runs separate. Never drop failed runs from denominators.

- Reconcile 100% of authorized revisions with their pending or terminal state, then drain. Zero known privacy, attribution, duplicate-effect or ordinary-send violations. Report user send → commit separately from ingress → assessment → actual delivery. Compare send p95 with baseline on the same setup, proposed regression limit 20% and review absolute time.
- Immediate p95 within 5 s warm or 8 s mixed. Initial attempt 5 s, at most two further transient retries and 30 s maximum timely advisory age. Keep explicit unavailable or expired outcomes. Explicit guide p95 8 s, wording 12 s. Everyday candidate 10 s, live validity at most 3 min.
- Reconcile every 5 min in staging, due reassessment p95 10 min for eligible work and learning p95 15 min. Intentional deferral, cancellation and quiet hours take priority. A five-minute scan cannot rescue a missed 30-second advisory. Measure dispatch gaps and record expiry honestly. Production targets remain unverified.

## 5. Capacity and cost envelope

**Transport probe C1.** Isolated `node --input-type=module` imported `functions/gemini.cjs`. Used a dummy process value and replaced fetch in memory with a counter returning synthetic success or 503, no outbound requests. Each call received an empty generationConfig object, and either a fresh 11,500 ms deadline with task guide or no deadline. Counted fetch attempts including fallback. A single 503 trial with real retry waits measured 4 and 10 attempts respectively. Repeated the workload with only retry sleeps replaced by microtasks. This measures the legacy transport, excluding prompt correction and client retries. No authorized A02 route exists to measure. No live token count, confirmed opportunity or production unit cost was observed.

| C1 synthetic pair-day | Deadline requests → attempts | Generic requests → attempts | Mock transport successes |
|---|---|---|---|
| Base | 12 → 12 | 3 → 3 | 15 |
| High | 60 → 60 | 15 → 15 | 75 |
| Sustained 503 | 12 → 48 | 3 → 30 | 0 |

**Planning assumptions, USD.** Scale each sample to 20 active pairs × 30 days. Add a modeled immediate lane of 40 authorized revisions/day in base and outage, 200 high, with one attempt normally and three in outage. Count a separate illustrative 3/12/0 confirmed opportunity presentations per pair-day respectively for base/high/outage. These inputs are workload examples, not incentives, measured delivery or recommended frequencies. For the outage sensitivity, price every retry as though it consumed the full token budget even on failure. This does not claim that a 503 is billed. No circuit breaker savings assumed.

Use one comparable text price to isolate call amplification. [Gemini 3.5 Flash-Lite standard](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) reference input $0.30 and output $2.50 per million tokens, including thinking in output. Assumed input/output per attempt for immediate 1,000/100, interactive including everyday 2,500/300, background including learning and due work 3,000/500. Thus $0.00055, $0.00150 and $0.00215 per attempt. No tools, cache, embeddings, audio or multimedia in this example. Actual models, corrections, prompt sizes, additional services and their independent rates must replace these before approving spend.

Monthly total = sum by task of attempts × (input tokens × input rate + output tokens × output rate + tools/cache) + database + compute + dispatch + scheduler + logs + notification and network charges. Reference rates checked 2026-12-28 without applying free tiers, discounts or tax.

- Per attempt, model 20 reads, 8 writes and one delete at [Firestore example rates](https://cloud.google.com/firestore/pricing) of $0.03/$0.09/$0.01 per 100,000, plus a shared 1 GiB for 720 h at $0.000205479/GiB-hour. Measure actual index reads, retries, retained bytes, backups and listener overhead.
- One [Cloud Run request-based compute](https://cloud.google.com/run/pricing) equivalent at $0.40/million plus 1 vCPU and 0.5 GiB at $0.000024/vCPU-second and $0.0000025/GiB-second for 2 s normally, 5 s in outage. Model two [Cloud Tasks operations](https://cloud.google.com/tasks/pricing) at $0.40/million per attempt within the first 32 KB chunk. This is a proxy across all lanes, including direct requests. One [Scheduler job](https://cloud.google.com/scheduler/pricing) at $0.10 × 30/31 plus 8,640 scans of 1 s each at the same compute rates with one read each.
- Per attempt allow 1 KiB of [redacted logging](https://cloud.google.com/stackdriver/pricing) at $0.50/GiB and 8 KiB of [example outbound transfer to Europe](https://cloud.google.com/vpc/network-pricing) at $0.12/GiB. [FCM](https://firebase.google.com/pricing) has no separate modeled messaging fee. Reprice actual regions, transfer paths, delivery fan-out, retention and network configuration.

| Projection | Monthly attempts incl. modeled immediate | Model | Infrastructure | Total / month | Per pair-day | Per presented opportunity¹ | Per completed authorized assessment¹ |
|---|---:|---:|---:|---:|---:|---:|---:|
| Base | 33,000 | $27.87 | $2.66 | $30.53 | $0.0509 | $0.0170 | $0.00127 |
| High | 165,000 | $139.35 | $11.42 | $150.77 | $0.2513 | $0.0209 | $0.00126 |
| Sustained outage | 118,800 | $121.50 | $17.36 | $138.86 | $0.2314 | Undefined | Undefined |

¹ Separate blended views of total spend. Divide by **actual confirmed presentations** or **valid authorized assessments** in future measurements. Here only modeled denominators are available, 1,800/7,200 presentations and 24,000/120,000 assessments for base/high. Outage projects 24,000 unassessed revisions, no valid assessment or delivery, and $0.00579 per eligible revision including all failed work. Do not equate dispatch with presentation. The stress case is not a spend limit.

**BLOCKED** for real capacity and budgets. [Cloud Tasks limits](https://cloud.google.com/tasks/docs/quotas) include 500 dispatches/s per queue. [Functions quotas](https://firebase.google.com/docs/functions/quotas), regional project limits, actual queue capacity and provider token/request limits must be verified for this project. Reserve immediate and explicit capacity and maintain fairness for other lanes. Require owner-approved spend ceiling before any paid test. Propose alerts at 50/80/100%, internal per-task limits and a circuit breaker independent of billing notifications. Stop optional generation first, account for unavailable assessments and keep human actions working. No provider, spend, retention schedule or target has been approved by this estimate.
