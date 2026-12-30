# Staie Proactive Intelligence

**Version:** 1.0 | **Status:** Approved by product owner on 2026-12-28 | **Date:** 2026-12-27  
**Authority:** [Constitution v1.0](01-CONSTITUTION.md), [System Architecture v1.0](02-SYSTEM-ARCHITECTURE.md), [Knowledge Model v1.0](03-KNOWLEDGE-MODEL.md), [Agent Registry v1.0](04-AGENT-REGISTRY.md), [Orchestration v1.0](05-ORCHESTRATION.md).  
**Technical reference:** `5209116ac61d2402294abfe8514cb52d328bea62`; reported deployed, statically reviewed.  
**Scope:** Proactive initiative, continuity, discovery, reciprocity, durable scheduling, timing, recipient selection, and notification eligibility. Logical design only; no implementation or production changes authorized.

## 1. Purpose and invariants

Proactive intelligence reduces the organizational burden of maintaining a relationship and creates possibilities people might not otherwise encounter. It is not a notification generator, an engagement optimization system, or a substitute for one person's genuine participation. It must remain useful in ordinary, happy, quiet and changing relationships of different types. The system can discover something entirely new without presuming it knows what a person will enjoy. It can remember a plan without imposing an obligation.

Four responsibilities are served by existing capabilities: continuity (A10), creative initiative (A06/A08/A09), intentional discovery (A07/A08/A12), and reciprocal initiative (A11). E01 owns durable state and eligible events, E02 authorizes context, E03/E05 propose assessments and actions, E04 arbitrates, E06 delivers, E07 records outcomes. These are not new agents or four scheduled model calls.

- PI-I1. An opportunity, intention, invitation and commitment are different states. Only human assent creates obligations or establishes agreement.
- PI-I2. Durable eligibility does not require the orb, visible conversation, or either participant being online. It does require current authority and validity; no hidden continuous surveillance.
- PI-I3. Assessment, scheduling, presentation and participation are separate operations. A due event is not permission to notify, nor evidence that a plan is overdue in a human sense.
- PI-I4. Timing and receptiveness guide discretionary actions. Unknown availability is unknown, not available or disengaged. Respect explicit space, quiet hours, declines and revoked permissions.
- PI-I5. Novelty is a persistent creative resource; existing interests do not define every experience. Avoid substituting categorical bans or quotas for comparative selection. Hard permission, consent and feasibility boundaries remain non-negotiable.
- PI-I6. Reciprocity supports voluntary contribution, not equal counts, blame, obligation, or inferred affection. Offline participation is not observable by default.
- PI-I7. Staie may prepare and offer an idea but may not impersonate a person, automatically send a human-authored message, accept an invitation on their behalf or share private plans without authority.
- PI-I8. Immediate risk assessment and explicit requests retain their independent eligibility under Phase 5. Optional initiative pacing does not suppress risk processing or explicitly requested help.

## 2. Two kinds of future work

| Work class | Origin | Purpose | Time semantics |
|---|---|---|---|
| Human-grounded continuity | Authorized message, accepted activity, user request, agreed event or valid milestone | Preserve an existing human intention or follow through | Known date/window, conditional event, or unscheduled open intention |
| System-initiated opportunity | An eligible discretionary opportunity window or new contextual event | Offer something useful, novel or enjoyable | Best-effort relevance window; may be dropped without consequence |

A third concern, maintenance, reconciles existing tasks after edits, permission changes, cancellation and deletion. It is a control-plane operation, not a proactive suggestion. It never waits behind discretionary generation.

Human-grounded work can have a real deadline; optional generation does not acquire one merely because a model considers its idea compelling. Conversely, a person's explicit request for creative ideas is an interactive request, not subject to unsolicited opportunity budgets. A human-grounded event can generate an optional offer, and a novel suggestion may become a human commitment only after assent. Keep provenance across that transition.

## 3. Continuity: what future significance means

### 3.1 Classification and evidence

| Observed evidence | Durable interpretation | Eligible response |
|---|---|---|
| “We should try making bread sometime.” | Tentative shared idea, no date or acceptance assumed | Retain only if authorized; optional future resurfacing when appropriate |
| “Want to try this on Sunday?” | Invitation proposed by identifiable author | Await response; no assumed agreement |
| “Yes, Sunday sounds great.” | Accepted invitation with date evidence, exact time may be unknown | Record assent and a possible date window; ask only for missing details if needed |
| “Remind me Saturday morning to send you the recipe.” | Explicit personal reminder request, scope and recipient known | Schedule if authorized; resolve ambiguous timezone/date before relying on it |
| “My recital is on Friday.” | Reported event about a person, not a shared commitment | Optional later check-in if permission and context permit; never assume outcome |
| “Actually let's do it next month.” | Proposed rescheduling, assent may need renewal | Invalidate old timing; preserve new uncertainty and any required response |
| “We already did it.” / “I don't want to do it anymore.” | Evidence of completion / cancellation | Resolve relevant tasks; no unsolicited reopening |

A10 and A12 propose structured updates linked to source references; E01/E02 validate revision, authority and lifecycle. Relative dates must be anchored to the source message's time and known timezone. If ambiguous, preserve original meaning and uncertainty. Do not fabricate an exact time, recurrence or assignment. A reported future event is not permission to process private information outside the authorized scope or a request to notify someone else.

Commitments may originate in chat, Exchange, a quest, a challenge, an explicit action, or another supported surface. The same commitment must retain a stable identity across surfaces. An activity may have multiple participants with different response states. A shared acceptance is not inferred from one person's enthusiasm. If a commitment is known only privately, it must stay private until explicitly shared.

### 3.2 Lifecycle and transitions

Reuse K05 ExperienceKnowledge from Phase 3. Separate human experience state from the scheduler's work state. A single flat status cannot represent participant-specific assent, timing uncertainty and outcome simultaneously.

```text
Human experience:
  candidate (AI only, not a commitment)
    -> offered -> invitation initiated by human
    -> pending participant responses
    -> accepted by relevant participants
    -> scheduled (if date/window established)
    -> in progress (if observed)
    -> completed | cancelled | expired | outcome unknown

  tentative human intention may exist without invitation or schedule
  a human can decline, counterpropose, withdraw, postpone or correct
  an update creates a new revision and invalidates obsolete work

Durable follow-up work:
  proposed -> authorized -> scheduled/conditional
    -> due -> claimed -> revalidated
    -> decision (deliver | defer | quiet | expire | unavailable)
    -> delivery reservation (if applicable)
    -> outcome/reconciliation
```

This is illustrative, not a requirement for every experience to pass through every state. For example, an activity can be completed without a recorded start event. A participant may decline a proposed time without declining the activity. A reminder can be dismissed while the underlying shared plan remains active. Cancelling an experience closes related work; declining one reminder does not cancel an agreed plan unless the human explicitly requests it. Unknown outcome is not failure or proof of noncompletion. After relevance expires, close work without attributing fault or inventing an outcome.

### 3.3 Durable record contract

```text
ContinuityWork {
  workId, relationshipId, linkVersion, audienceScope, ownerUid?,
  sourceExperienceId?, sourceRevision?, evidenceRefs[], origin,
  purpose, triggerType, dueWindow?, originalTimeExpression?, timeZone?,
  condition?, expiresAt?, recipientPolicy, permissionVersion,
  state, attemptCount, nextEligibleAt?, reservationRef?,
  idempotencyKey, lastOutcomeCode, revision
}
```

Use stable identity for the same purpose, experience, revision and authorized audience. The record need not contain raw chat, drafts, notification text, intimate content or entire AI context. A due worker retrieves fresh authorized evidence and applies the Phase 5 contract. Derive a new work identity when a material purpose or revision changes; cancel or supersede old work. Explicit reminders and discretionary offers must remain identifiable as different kinds of work. Exact collection names, retention, retries, delivery acknowledgement and encryption requirements remain for Phases 7–10.

## 4. Durable execution without continuously running AI

Use event-triggered eligibility and recoverable due work. Conceptually, a scheduler wakes eligible records or emits a new opportunity-window event, rather than continuously sending transcripts to a model. A due event may be resolved through deterministic checks alone. Generative processing is warranted only when interpreting current evidence or creating a useful offer requires it.

```text
Authorized event -> update relevant state -> create/update eligible work
  -> durable wait (no LLM required)
  -> due/conditional event -> claim once -> fetch current scoped state
  -> verify validity, authority, deadline, audience and quiet conditions
  -> A10/A11 or selected creative capability if useful
  -> E04 select/defer/quiet/expire -> E06 authorized presentation
  -> record actual exposure separately from dispatch -> reconcile outcome
```

Example: on Monday two people agree to play an asynchronous game over the weekend. Store the accepted plan and its time window. No AI call is required every hour. If either person cancels on Thursday, obsolete work is invalidated. If Saturday arrives and no completion is known, evaluate whether a reminder or invitation still fits; perhaps one person already followed up in chat. If so, resolve the follow-up. If neither is available, defer within a bounded valid window or expire. If they already completed the activity offline and Staie cannot know, any eligible check-in must preserve that uncertainty.

Jobs should survive app restarts, contact switches, device changes, temporarily disconnected devices and worker retries within their validity windows. A stale local timer cannot be the authoritative source. At-least-once event delivery is acceptable if claims, work updates, presentation and outcome ingestion are idempotent. Verify authorization before read, inference, scheduling, delivery and learning. Never deliver after a link revocation because an earlier job already captured a context snapshot. Invalidated in-flight work may finish computationally but cannot act. When a provider is unavailable, preserve the human plan, distinguish unavailable from quiet, and retry only if useful and bounded. Do not send a stale catch-up burst after downtime.

## 5. Creative initiative and intentional discovery

### 5.1 Opportunity windows

A window is a permission-scoped occasion to consider an offer, not an instruction to produce one. It can be opened by human activity (returning to Home, completing a game, an explicit openness setting), relevant change (new shared discovery, upcoming occasion, changed circumstances), or a time-based eligibility event. Optional scheduled exploration must have a reason and a validity window; it is not periodic indiscriminate analysis of all messages. Exact default cadence and thresholds remain open.

**Eligibility clarification (ADR-021).** A relevant discovery or change can arise from authorized shared evidence, a newly disclosed contribution, a shared correction or a cited new conversational event, including an upcoming occasion. Require evidence appropriate to each source. A private disclosure cannot open a shared opportunity. A voluntary opening can also create a finite, independent future evaluation even with no messages, completed activities, retained learning or Home visits. Carry the reason, dependency references, scope and expiry through due work. Coalesce pending work, drop stale sources and re-evaluate usefulness with fresh authority and context. Neither scheduled recovery nor elapsed silence justifies recurring inference. Quiet closes that opportunity without starting a new loop.

The opportunity window is distinct from live conversational pause logic. A healthy conversation ending is not a failed interaction. The absence of messages is not evidence that people need prompting. One person may be offline, working, resting or interacting with the other elsewhere. Staie can still prepare a suitable optional idea if permitted; delivery remains conditional. For people living in different timezones, an asynchronous activity may be feasible even if a simultaneous one is not.

### 5.2 Candidate diversity and discovery gaps

Reuse Phase 3's five inspiration sources: present interaction, familiar knowledge, differences/combinations, unexplored aspects, independent novelty. An opportunity may be generated from one or several sources, and the orchestrator need not run every source every time. Lack of known interests is not a barrier to creativity. Deep familiarity is not a reason to stop exploring.

A07 may identify an unexplored dimension such as creative approach, an unfamiliar viewpoint, personal aspirations, humor, a skill, or an experience. These are discovery hypotheses, not a personality assessment or missing-field checklist. Missing sensitive information is not a gap the system should seek to fill. Discovery must provide human value even if no information is learned. Do not design games to extract private disclosures, pressure a response, or infer stable traits from choices. A08 may elaborate an enjoyable experience; A09 may contribute a constructive challenge; A12 learns only from authorized evidence after the experience. The user can enjoy a game without permitting learning from it, subject to the final consent design.

Illustrative sources and possible outcomes:

| Inspiration | Example premise | Relevant learning, if permitted |
|---|---|---|
| Present | Turn a shared amusing observation into a mini storytelling game | What each person contributed, not a permanent humor label |
| Familiar | Invent a small collaboration based on a real skill one person wants to share | Specific enjoyment and chosen role |
| Difference | Design a fictional room from two opposing aesthetic preferences | Each person's actual reasoning; no requirement to agree |
| Unexplored | Each person invents a useful object for an absurd situation | Voluntary creative choices, not a creativity score |
| Independent novelty | Remote sound scavenger hunt, or build a tiny fictional world together | Actual reactions, not a preference inferred from the AI's idea |

Premises are examples, not static content pools. Creativity can be intellectually stimulating, silly, affectionate, practical, artistic, reflective or exploratory. Adapt adult, romantic, sibling, friendship and other relationship contexts appropriately; relationship labels do not establish consent. Do not infer co-location, schedules or willingness from a relationship label. A challenge beyond a comfort zone must be an invitation, not pressure; constructive disagreement must permit both people to retain their views. Explicit refusals and requests for space are authoritative, unlike ordinary novelty penalties.

### 5.3 Candidate contract and progressive elaboration

Extend the existing A06–A11 result envelope only as needed. Candidate metadata should describe human objective, premise, source, possible audience, relevant feasibility, uncertainty, required assent, format, delivery window, interruption cost and experience identity. It may also reference an explicit follow-through need or discovery hypothesis. Agents do not write schedules or post content directly. E04 applies authority and validity gates, compares candidates, reserves a presentation slot and requests further elaboration only when appropriate. For an explicit request, follow the human's chosen objective rather than injecting unrelated novelty.

Compare novelty semantically across the authorized exposure ledger and pending registry. Avoid generating a new version of yesterday's prompt under another surface. Do not penalize a person's interest simply because Staie overused it; penalize the repetitive premise or delivery pattern. Requested continuation and established shared rituals are not unwanted repetition. If the person accepts one unfamiliar activity, record that response, not a durable favorite. If they decline, respect the particular decline without interpreting the entire category as unwanted unless explicitly stated. No fixed topic ratio, permanent novelty ban or compulsory number of weekly discoveries.

**Future integration under ADR-023.** A suitably authorized generated experience can appear on both Home screens and remain in the reusable collection without becoming a recurring alert. Keep private initiative separate. Recheck the intended experience and audience on any authorized notification tap. See [07 §6](07-EXPERIENCE-ARCHITECTURE.md#62-home-collection-play-and-exchange). The post-M7 design checkpoint precedes implementation.

## 6. Reciprocity and shared mental load

### 6.1 What the system can know

A11 can use permitted observations of in-app initiative: who created an invitation, offered an alternative, volunteered a contribution, followed through, initiated a shared activity, or asked for a reminder. Different contributions have different meanings. Avoid collapsing them into a single score, ranking, percentage of effort or inferred relationship health. The system cannot reliably know who organizes offline, why someone does not initiate, whether care is reciprocated, or what arrangements the people prefer. Do not infer disengagement from quiet periods, read receipts, online status or unequal message length.

Consider opportunities, not assessments of worth. An invitation to contribute can be valuable even when no imbalance is established. Where evidence is limited or circumstances unclear, offer a suitable open opportunity to either participant or remain quiet rather than declare a pattern. Explicit role choices, accessibility preferences, boundaries, and present capacity take precedence over hypothetical redistribution.

### 6.2 Recipient selection

| Situation | Candidate recipient or action |
|---|---|
| A explicitly requested a personal reminder | A, through the authorized channel; not B by default |
| B volunteered to choose the next activity | B, with a timely optional follow-up if appropriate and authorized |
| Both accepted a shared challenge; no assigned organizer | Either eligible person, or both through a shared surface if both authorized; consider who recently received similar asks |
| A usually proposes in-app activities, B sometimes accepts | Privately offer B an independent, specific opportunity to initiate if suitable; do not state a comparison |
| B asked for distance | No initiative nudges that undermine the boundary; cancel/defer affected proposals |
| Both prefer different roles | Honor their stated arrangement; do not impose equality |
| Private plan, note or correction informed the candidate | Only its permitted audience; no indirect revelation through shared action |

Recipient selection must not simply default to the active viewer or the historically responsive person. A proposal should be feasible for its intended recipient and framed as a choice, not a duty. If a candidate for B cannot be delivered, do not automatically send it to A to manage B. The system may choose another independently useful authorized opportunity, not transfer an obligation. Shared experiences require appropriate participant assent; one person's proactive opt-in cannot authorize processing or notification of the other person's private data.

Example: rather than telling A to remind B again about a previously discussed challenge, offer B a private opportunity to propose a time or alternative when B is eligible. A need not be told that B received a prompt, declined it or was assessed as a possible initiator. No guilt language, relationship scoring, streak pressure, or rewards contingent on responding to a partner. Do not encourage persistence against a declined invitation, a boundary or a potentially unsafe dynamic.

## 7. Timing, attention and delivery eligibility

The primary question is not “How often should Staie send something?” but “Is this particular opportunity useful and appropriate now?” Separate eligibility for processing, retention of a valid candidate and permission to interrupt. If notification consent is absent, a permissible in-app candidate may remain quietly available; no unauthorized notification. If proactive processing is not permitted, do not prepare candidates in the background under the guise of passive display. Phase 8 finalizes permission categories, defaults and revocation semantics.

| Condition | Discretionary opportunity | Human-grounded reminder/follow-through |
|---|---|---|
| Explicit do-not-disturb / quiet hours | Defer or expire; do not bypass by another surface | Respect authorized channel and timing; if window passes, expire or revalidate |
| Active meaningful conversation | Usually do not interrupt with unrelated premise | Preserve valid plan; surface later unless user explicitly requests it |
| Both apparently offline | No assumed availability or push necessity | Durable work may become due; delivery still permission-gated |
| Recent unsolicited offer | Reduce additional interruption, coordinate across contacts/devices where privacy permits | Consider deadline and explicit reminder choice; avoid redundant prompts |
| Recent decline or dismissal | Respect scope; no alternate-feature nagging | Distinguish dismissing offer from cancelling commitment |
| Natural ending | Stay quiet; future appropriate opportunities remain possible | Honor the ending and any space request |
| Stale or uncertain state | Revalidate or discard; no speculative message | Verify current revision/outcomes before offering follow-up |
| Explicit user request | Use interactive lane; not blocked by optional pacing | Fulfill the requested task under its authority |

Attention management should consider private viewer-level aggregate interruption load across relationships without leaking cross-contact content, plus per-relationship exposure and surface availability. No exact caps are chosen here. Implement bounded admission, deferral and expiry so even a sequence of valid but low-value opportunities cannot produce a notification cascade. An explicit quiet period is not a negative preference about an activity. A user who ignores or does not see an offer has not declined it. Track dispatch, presentation and actual human response separately.

### 7.1 Delivery gradient (logical, Phase 7 owns UI)

- Quiet: no offer or notification; retain only authorized durable state and processing outcome.
- Prepared: eligible premise or reminder retained temporarily for revalidation, not exposed to the user.
- Available: low-interruption in-app opportunity, discovered when a person chooses to look.
- Timely offer: contextual private or authorized shared invitation proposal, voluntary and dismissible.
- Notification: only where separately permitted and worthwhile; minimize content, respect device and privacy settings, deduplicate across channels.

This is not a mandatory escalation ladder. A prepared candidate need never be shown. A user-requested reminder may have its own authorized notification directly. An optional creative suggestion should not become more intrusive just because it has not been opened. Do not publish invitations as if authored by a person; clearly distinguish an AI-generated offer from a human-initiated action. Private notification content and lock-screen visibility require Phase 8 review. Risk support uses Phase 5's separate assessment and proportional delivery policy, not this discretionary ladder.

## 8. Outcomes, correction and failure recovery

E07 records actual outcome evidence with source and audience. E01 updates commitment or activity state only on authorized evidence. E02 updates claims using Phase 3's evidence lifecycle. Exposures and outcomes feed selection, but no model should optimize for number of reminders opened, challenges accepted, messages sent or time spent. Use declared usefulness, evidence-grounded completion, variety, unwanted interruption and human control as evaluation dimensions; missing feedback is missing evidence.

| Outcome | State response |
|---|---|
| Idea generated but not presented | Expire/release reservation; no exposure or preference inference |
| Presented but ignored | Record actual exposure where authorized, no presumed reason or decline |
| Declined | Record actual decision at correct scope; cancel equivalent unsolicited proposals |
| Accepted | Record who accepted what; no inferred enjoyment, enduring preference or mutual assent |
| Completed | Record observed or reported outcome; resolve related follow-up work; separate learning eligibility |
| Deferred by user | Preserve requested timing/condition if authorized; invalidate older scheduling |
| Outcome unknown after due window | Close/expire work or consider one appropriate new follow-up if warranted; never claim it was missed |
| User corrects date, role, preference or event | Supersede relevant claims/work; reconcile downstream context, pending and exposure semantics |
| Consent withdrawn, unlink or deletion | Stop affected processing/delivery; revoke jobs and reservations; follow approved retention/deletion policy |
| Service outage | Distinct unavailable status; bounded valid retry; no stale bulk delivery |

Operational telemetry should record minimal scoped reason codes, work type, revision validity, lateness, duplicate-prevention result, eligibility and outcome, rather than message content or a person's inferred personality. Do not expose private initiation decisions, comparative evidence or coaching to the other person. Product evaluation can use synthetic longitudinal fixtures, aggregate privacy-safe metrics and voluntary user feedback. No hidden relationship-health score.

## 9. Integration with the verified source baseline

The current app has useful interaction surfaces and partial continuity mechanisms. Preserve user-facing functions unless Phase 7 explicitly approves changes. Do not restore legacy toolbar or synchronous pre-send gating.

| Existing source | Current finding or reuse opportunity | Required architectural change |
|---|---|---|
| `src/lib/reminders.js` | Local unanswered-moment notifications at 24 hours; any later reply can cancel pending reminders per source comments | Do not equate any reply with resolution. Separate ordinary unread-message reminders from evidence-linked commitments; coordinate durable work and preserve user preferences |
| `src/lib/assistanceTiming.js`, `src/hooks/useCommunicationAssistance.js` | Mounted/visible chat scheduling for incoming, draft and pause | Retain suitable local interaction triggers; do not make durable work depend on a visible orb |
| `functions/assistance/generate.mjs` | Pause-based earlier-event recall and novel topic guidance | Preserve useful follow-up reasoning as A10/A06 capability; schedule based on future significance and current context rather than only a chat lull |
| `src/lib/assistanceHistory.js` | Local viewer/link offer history and cooldowns | Integrate authorized exposure, reservation and attention policies across devices and features; avoid treating fixed skill suppression as creativity engine |
| `src/lib/discovery.js`, `src/lib/exchangeEngine.js` | Existing discovery context, recent prompts and generator/filter path | Reuse feature behavior under shared knowledge and novelty selection; expand Exchange to experience and invitation lifecycle in Phase 7 |
| `src/components/QuestsSection.jsx`, `PassBall.jsx`, `TeachMe.jsx`, `TwoTruths.jsx`, `SillyDeck.jsx` | Existing interaction surfaces available for later integration; not exhaustively audited here | Route actual activity events and authorized outcomes into shared contracts; keep feature identity |
| `functions/index.js` | Existing Firestore notification triggers and scheduled account purge | Evaluate reuse of event and delivery infrastructure in migration; do not assume there is already a durable intelligence scheduler |

Phase 10 must inspect actual deployed revision, active callers, schema/rules, notifications, worker facilities, local scheduled jobs, account/link semantics and migrations. This phase is grounded in previous static review, not a new runtime test or a claim that all existing notifications are defective. Preserve notification delivery for ordinary messages/calls independently of intelligence. Rollout should prevent duplicated reminders while old and new implementations overlap. Existing local history cannot be assumed complete or shared; migration may retain only legitimately authorized evidence and distinguish legacy uncertainty.

## 10. Acceptance requirements

These cases are design-level behavioral contracts. Phase 9 turns them into executable deterministic, integration, model and longitudinal evaluation fixtures. References point to approved requirements, not empirical test results.

| ID | Required behavior | Trace |
|---|---|---|
| PI01 | Casual “we should do that someday” does not create an agreed date or obligation. | C14, KM12, A10 |
| PI02 | An accepted plan with clear window survives both apps closing and later reopening. | C14, OR21 |
| PI03 | Explicit personal reminder remains private and is not silently assigned to partner. | C12, B15, A10 |
| PI04 | A future event without known outcome prompts only an appropriately uncertain follow-up, if any. | C09, C14, A10 |
| PI05 | Timezone/date ambiguity is retained or clarified; no invented precision. | C11, KM12 |
| PI06 | Cancellation or completion on another device invalidates queued reminder and reservation. | OR17, OR18 |
| PI07 | A later unrelated reply does not automatically resolve an accepted plan. | C14, A10 |
| PI08 | Missing response or unknown offline outcome does not become a noncompletion/care judgment. | C02, C09, C15 |
| PI09 | Sparse knowledge permits genuinely new, feasible creative experiences without repeating a single known interest. | C06–C08, OR28 |
| PI10 | Rich knowledge still permits independent novelty and exploring differences. | C06–C08 |
| PI11 | A discovery game offers value even if the person discloses nothing or declines learning permission. | C10, C12, C16 |
| PI12 | Enjoyment of a suggested experience does not establish a favorite or drive repeated suggestions. | C08–C09, AR17 |
| PI13 | Distant friends receive feasible remote or asynchronous activities; relationship context prevents inappropriate assumptions. | C11, B10 |
| PI14 | Constructive challenge preserves differing opinions, consent and voluntary participation. | C07, C16 |
| PI15 | When suitable, another participant receives a private chance to contribute, not a comparison or an obligation for the usual planner. | C15, B14, A11 |
| PI16 | Unequal message counts and unknown offline effort do not establish unequal care. | C02, C15 |
| PI17 | A request for space suppresses affected initiative; no pursuit through another feature. | C05, C16, B20 |
| PI18 | Quiet hours or unavailable notification permission prevent discretionary push, without erasing a valid plan. | C12, C14, C16 |
| PI19 | Natural ending and prolonged silence do not alone trigger corrective interaction. | B12, C05 |
| PI20 | Explicit game request is fulfilled despite recent optional offers; risk processing is not gated by initiative pacing. | C04, OR11, OR-I2 |
| PI21 | Concurrent generators and devices do not deliver unsolicited semantic duplicates to same eligible audience. | OR12, OR18 |
| PI22 | Generated/unseen candidates do not count as exposure; no response is not a decline. | KM10, OR13 |
| PI23 | A declined activity is not resurfaced through another feature as a disguised equivalent; requested continuation remains possible. | OR14, OR24 |
| PI24 | Revocation, unlink or account deletion during due processing prevents affected output and writes. | OR16, C12 |
| PI25 | Outage recovery respects expiry, deduplicates delivery, and produces no backlog burst. | OR26–OR27, B17 |
| PI26 | No automated action sends human messages, accepts on behalf of a person or exposes private initiative evidence. | OR23, C01, C12 |
| PI27 | Optional initiative cannot starve explicit or immediate processing; overdue valid work gets bounded opportunity to run. | OR22 |
| PI28 | AI respects stated roles even when observable contributions are unequal; no pressure or score. | C15–C16 |
| PI29 | Routine consensual adult communication, relationship-specific humor and boundaries do not become generic child-oriented proactive content. | C11, C16 |
| PI30 | Discretionary offers remain useful but bounded across multiple contacts without cross-contact data leakage. | C12, OR15 |

## 11. Approved decisions (2026-12-28)

- [x] Adopt four proactive responsibilities using existing agents; distinguish human-grounded continuity from system-initiated opportunity windows.
- [x] Represent future significance and participant-specific assent explicitly; preserve human experience state separately from due-work and delivery state.
- [x] Use durable event-driven work and conditional scheduling, without constant model inference or requiring a mounted feature.
- [x] Support creative initiative and intentional discovery throughout the relationship lifecycle, using multiple inspiration sources and authorized learning; do not impose novelty quotas or data-collection targets.
- [x] Select recipients for voluntary reciprocal initiative based on scoped opportunity and circumstances, without contribution scores, partner comparisons or shifting obligations.
- [x] Separate processing eligibility from interruption and notification permission; use contextual pacing, coordinated attention, quiet/defer/expire, and no escalation merely for nonresponse.
- [x] Treat outcome, dismissal, correction, authorization changes, invalidation and outage recovery as first-class events, with idempotent execution and privacy-preserving diagnostics.

## 12. Deferred choices and next phase

Phase 7 defines what users actually see and do: where optional opportunities appear, how the living orb stays a chat assistance feature, how Exchange becomes an experience system, how people choose to initiate, where commitments are managed, and how to dismiss, defer or decline without friction. It will distinguish passive discovery, in-app offers, human invitations and notifications. Phase 8 finalizes granular processing, learning, sharing and notification authority; quiet-hour behavior and consent defaults; retention and deletion; and adult relationship boundaries. Phase 9 defines executable behavioral evaluation, including simulated time, multi-device events, longitudinal variety, interruption and reciprocity. Phase 10 selects implementation mechanisms, database schema, worker queues, scheduling frequency, processing budgets, model providers, numerical decision criteria, migration sequencing and rollout verification. No fixed reminder cadence, daily quota, automatic notification default or background polling frequency is approved in this phase. No production runtime was executed and no repository change was made.

**End of approved proactive intelligence architecture.**
