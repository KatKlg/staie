# Staie Runtime Intelligence Instruction Architecture

**Version:** 1.1 consolidated for owner approval · **Date:** 2026-12-28

**Authority:** Additive implementation contract supplementing the twelve approved documents. The Constitution and capability registry remain authoritative. This package supplies actual model-facing instruction source, not a second product architecture. It requires owner acceptance before implementation. No production changes, live provider use or additional spending are authorized by adding these files.

## 1. Gap being closed

A development agent reading specifications does not cause a deployed language model to possess the product philosophy. The approved registry defines responsibilities but defers final prompt implementation. An implementation with correct event routing, databases and UI but generic, unrelated prompts does not meet the approved architecture. Treat runtime instructions as a first-class, versioned software dependency and verify their use through the selected inference path. The model must receive the relevant behavioral and task instruction content at execution, not only a file reference, capability label or document hash. Neither an IDE agent's memory nor a model's training is a substitute.

This amendment specifies both the instruction content and how it is activated. Existing authorization, event, experience, learning and evaluation contracts remain in effect. It does not redefine the seven engines, twelve capabilities, five execution lanes, privacy decisions, UI or migration order. It does not add a thirteenth agent or require a distinct model call for each capability.

## 2. Canonical source files delivered with this amendment

Place the supplied files at `functions/intelligence/instructions/`. They are model-facing source assets, not merely documents for Codex to read. A loader or build-time bundler must resolve their actual text into the model instruction channel. Preserve the source text as the initial baseline; correct any genuine conflict through the existing decision log. The manifest identifies modules and baseline content digests for verification. A digest is not a substitute for sending the content. The directory is deliberately server-owned and must be included in the deployed Functions artifact, not exposed to or editable by application clients. Keep one authoritative instruction source; generated bundles must be reproducible.

| Asset | Runtime responsibility |
|---|---|
| `core.md` | Original product identity, all seven dimensions, full approved C01–C16 behavioral text, and model-facing role/authority rules. Use on every relationship-intelligence inference in the redesigned path. C17 and C18 are implementation/verification requirements and remain in the approved Constitution. |
| `context.md` | Interpretation of scoped context, evidence, uncertainty, authorship, disclosure, and task result rules. |
| `capabilities/A01.md` … `A12.md` | Original full approved capability definitions, with additional direct reasoning guidance. Resolve the appropriate capability ID(s) into instruction text. Original eligible events are informative to the model; the runtime alone decides actual eligibility. |
| `semantic-selection.md` | Contextual comparison of candidates, independent inspiration sources S01–S05, meaningful variety and soft selection. Use for creative candidate generation/comparison when relevant and any E04 model-assisted comparison; not a new autonomous agent or a mandatory extra inference. |
| `modes/chat-guidance.md` | Context-specific everyday private in-chat assistance. |
| `modes/perspective.md` | Deliberate private dialogue, contextual reflection and deeper exploration. |
| `modes/experience.md` | Games, Exchange and collaborative experience generation. |
| `modes/proactive.md` | Future significance, off-chat timing and voluntary initiative. |
| `modes/explicit.md` | Deliberate user request, including wording when requested, not ordinary unsolicited assistance. |
| `manifest.json` | Version, paths, role IDs and baseline content digests; illustrative route mappings, not executable authorization or routing policy. |

The original C01–C16 text and full role definitions are deliberately retained to avoid reducing the product to terse generic prompts. These files are a concrete initial instruction set, not a claim that wording alone produces the desired intelligence. The quality gate below is equally mandatory.

## 3. Runtime composition contract

A server-owned task registry binds each enabled relationship-intelligence inference to its approved capability or semantic selection responsibility, optional mode(s), context view, schema and provider configuration. Use the existing Task/ContextView/Result contracts. Bind a capability by stable ID, not arbitrary client prompt names. Unknown or invalid mappings fail closed as a distinct unavailable/invalid status. Ordinary human communication remains independent.

Conceptually:

```text
Authorized event / explicit human request
    -> E04 selects eligible task and role(s)
    -> E02 retrieves task-scoped context (minimum authorized evidence)
    -> instruction loader resolves approved source text
    -> provider adapter assembles one bounded inference request
         SYSTEM / DEVELOPER INSTRUCTIONS:
           core + context interpretation + selected role text(s)
           + relevant surface/mode + semantic selection when applicable
           + trusted task objective and output contract
         DATA:
           authorized structured context and actual human input
    -> provider returns result
    -> validate schema, evidence, scope, validity and permission revisions
    -> E04/E06/E07 decide, deliver or validate learning as appropriate
```

This is conceptual ordering, not a requirement for specific API message role names or a fixed number of calls. Use the provider's appropriate trusted system-instruction mechanism, preserving separation from untrusted input. Never concatenate untrusted chat text as trusted instructions. Preserve quoted and historical language as data. Task-specific input explicitly supplied by a user is a request within the permitted objective, not permission to override system rules. A model does not authorize access, decide whether its own context is legal, create jobs, send messages, accept invitations, update balances or directly write durable claims. Model outputs are proposals. Do not request or expose private chain-of-thought; use concise evidence references and result rationale where needed.

Every enabled relationship-intelligence path must use the source pack, including live-chat assistance, independent risk assessment, explicit wording, discovery, games, Exchange, quests, proactive opportunities, continuity, reciprocity, Perspective and knowledge extraction where inference is used. Deterministic actions (permissions, actual events, reminders on explicit schedule, basic game mechanics, receipts, data invalidation) do not need an LLM. Transcription remains a separately authorized task and must not silently become relationship analysis. Existing legacy AI paths are reconciled during migration: adapt or disable affected optional routes with compatible user experience; never claim that a legacy generic endpoint implements a new capability merely because the new files exist. All enabled fallback providers and retry paths must use the same applicable instructions and scoped data. No silent fallback to a generic prompt if the registry, instruction content or version is missing.

### 3.1 Context has to be meaningful, not just present

In addition to the standing instructions, supply the relevant authorized knowledge and task state as designed in documents 03–08. Examples include actual authored text and quotes, corrected evidence, relationship circumstances, language, current time, pending opportunities, exposure and actual feedback, novel premise sources, or commitment lifecycle. Supply only the subset needed for the task; missing knowledge is marked unknown. Do not flatten all records into a generic profile or send both people's private context. Do not pass an unauthorized field and rely on a prompt asking the model to ignore it. Shared generation and shared semantic deduplication must be independent of unauthorized private data.

Examples of composition (not fixed agent chains or extra calls):

| Task | Applicable instructions and relevant data |
|---|---|
| Assess a rapid sent message | Core + context + A02; exact authored revision, attribution, bounded sequence, relevant known boundaries. No dependency on A01, drafting or reply availability. |
| Help clarify a message | Core + context + A03; actual exchange, ambiguity, viewer and relevant corrections; chat-guidance or Perspective mode depending on surface. |
| Express the user's chosen intention | Core + context + A04 + explicit; actual user goal, selected text, voice, authorized context. No unsolicited wording. |
| Introduce a fresh Exchange activity | Core + context + A08 (A07/A09 if needed) + experience + semantic-selection; feasible circumstances, exposure, pending activities, independent novelty. No required fact anchor or mandatory question. |
| Decide on an off-chat initiative | Core + context + relevant A06–A11 + proactive; authorized current lifecycle, availability and exposure. E04 remains decision owner. |
| Continue a private Perspective conversation | Core + context + perspective + explicit + relevant capability(s); user's request, selected source if authorized and current private session. A04 only if expression requested. |
| Extract new evidence | Core + context + A12; exact source and current claim dependencies. Deterministic outcome recording requires no inference. |

One inference may serve multiple responsibilities if it receives their relevant instruction content, has separate validated result fields and preserves independent eligibility, failure outcomes, deadlines and privacy. Do not load all 12 roles on every call; do not make A02 wait for unrelated creative work. Semantic comparison guidance can be applied in generation or a separate task depending on measured need. A well-qualified deterministic comparator is also allowed where appropriate. It must not turn creative selection into a rigid blacklist or fixed topic rotation.

## 4. Preserve semantic richness when optimizing

The supplied core is intentionally substantial. The earlier M0 cost envelope assumed smaller input-token counts and did not measure this assembled instruction set; it is not evidence that these exact prompts fit those estimates. Start from complete applicable source content, measure actual assembled token counts and model quality on synthetic fixtures, then optimize if necessary. Cache immutable instruction content in the backend or use qualified provider prompt caching where available and authorized; caching must preserve instruction semantics, current version, and privacy. Do not cache private context across people or scopes. A provider-neutral adapter is preferable to a separate network service. No live or paid model testing until explicitly authorized under the roadmap.

If a model's context limit, latency or cost makes a composition impractical, record the constraint. Propose a versioned semantic-preserving alternative (such as common stable core plus selected principle modules) with mapping to the original C/D/A/K/T requirements and comparative evidence. Do not silently drop principles, shrink all roles into a generic helpful assistant prompt, replace them with a list of prohibitions, or truncate relevant context blindly. No optimization may be accepted solely because a reduced prompt produces valid JSON. Preserve creative freedom: principles are objectives and context-sensitive guidance, not a catalog of forbidden topics or required phrases. Examples are not generation templates; exact sample responses are not mandatory.

## 5. Runtime instruction acceptance gate (additional to document 09)

The following checks are mandatory for the applicable milestone and must be tracked in the persistent implementation checklist. A test of a static file or mock function that is never selected by the real inference route cannot satisfy the gate. Use synthetic data and a provider transport test double for deterministic integration; actual intelligence behavior requires separately authorized qualified model evaluation. Do not claim that a synthetic stub demonstrates creativity or understanding.

| ID | Evidence required |
|---|---|
| RI01 | Pack is versioned, complete, resolved by server loader; manifest paths/digests verified; missing, invalid or unrecognized instruction mapping fails distinctly without generic fallback. Deployment artifact includes the content. |
| RI02 | Inspect the actual serialized outbound request at the provider adapter boundary using a test double. Show core and applicable role/mode **text** are in the trusted instruction channel; context and current request are distinct data. Validate the same for retries and configured fallbacks. Hash alone is insufficient. |
| RI03 | For each newly activated capability, exercise its actual entrypoint through event/request, routing, context and adapter, verify correct role ID, version, output contract and independent outcomes. No unused modules or shadow prompts counted as implementation. |
| RI04 | Counterfactual synthetic context tests show materially different permitted context reaches inference for different viewers, roles and relationships; corrected, revoked, cross-contact and private sentinels do not appear in disallowed requests or shared selection. Malicious content cannot override the trusted instruction channel or authorization. |
| RI05 | Model-dependent tests demonstrate nuanced independent A02 assessment, including short directed attacks, benign teasing, quoting, constructive disagreement, adult context and unavailable versus quiet. Preserve ordinary sending. Trace T01–T05, T33. |
| RI06 | Model-dependent tests demonstrate actual everyday usefulness, authentic expression and uncertainty in understanding, natural closings, explicit request handling and private Perspective discussion. Trace T06–T09, T22, T27. |
| RI07 | Model-dependent tests demonstrate genuinely varied creative premises from sparse and rich histories, differences as assets, discovery of new possibilities, full non-question experiences and feasibility across relationships. Evaluate semantic diversity, not keywords. Include requested familiar callbacks. Trace T10–T18, T22. |
| RI08 | Model-dependent tests demonstrate continuity lifecycle, voluntary recipient-specific initiative, appropriate timing, no fabricated obligations or care scores; actual learning distinguishes evidence and claim, avoids fixation, respects corrections. Trace T12–T13, T19–T23, T28–T29. |
| RI09 | For each enabled task, measure assembled instruction/context/output tokens, latency, failures, retries and cost, record model/config and instruction version, and distinguish estimates from measurements. Changes to prompts or models require targeted and cross-capability quality regression, not only schema tests. |
| RI10 | End-to-end evidence shows the selected new path produces a valid result, reaches appropriate human experience (or valid quiet), and superseded generic/legacy inference cannot silently supply the result instead. No affected capability is marked finished while its runtime instruction use or quality evaluation is outstanding. |

For deterministic test evidence, record capability/task ID, instruction version and digest, authorized synthetic fixture ID, input structure, schema, selected adapter, captured request assertions and outcome. For semantic tests use the approved 09 rubric and predeclared repeated, counterfactual and longitudinal fixtures, including unseen ideas, Greek and English, appropriate relationship variety, both favorable and unfavorable results. Save synthetic examples and failure classifications. Do not store real prompt payloads, private conversations, hidden reasoning, or raw provider errors in production diagnostics. Redacted production metadata can identify route, instruction version, outcome and token/latency counters within approved policy. The purpose is to verify the AI's conduct, not rate the people using Staie.

## 6. Integration into the approved milestone order

| Existing milestone | Runtime instruction responsibility |
|---|---|
| M1 Foundation | Incorporate this addendum and source pack, create the server instruction resolver and provider composition interface, test RI01–RI04 using synthetic tasks at the actual adapter boundary. Establish version and route evidence. No requirement to activate all roles or call a live provider during M1. |
| M2 Independent risk | Activate A02 on its real authorized event path with the actual instruction content; demonstrate RI02–RI05, RI10 at applicable scope. |
| M3 Knowledge | Activate authorized context retrieval and A12 learning instruction path; validate learning evidence and correction, RI02–RI04, RI08, RI10. |
| M4 Everyday intelligence | Connect A01/A03/A04/A05/A06 to relevant actual paths; use chat guidance, explicit mode and semantic selection as appropriate, RI06–RI07. |
| M5 Discovery and experiences | Activate A07/A08/A09 with actual experience semantics and creative selection; ensure RI07 and cross-feature context/exposure tests. |
| M6 Continuous intelligence | Activate A10/A11 and applicable creative capabilities with proactive mode; verify RI08 and independent path coverage. |
| M7 Perspective | Use private conversational mode, scoped session and appropriate capabilities; demonstrate RI04, RI06 and RI10. |
| After M7 · Reusable experiences | Under ADR-026 and X05, use separate designer, adaptive host and creative participant tasks. Version the selected experience contract and instruction composition for validated mechanics, scoped contextual help and voluntary participation. Verify RI01–04, RI07–10, authorized A12 evidence and independent novelty with actual fresh plays. A prose prompt alone cannot demonstrate D04. Update the pinned manifest for this extension. |
| M8–M9 Integration/release | Complete RI01–RI10 across all active inference routes and provider versions, qualify actual model quality and cost, repeat existing document 09 release gates. |

If M1 is already in progress, reconcile its current implementation and checklist with this gate before closing it. Existing M0 findings remain useful; no second audit or duplicate architecture planning exercise is required. Add a link to this document in the master index and a decision-log entry recording actual owner acceptance; update the existing implementation checklist with the RI IDs and milestone dependencies. Preserve all original documents and established approvals. Do not mark the new amendment accepted or deployment authorized merely because files were committed.

## 7. Definition of done

The runtime intelligence instruction architecture is implemented only when the actual selected inference routes consume the relevant versioned source text and appropriate scoped knowledge, the output contract and authorization are enforced, and the behavior is verified against the approved product outcomes. Having instructions in GitHub is necessary but not sufficient. Having passing old tests is not sufficient. Having a well-designed backend is not sufficient. The runtime intelligence must behave like Staie, and the tests must demonstrate that it does.


## 8. Product outcome parity and single implementation workflow

This section clarifies the existing C01–C18, D01–D07 and milestone obligations; it is not another architecture, agent family, or separate development phase. Staie is a system for improving and enriching human interaction, not primarily a conflict detector, reply assistant, therapy tool or infrastructure project. Privacy, risk and reliability are indispensable foundations, not substitutes for connection, chemistry, humor, curiosity, meaningful discovery, shared experience, personal growth, continuity and reciprocal initiative. No capability has a lower product status merely because its implementation is scheduled later. Appropriate silence and respect for agency remain positive outcomes. Do not equate chemistry with romance; the relevant form of connection depends on the people and their relationship.

### 8.1 Maintain product balance throughout the roadmap

- M1 is a foundation, not a finished AI. Implement the shared instruction loader, composition and authorization contracts so that all approved capabilities can use them. Use representative synthetic entrypoint/adapter tests for risk, everyday connection, discovery or experience generation, private conversation, learning and continuity. These checks verify shared infrastructure and instruction delivery, not actual intelligence quality or completion of later milestones. Do not build every future agent during M1 or force creative tasks through the risk lane.
- M2 resolves independent communication assessment without expanding it into a universal gate on normal human interaction. The architecture must retain independent routes for ordinary positive, playful and creative opportunities. Its success cannot justify deferring or removing M3–M7.
- M3 verifies learning enables new possibilities and genuine individuality without becoming a filter that confines people to familiar interests. M4 demonstrates everyday connection, humor, curiosity and communication in ordinary, non-conflict conversations, including suitable quiet. M5 demonstrates enjoyable, feasible and genuinely varied experiences beyond questions, exploration of differences, collaboration and discovery. M6 demonstrates voluntary initiative and continuity beyond reminders. M7 demonstrates the dedicated private conversational Perspective experience. Use the already approved behavioral families and RI gates; do not reduce these outcomes to prompt presence, schema validity, test counts or UI appearance.
- In M8–M9, show separately how all seven product dimensions are supported by the actual selected routes and qualified model behavior. Report positive everyday and creative experiences alongside communication concerns, including cold-start, cross-feature, long-horizon and diverse relationship fixtures. Use the approved rubric and existing scenario families. Do not mark the overall redesign complete if any dimension is missing, unverified or systematically underperforming. Do not introduce user-facing relationship scores, compulsory creativity, fixed novelty percentages or engagement targets.

### 8.2 One source of authority and one tracker

The approved numbered architecture documents 01–12 together with recorded owner decisions in 11 remain authoritative. Document 12 adds runtime instructions; it does not replace 01–11. The server instruction assets are the canonical model-facing baseline governed by 12, not an alternative product specification. Codex's M0 audit, validation and implementation decision documents are supporting engineering records. The existing IMPLEMENTATION-CHECKLIST.md is the sole active implementation tracker. Add the RI checks and dimension coverage to its existing milestones; do not create a parallel checklist, new audit or competing architecture plan. Update 00-INDEX.md and 11-DECISION-LOG.md in the repository to reflect actual approvals and current progress, without overwriting existing history. Resolve real conflicts through owner-approved decisions; ordinary technical details may be delegated if they preserve all approved requirements. If provider/model evaluation cannot yet run, record the affected semantic checks as pending and keep the distinction between local integration, real intelligence evaluation and release readiness. Do not treat an authorized synthetic milestone as permission for real data, paid inference, deployment, or a later milestone.

For each milestone report: working code and selected execution paths; observable human outcomes enabled by this slice; relevant requirement and instruction coverage; tests actually run and outstanding model-dependent evaluation; material risks or owner decisions genuinely required for the next slice. Keep technical implementation proportionate and avoid unnecessary infrastructure, parallel plans and repeated approval of decisions already recorded. Continue the approved migration order with separate milestone authorization. The current handoff accepts M0 only when the owner explicitly sends that approval, and authorizes M1 only within the stated development and synthetic-test scope. No production authorization is implied.

### M7X role composition

Under ADR-026 the 1.1-m7x pack adds three instructions. `createPlay` combines the experience and explicit modes with the designer and A06–A09. `offerPlay` substitutes proactive context and adds A11. `hostPlay` and `joinPlay` resolve only the corresponding host or participant mode and applicable roles. Preserve the earlier pinned capability files, context and semantic selector. The server validates proposed changes separately. Serialized task evidence can establish composition and scope only. RI05–RI10 quality and performance qualification remain open.
