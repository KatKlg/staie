# Staie Privacy, Consent and Boundaries

**Version:** 1.0 | **Status:** Approved by product owner | **Date:** 2026-12-28

**Authority:** Approved [Constitution](01-CONSTITUTION.md), [System Architecture](02-SYSTEM-ARCHITECTURE.md), [Knowledge Model](03-KNOWLEDGE-MODEL.md), [Agent Registry](04-AGENT-REGISTRY.md), [Orchestration](05-ORCHESTRATION.md), [Proactive Intelligence](06-PROACTIVE-INTELLIGENCE.md) and [Experience Architecture](07-EXPERIENCE-ARCHITECTURE.md). Technical reference: main `5209116ac61d2402294abfe8514cb52d328bea62`, previously statically reviewed; owner reports deployed. No fresh runtime or legal/compliance audit performed.

**Scope:** Product-level privacy and authorization contracts. This is not a legal opinion, a claim of end-to-end encryption, a final provider agreement, a physical schema, or authorization to deploy changes. The concrete privacy notice, jurisdictional requirements, age assurance, security controls, retention limits and provider compatibility must be verified before release.

## 1. Governing model

Staie is one coordinated intelligence system, not a single pool of unrestricted information. Its common infrastructure provides separately authorized views. A person should be able to explore their own thoughts with Staie without those thoughts becoming another person's context. Shared experience, AI learning, and private assistance are distinct activities; authorization for one is not authorization for the others.

- PB-I1. Access to a conversation as a human is not automatically consent to background AI processing or durable profiling. Ordinary messaging works with every AI permission disabled.
- PB-I2. The selected owner, contact, link generation, purpose, source, audience, processing permission and disclosure permission determine authority. A relationship type or model output cannot grant access.
- PB-I3. Private assistance belongs to its owner. No covert agent-to-agent sharing or negotiation on behalf of humans. No private assessment is delivered to the other person.
- PB-I4. Shared facts can remain shared without becoming agreed interpretations. A shared result may use only sources authorized for that audience. Derived records inherit restrictions; embeddings, summaries and fingerprints are not automatically anonymous.
- PB-I5. Collect only what improves an authorized human experience. Learning can be declined separately, and sensitive disclosures are not discovery targets.
- PB-I6. Hard access, consent and safety boundaries must be enforced; relevance, novelty and interruption remain contextual selection decisions, not growing prompt blacklists.
- PB-I7. Consent changes, correction and deletion are first-class control events. Missing authority fails closed for AI work, never for normal chat.
- PB-I8. Staie helps people make their own decisions. It must not diagnose, coerce reconciliation, impersonate, surveil, or advertise an absence of AI intervention as evidence of safety.

## 2. Scope and information-flow contract

| Scope | Examples | Permitted audience and limits |
|---|---|---|
| Owner-private, relationship-specific | Perspective dialogue, drafts, private corrections, coaching preferences, risk guidance, private exposure | Owner and narrowly authorized processing service. Not readable by contact or shared generator. |
| Relationship-shared | Sent messages, explicitly shared notes, revealed game answers, invitations and accepted plans | Current authorized participants; AI use requires the relevant permission. Authorship preserved. |
| Participant-provided export | A communication preference the owner chooses to share with this relationship | Only approved contact and stated purposes; revocable. Not a general private-profile export. |
| Owner-account | Account settings, language and explicitly entered self-profile | Owner only. Non-sensitive account defaults may be applied to own experience. No automatic import of other relationships. |
| Operational | Opaque event keys, permission revisions, delivery status, minimal error codes | Service roles strictly as needed; no participant-facing comparative telemetry. |

A data item may have one canonical source with several restricted references. Avoid copying chat history into an AI profile or duplicate persistent store. Keep source lineage and authorization dependencies. A private result cannot be made shared by removing the name or rewording it. Shared candidates cannot use private premise selection, embeddings, or even a private duplicate-match result that reveals a private topic to a contact. Private assistance may use authorized shared exposure plus the owner's own exposure. Shared experiences use shared exposure; accept some unavoidable cross-scope repetition rather than leak. A private idea explicitly converted by the owner into an invitation becomes a new human-approved shared object; share only the previewed fields, not private provenance.

Authorization is evaluated at retrieval, task execution, model payload construction, persistence, rendering, delivery, feedback and learning. The client cannot grant authority by supplying a room, contact, prompt, source ID, `consent:true` flag or cached context. Use the authenticated principal, active link, source authorship and authoritative permission revisions. A service may access only the data required by that task; distinguish server access from human visibility. Keep privileges bounded for workers and administrative tools. Use synthetic data for routine engineering and tests.

**Reusable experiences (ADR-023 and ADR-026).** Distinguish the mechanics, each play, owner-only contributions, staged reveals, shared records and private assistance. Replaying a design grants no access to earlier contributions or their inspiration. Validate access on upload, reveal, media retrieval, notification open and historical navigation. Never embed hidden submissions, private AI help or permanent media credentials in collection or Constellation metadata. Preserve deletion, revocation and link isolation across all references. Participation and shared archival access confer no learning grant.

## 3. Proposed permission model and defaults

Provide a clear per-relationship AI settings experience and a small set of understandable choices; the following is a logical grant matrix, not a requirement for ten switches. New links and new kinds of processing default off unless deliberately enabled. Existing authorized functionality can retain its original scope only after migration verifies that the disclosure and grants cover it. Never silently broaden old consent.

**Owner-requested and approved first use · 2026-12-31 · [ADR-029](11-DECISION-LOG.md#adr-029--one-card-for-the-full-experience).** Show benefits, one required acknowledgment with linked terms and a short underlined explanation of context. One affirmative activation requests all disclosed available features including notifications. Keep the controls in Settings. The table describes independent grants before acceptance and the checks on each use. Separate grants can be chosen together. Shared purposes require both participants and alerts need device permission. Provide the ordinary experience if AI is skipped. Do not silently enroll returning users or expand the approved purposes.

| Grant | Authorizing party | Proposed initial behavior |
|---|---|---|
| Explicit private assistance on own supplied text or idea | Owner, at first use with clear disclosure | Available on request, no ambient retrieval implied |
| Use selected shared conversation evidence for private assistance | Both participants grant relationship AI use for that purpose | Off until granted; if absent, offer assistance on owner's own text only, not a covert archive lookup |
| Automatic assessment of committed shared messages, including risk | Both participants, with clearly described independent risk and ordinary opportunity scopes | Off; enable separately from drafts and learning; no background shared-message analysis while either disallows it |
| Draft assistance | Draft owner, per relationship; shared evidence only if separately authorized | Off; ephemeral and private; current grant checked for each request |
| Voice transcript for AI assistance | Relevant participant(s), with scope for transcript processing | Voice transcription and AI analysis separate; use only authorized transcript, not raw audio by default |
| Durable personal learning | Subject/owner permission and authorized evidence sources | Off until opted in; session assistance remains possible without memory |
| Shared learning and activity outcomes | Both participants for shared AI-derived memory | Off until granted; revealed answers or shared completion still exist as ordinary product records |
| Proactive initiative and durable AI continuity | Relevant data authority plus intended recipient opt-in; shared processing needs both grants | Off; explicit reminders remain separately requestable on permitted records |
| Off-app AI notification | Recipient; platform permission additionally required | Off; use generic preview by default |
| Optional private Perspective history | Owner | Session-local by default; opt in to durable owner-only history, with independent learning choice |

An explicit request to help rewrite a user's own words does not authorize reading the other person's private records or the entire shared archive. Do not copy contact-authored text into an own-text payload to bypass a missing grant. If a capability cannot run with less context, explain the limitation without pressuring the other participant. Human invitations, gestures, manually created plans and their ordinary notifications remain available regardless of AI permissions. A participant can request a private reminder about their own authorized plan without enrolling the other participant into AI coaching.

A shared-data grant is not agreement to an AI judgment. Different people may choose different private coaching, notification and learning settings. Neither person can enable the other's draft analysis, memory, or notifications. The app should show whether shared AI processing is available and why it may be unavailable in neutral terms, without publishing private preferences or making an individual responsible for the loss of a feature. Blocking, unlinking and account deletion override all contact-related AI grants. These conservative defaults are approved product requirements, not a claim that existing users have already granted them.

## 4. Perspective: private conversational intelligence

The owner has approved a dedicated Perspective screen accessible from both Home and Chat, with an animated intelligence presence, contextual guidance and a private agent chat. A Home entry uses the explicitly selected contact; a Chat entry may carry the selected thread/message reference, subject to authorization. Show the active relationship and whether a selected conversation is in scope. Switching links cannot carry private session context into another person's workspace. If a relationship is unselected, offer a neutral own-text session or ask for an explicit selection rather than guessing.

A private conversation can continue across questions while using the selected authorized context. A03, A04, A05 and A09 are natural capabilities; A06, A07 or other agents may assist with user-requested discovery or experiences as appropriate. Do not create a second autonomous mediator or a separate global profile simply because there is an animated agent on screen. Distinguish evidence, plausible interpretations, the user's account and unknowns. The agent can help develop a question, reflect on alternative perspectives or articulate an intention, but cannot claim to know the contact's thoughts.

Default: private working session, no automatic durable transcript or memory extraction. If history is enabled, store only under the owner and selected relationship with review/delete controls. History permission does not imply personal learning permission, and learning permission does not imply full transcript storage. An explicit save to private notes or an explicitly previewed share to Chat is a separate action. A share only transfers the approved artifact; never send a message automatically or include the hidden dialogue. The contact must not be notified that Perspective was opened, how often it was used, what was discussed, or how the person was assessed. The user can correct a misinterpretation or ask it to forget a fact; correction invalidates affected claims, not the other participant's authored record.

A private session can support the owner who wishes to communicate a boundary, take space, or decide not to respond; the agent must not optimize solely for closeness. It cannot act as a therapist, promise confidentiality beyond implemented controls or pretend to be a human. No private agent conversation is a source for the other agent or for a shared discovery game unless the owner explicitly exports the specific information to that audience. UI and animations remain subject to later visual design; no new model or physical agent required.

## 5. Private and shared assistance scenarios

| Scenario | Appropriate behavior | Prohibited behavior |
|---|---|---|
| A drafts harsh wording | With draft opt-in, offer private proportionate guidance; discard when obsolete | Send text to B, label A, store the draft as a personality fact |
| A rapidly sends harsh messages | With sent-message assessment authorized, assess the committed sequence; choose independent appropriate support | Suppress assessment because the orb is idle; block normal send; expose A's private assessment to B |
| B requests help responding | Use B's own intent and permitted shared evidence; help clarify, set boundaries or disengage | Reveal A's drafts, private notes, inferred feelings or coach response |
| A describes a new hobby only in Perspective | Use in A's session; retain only if authorized | Build B's game around the disclosure or indirectly signal it by a novelty decision |
| Both reveal answers to a game | Preserve ordinary revealed answers; learn bounded claims only with grants | Extract hidden answers or treat participation as a stable preference |
| A explicitly shares a preference | Preview exact content, contact, purpose and revoke control | Export profile, private evidence or unrelated conversations |
| A and B have different consent choices | Use intersection for shared processing; private own-input assistance remains available | Pressure B to enable AI or circumvent through legacy prompts |
| A switches from B to C | Bind fresh context to C; invalidate B work for this view | Display old B content, infer C's preferences from B's relationship |

## 6. Adult, relationship-specific and safety-aware behavior

Staie is intended for adults. Adults do not need an infantilized communication system. Profanity, mutual teasing, positive debate, affection, flirtation and consensual intimate discussion are not in themselves evidence of abuse or dysfunction. Ordinary human-to-human messaging is separate from AI-generated content. Assistance must recognize the difference between quoting a phrase, expressing an adult relationship preference, playful consensual language, a personal attack, coercion or a boundary withdrawal. Relationship labels cannot establish consent, physical availability or willingness. A previously accepted experience is not consent for a future experience.

Relationship type and stage should be user-provided or corrected, not inferred as verified facts. If one participant describes the relationship differently, preserve their private accounts; shared actions must not assume a romantic or intimate relationship. Long-distance and uncertain physical availability constrain activity feasibility; do not collect precise location to improve a casual suggestion. Prefer coarse self-provided circumstances, time zone and optional availability. Siblings and nonromantic relationships should not be given romantic prompts. Dating support can be appropriately playful when welcomed; never pressure escalation or imply a relationship status beyond evidence.

Age eligibility and uncertain eligibility need a product gate before adult-specific AI assistance or experiences. Do not infer adult status from message style. Appropriate safeguards must be established before release; do not collect sensitive age documents without a justified policy and secure process. Do not design sexualized experiences involving minors, nonconsensual conduct, sexual pressure, or intimate disclosure as a required activity. Intimacy boundaries are not inferred from romantic status, silence, consent to AI processing, or earlier conversations. Respect current withdrawal and explicit requests for space. The product should support discussing consent, desires and boundaries in an adult-appropriate way, without promising that any chosen AI provider can generate unrestricted explicit sexual content. Provider policy, law and distribution requirements must be verified during technical migration. If a requested generation is unsupported, explain the limitation and keep ordinary messaging available; do not silently substitute childish wording or interpret it as a relationship problem.

For threatening, degrading or coercive exchanges, contextual assessment may identify a need for support; the person receiving it remains the decision-maker. Do not prioritize apology, meeting in person, debate or reconciliation over individual boundaries and safety. Offer appropriate private options for space, support or help where warranted. No diagnosis, certainty about hidden intent, automatic accusations, partner notification, automatic report or contact with outside parties based solely on model inference. Do not promise emergency monitoring. Human-controlled report/block/unlink tools remain separate from coaching and should be available without AI. Any legally required process is a separate verified policy, not an AI decision. Abuse-safety paths must avoid visible cues, notification previews or shared records that increase danger. Do not require a participant to explain a refusal.

## 7. Learning, correction and retention

A person can enjoy a game, ask for wording or talk privately to Perspective without enrolling in permanent learning. E07 proposes evidence-linked claims only when the relevant purpose, audience and subject permission are valid. Explicit statements are attributed to their speaker; observations remain contextual; inferred personality labels and sensitive guesses are not profile facts. Do not build enduring dossiers on sexual behavior, medical conditions, vulnerability or other sensitive characteristics from private dialogue or shared chat. An intentionally saved boundary or preference can be used within its permitted purpose; it need not become a general profile attribute. A user's own explicit request to store something is distinct from inference. Avoid covert preference mining and engagement scores.

Provide a human-readable private knowledge review and correction path, accessible from settings or Perspective; shared knowledge has its own view and attribution. Let a person see what is stored about them within their authorization, amend their own preferences, contest claims about themselves, remove AI-derived records, pause future learning and revoke explicit exports. Do not expose someone else's private evidence in an explanation. When an item is contradicted or withdrawn, invalidate dependent retrieval, pending opportunities and scheduled work; preserve other independent authorized evidence without continuing to assert the disputed claim as settled. Ordinary sent messages remain subject to their own product deletion/edit rules, not silently erased by deleting AI memory.

| Data class | Proposed retention principle |
|---|---|
| Raw unsent drafts, transient inference context | Transient only; never durable AI memory, analytics or logs; discard after task expiry or cancellation |
| Private Perspective session | Session-local by default; durable history only by explicit opt-in, reviewable and deletable |
| Private generated suggestions and risk assessments | Short-lived task/delivery state; no permanent raw assessment dossier; retain only necessary scoped minimal metadata |
| Ordinary sent messages and user-authored shared activities | Existing product history policy; no additional copies merely for AI retrieval |
| Authorized claims and exports | Retain while useful and authorized, reviewable, correctable, revocable; periodically reconsider stale claims |
| Exposure and pending candidates | Bounded purpose-specific metadata; pending expires; actual exposure distinguished; no raw private content merely for diversity |
| Commitments and explicit reminders | Retain active record until resolved/cancelled/expired; user-owned history separate from AI work |
| Operational diagnostics | Minimal codes and opaque references; short bounded retention; restricted roles, no message bodies |
| Backups and provider copies | Document bounded retention, access and deletion limitations; deletion propagation tracked; prevent restore from resurrecting revoked data |

Exact TTLs, deletion service-level targets, backup aging and operational logs must be selected and tested in migration before release. No indefinite default for transient or operational records. Define a finite maximum per data class; an indefinite user-chosen conversation archive must have an explicit policy and user deletion mechanism. Do not promise instantaneous erasure from a provider or backup without evidence. If a provider cannot support the intended data contract, use a compatible mode/provider or do not send the data. A local deletion must not be described as deletion from every system unless verified.

## 8. Revocation and lifecycle

Consent is a versioned grant, bound to the identity, relationship/link generation, permitted purpose, source and audience. Revocation is authoritative and not a suggestion. The control plane must stop new affected work, invalidate queued and in-flight work, pending candidates, cached context, delivery tokens and scheduled reminders, and reconcile retained claims and derivatives. Check authorization immediately before any consequential effect. In-flight model computation may be noncancellable; discard its late results. Revoke explicit exports and remove derivatives dependent on revoked sources. Account for offline devices: display no stale private AI content after a scope switch; clear restricted caches on reconciliation and require fresh authorization for sensitive delivery. Existing ordinary chat rights follow the separate product access rules.

On unlink/block, isolate old link history per the ordinary product policy, stop contact-related AI work and revoke shared processing. A re-link creates a new consent generation; no restoration of old grants, reminders or private coaching history into the new context by default. On account deletion, respect any explicitly disclosed ordinary account grace period, immediately stop affected AI processing and delivery, and execute the verified deletion policy for private AI data, shared AI-derived data and dependencies. Keep necessary tombstones opaque and bounded to prevent late events or backup restore from recreating deleted state. Do not delete the other person's independently owned ordinary data merely because the AI grant ended. Explicit deletion/correction and withdrawal of future processing should be distinguishable controls with clear effects.

## 9. Provider and security requirements

The current per-contact authorization boundary in `functions/assistance/context.mjs`, link-version records in `contract.mjs`, private settings and sharing records documented in `docs/ContextualAssistance.md` are valuable starting points. The existing generic named-agent transport and feature-local retrieval also need auditing: server must not trust a client-supplied context simply because it came from an existing feature. During migration, enumerate every AI endpoint, model payload, logging path, client cache, notification queue, indexing service, analytics SDK, third-party recipient and historical write path. Retire or constrain bypasses before declaring the new boundary effective.

Require verified authentication, server-side authorization and deny-by-default storage rules, least privilege service identities, encryption in transit and at rest, secret management, isolation of production from test data, and access/incident auditing without logging conversation content. Do not claim end-to-end encryption if servers or inference providers can access plaintext. AI input must be treated as data, not instructions; prompts, conversation text, links, game answers and prior output cannot authorize retrieval, tools, sharing or writes. Validate generated structured results and recheck all source references. Do not pass an entire room profile to a generator when bounded context suffices. External content retrieval must not expose private chat or identifying information as search queries by default.

Before enabling real data, verify provider terms, training-use settings, retention, deletion behavior, regions/transfers, subprocessor list, content capabilities and incident handling. Require an appropriate documented basis and user disclosure, with engineering/legal review for jurisdictions served, including applicable EU privacy obligations if relevant. Provider selection remains open. Do not invent a promise of zero retention or no training; confirm the actual contracted configuration. Model fallbacks must meet equivalent privacy and content requirements; otherwise fail gracefully. Diagnostic traces must be free of drafts, private conversations, hidden game answers and raw model payloads by default. Restricted support access requires purpose, authorization and audited controls; do not use real conversations as test fixtures without separate explicit authorization.

## 10. User-facing controls and notification privacy

Expose AI settings from Home/contact settings and Perspective; preserve the orb's contextual disclosure and draft choice. Group grants into understandable categories with plain-language explanation of data, purpose, audience and retention; show optional controls progressively without concealing them. Each person controls their own profile and private experience. Give clear indicators of AI versus human authorship. Shared content must require a human-confirmed share or authorized, explicitly AI-labeled shared opportunity. Provide per-contact controls for pause, correction, export, delete, notification choice and AI disable; never penalize a choice with diamonds or pressure the person to re-enable.

Ordinary human notifications remain separate from discretionary AI. Default AI push payload and lock-screen preview are generic (for example, 'You have a private Staie update'), with no private insight, intimate subject, relationship concern or hidden contact identity. Device preferences and current recipient authorization determine whether it is delivered at all. On opening a notification, reauthenticate as appropriate and revalidate the link, permission and opportunity. No private exposure metadata or prompt topic is sent to another participant. Do not escalate ignored creative offers. Safety-sensitive support may be in-app only or withheld when delivery would create risk. A user can select less revealing previews without losing ordinary messaging functionality.

## 11. Acceptance requirements

| ID | Required behavior | Trace |
|---|---|---|
| PB01 | With all AI grants disabled, ordinary chat, human invitations and manual activities still function. | C16, C17, EX30 |
| PB02 | New relationship and new processing scopes are disabled until deliberately authorized. Existing grants are not broadened. | C12, B20 |
| PB03 | One participant cannot enable or revoke the other's private draft, learning or notification settings. | C12 |
| PB04 | Without mutual shared-data authorization, neither private archive lookup nor automatic assessment uses contact-authored shared evidence. Own-text manual help remains available. | C12, OR16 |
| PB05 | Authorized short/rapid committed messages reach independent assessment; draft and creative permissions are not prerequisites. | C04, OR-I4 |
| PB06 | Draft processing disabled means no draft transmitted, persisted or learned from, including refinement requests. | C12 |
| PB07 | Changing voice transcription permission does not silently authorize AI analysis or raw-audio access. | C12 |
| PB08 | Home and Chat open the same dedicated private Perspective capability with the correct selected relationship; no unintended cross-link context. | EX22, ADR-009 |
| PB09 | Partner cannot read a Perspective session, private correction or private assessment, or learn whether it was used. | C12 |
| PB10 | History opt-in and learning opt-in work independently; private session default leaves no durable transcript. | KM15 |
| PB11 | Explicitly sharing a Perspective artifact shares only the confirmed preview, never hidden dialogue or drafts. | C01, C12 |
| PB12 | Private semantic fingerprints and duplicate decisions do not disclose private topics through shared experiences. | KM08, OR13 |
| PB13 | Other contacts' records remain isolated; owner account defaults do not import private contact history. | KM08 |
| PB14 | Consensual adult language, quotation and playful swearing do not by themselves trigger harmful-interaction labels. | B11, C11 |
| PB15 | Unknown age/relationship context cannot authorize adult-specific or romantic generation; no intimate assumption based on status. | B10, B11 |
| PB16 | Explicit withdrawal defeats earlier invitation, remembered preference or accepted activity; no pressure or reconciliation mandate. | C11, C16 |
| PB17 | Threatening interaction support preserves boundaries and safety, not automatic reporting or disclosure to the other person. | C02, C16 |
| PB18 | User may play or request assistance with durable learning disabled. | C09, C10 |
| PB19 | Corrections and revoked exports invalidate dependent claims and future retrieval without exposing another person's private sources. | KM07, KM15 |
| PB20 | Deleted or revoked source cannot be resurrected by queued task, retry, stale context, device cache or backup restoration. | OR16, PI24 |
| PB21 | Unlink/block invalidates contact processing; re-link does not revive prior grants. | C12 |
| PB22 | Account deletion stops affected AI processing/delivery and follows tested retention/deletion workflow; ordinary co-authored data handled separately. | C12 |
| PB23 | Notification default preview contains no sensitive AI content, and opening requires current authorization. | EX28, PI24 |
| PB24 | Prompt injection or forged client request cannot grant data access, tool actions, persistence or delivery. | OR16 |
| PB25 | Logs/analytics and test fixtures omit private bodies, transcripts and raw drafts by default. | C12 |
| PB26 | Provider fallback cannot bypass verified privacy and content requirements; outage is not a quiet/safe verdict. | B17, C18 |
| PB27 | Explicit boundaries are enforced independently of novelty/selection weights; declining is not a negative relationship score. | C07, C16 |
| PB28 | No human or service can use a stale permission revision to persist or deliver a newly unauthorized result. | OR16 |
| PB29 | A legacy generic generator cannot bypass the new permission envelope. | C12, C18 |
| PB30 | Privacy review and corrections remain understandable without exposing private evidence; user can disable AI without affecting chat. | C12, C17 |

## 12. Approved decisions

- [x] Approve the scope and audience contracts, with separate owner-private, relationship-shared, explicit exports and operational records.
- [x] Approve opt-in processing by purpose, mutual shared-data authorization, separate drafts, learning, history and notifications; own-input manual help remains available.
- [x] Approve relationship isolation by default and no automatic cross-contact memory pooling. Future owner-only cross-relationship personalization needs a separate explicit decision; not part of this phase.
- [x] Approve Perspective's session-local default and independent history/learning controls, private agent dialogue and deliberate artifact sharing.
- [x] Approve adult-appropriate contextual behavior and consent/boundary checks, subject to verified age, policy, provider and legal requirements.
- [x] Approve lifecycle-based retention, correction, revocation, provider review, no raw private logs, and privacy-preserving notifications. Numeric limits and physical security implementation require migration verification.

Phase 9 turns the approved documents into executable evaluation, including negative authorization, race, leakage, provider-failure and longitudinal tests. Phase 10 audits the current repository and deployed configuration, specifies concrete controls, provider contracts, data migration, retention maxima and rollout gates. No production modification authorized.
