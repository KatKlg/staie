# Staie Experience Architecture

**Version:** 1.0 | **Status:** Approved by product owner on 2026-12-28 | **Date:** 2026-12-28  
**Authority:** [Constitution v1.0](01-CONSTITUTION.md), [System Architecture v1.0](02-SYSTEM-ARCHITECTURE.md), [Knowledge Model v1.0](03-KNOWLEDGE-MODEL.md), [Agent Registry v1.0](04-AGENT-REGISTRY.md), [Orchestration v1.0](05-ORCHESTRATION.md), [Proactive Intelligence v1.0](06-PROACTIVE-INTELLIGENCE.md).  
**Technical reference:** `5209116ac61d2402294abfe8514cb52d328bea62`; reported deployed, statically reviewed.  
**Scope:** E06 experience responsibilities, user journeys, presentation and participation contracts, private/shared boundaries, feature integration and preservation. This is not a visual redesign, full navigation redesign, reward-economy redesign or implementation authorization. Perspective entry points are approved below.

## 1. Experience intent

Staie is a space for people to interact with each other, not an AI chat surrounded by human messaging. Its intelligence should be available when needed, useful on ordinary days and unobtrusive when people are already enjoying themselves. The seven dimensions D01–D07 must be accessible through coherent human experiences, not seven new feature tabs. The existing visual language, including the Home shared gestures and living orb, should be preserved unless a separate design decision approves changes.

E06 consumes authorized decisions from E04, presents appropriate experiences, captures real human actions as E01 events and records delivery/outcome evidence through E07. It does not own model routing, memory interpretation, risk eligibility or consent grants. The same capability may support several surfaces; no surface owns an exclusive agent. Feature code must not bypass shared decision policy to publish unsolicited output or to inspect private data.

- EX-I1. Messaging, calls, media, gestures and ordinary human activities function independently of AI availability or participation. No AI action silently sends, edits or accepts on a person's behalf.
- EX-I2. Preserve useful feature identity. The living orb is one assistance feature, not the intelligence system or the mandatory gateway for every kind of help.
- EX-I3. Distinguish private assistance, AI-originated offers, actual human invitations and mutual commitments in semantics and presentation. No fabricated participation or implied endorsement.
- EX-I4. A single foreground proactive opportunity per viewer and interaction is the default arbitration behavior, not a ban on concurrent user-initiated activities. Passive availability may coexist without interrupting.
- EX-I5. Prefer meaningful human actions over content for its own sake. A discovery game is for people first; learning is authorized, secondary and correctable.
- EX-I6. Adult relationship type, stage, distance, current circumstances and actual boundaries guide all experiences. Do not equate intimacy with harm or assume consent from relationship labels.
- EX-I7. Quiet is a valid experience. Do not replace every empty surface with a suggestion or turn ordinary play into a lesson.

## 2. Feature responsibility map

The proposed assignments describe primary experiences, not mandatory screens or inference sequences. All consume the appropriate E02 context, E04 coordination and E07 feedback. Dimensions and capability IDs follow the approved documents.

| Surface | Primary human purpose | Relevant capabilities | Proposed direction |
|---|---|---|---|
| Chat and Photos chat | Talk, share media, express and listen | A01–A06, A10 as relevant | Preserve ordinary messaging; connect independent risk delivery and optional assistance |
| Living orb | Private, contextual guidance and optional wording | A03–A06, selected A09/A10 when appropriate | Preserve Recognise/Personalise/Guide/Express and presentation; separate risk cue eligibility from its ordinary scheduler |
| Home | Shared presence, spontaneous connection, easy access to shared activities | A06–A11 | Preserve avatars, gesture arc, activity bubbles and existing launchers; add coordinated, low-interruption access to eligible experiences |
| Exchange | Invite someone into a discovery or shared experience | A06–A11, A12 through outcomes | Expand from question-centric offers to a flexible experience/invitation lifecycle |
| Existing games, questions, quests and play | Enjoyment, mutual discovery, creative collaboration and growth | A06–A09, A12 | Preserve distinct game mechanics; coordinate premise selection and actual outcomes across features |
| Perspective | Deliberate understanding, self-expression and perspective exploration | A03–A05, A09 | Refocus on actionable, private, evidence-aware help rather than static verdicts |
| Continuity | See and manage actual shared plans and unfinished activities | A10–A11 | Add logical continuity access through suitable existing surfaces; not a mandatory new navigation tab |
| Notifications and activity feed | Reach a person when separately authorized and worthwhile | E06 delivery of approved decisions | Preserve ordinary message/call delivery, coordinate optional AI offers separately |
| Knowledge review and preferences | Understand, correct and control what Staie uses | A12 proposals, E02/E07 ownership | Provide accessible owner controls; do not expose hidden partner records |

A01/A02/A12 are not visible personas. A12 cannot require a user to open a knowledge screen before playing; A02 can assess eligible events without any assistance panel mounted. A capability's output is not necessarily a card: it may be a selected activity, clarification opportunity, reminder, or simply no output.

## 3. Chat, private guidance and immediate assistance

### 3.1 Preserve the current orb

The current `ChatAssistance`, `LivingOrb`, `IdeaPanel` and private assistance flow support contextual guidance, reflection, optional words, alternative approaches and deliberate rephrasing. This is a valuable communication-skills experience. Preserve the current renderer, semantic skill cues, selected-message navigation, reflection field, draft transfer controls, and user-authored final message. Refactoring internal routing must not silently remove these behaviors. Existing accessibility, gesture direction, scroll preservation and per-thread draft behavior are regression contracts.

The orb's ordinary behavior should remain gentle: at rest, available on demand, or showing a relevant selected opportunity. The user can open it when they want help, ask for a different approach, request wording, use their own words, close it or dismiss the offer. Guidance must remain valuable without requesting wording. Optional wording is never automatically added to a draft or sent. Explicitly asking for expression assistance need not wait for a proactive opportunity or an incoming message. An existing unsent draft must not be overwritten without the user's choice.

The Recognise/Personalise/Guide stages are useful as a compatible specialist composition; they do not become the global orchestration pipeline. An explicit request for a simple rephrase must not be forced into an unrelated interpersonal lesson. Preserve the person's meaning unless they choose to change it.

### 3.2 Distinct immediate-assistance mode

Independent risk processing belongs to A02 and the immediate lane (OR-I2), not the orb's connection-opportunity search. The experience must distinguish time-sensitive communication support from a playful or curiosity cue. A user should be able to notice and access relevant private help without requiring them to inspect every ordinary orb suggestion. The proposed delivery mechanism is a distinct, nonblocking assistance state or cue anchored near the relevant interaction when appropriate. It may reuse the orb's visual system or another restrained treatment; exact visual design is deferred. This is a mode of delivery, not a new omnipresent assistant or a message gate.

Before sending, if authorized assessment of a draft is ready while it is still current, E04 may select a proportionate private cue. Sending always remains available and does not wait for inference. If assessment is incomplete when sending occurs, committed-message assessment remains independent; a post-send result may offer reflection, clarification or repair if still relevant. It must not pretend to have prevented a message already sent or automatically retract it. Fast sending, short wording, consecutive authored messages, edits and voice transcript availability cannot be excluded simply because ordinary guidance is unavailable. Actual eligibility depends on the approved processing permissions.

A recipient's support is separate from the author's support. Neither sees the other's private warnings, drafts, risk classifications or coaching decisions. If language could reasonably be playful or ambiguous, the assistance can acknowledge uncertainty, suggest clarification or stay quiet. No personality labels, moral grading, shared conflict banners, automated apologies, or partner surveillance. Where there is a serious safety concern, do not pressure reconciliation, confrontation or mutual activity; the person retains their options and appropriate support can be offered privately.

Ordinary delivery pacing may limit repeated visible interruptions, but cannot suppress eligible independent assessments or explicit requests. If an event becomes stale, withdraw the cue rather than present obsolete advice. Do not report that a conversation is safe merely because no cue appeared. The selected response may be quiet, unavailable, deferred or presented, as specified by Phase 5.

### 3.3 Natural everyday communication

A missed bid, an achievement, a spontaneous joke, a difficult explanation, a request for space and a natural ending are not the same kind of opportunity. A05/A06 can surface a timely act such as listening, curiosity, acknowledgment, appreciation or creative play. The system should not insist that every partner message requires an answer or that a quiet conversation needs rescuing. A natural ending ends without a new unsolicited question. Explicit requests remain available regardless of recent optional offers.

## 4. Home and shared gestures

Home already centers shared presence and gestures. Preserve the user-approved focal composition, avatars, floating gestures and existing activity affordances. Intelligence adds meaningful opportunities to the existing experience rather than crowding it with six agent cards, relationship metrics, endless feeds or always-visible coaching. A gesture that a person chooses to send remains their gesture. Staie may propose one when appropriate, but cannot impersonate the sender or automatically reciprocate.

Distinguish a private suggestion (only the authorized viewer can see it), a shared AI-originated offer (visible only if independently shareable and authorized for both), and a human invitation or sent gesture (created by an explicit action). They must not be visually interchangeable even if they reuse the same spatial grammar. A private proposal never floats above another person's avatar in a way that implies that person sent it. Shared activity bubbles should represent genuine shared activity state rather than private inference about the other participant.

Home may provide a passive entry point for a ready experience, an active invitation or a relevant plan. E04 chooses whether a timely offer merits foreground presentation. Existing Home activity access remains usable with no AI context and no proactive permission. A user can deliberately request a fresh experience instead of waiting for AI initiation. Exact placement, animation, badges, count and transitions are UI design decisions, not prescribed by this document. Do not expose private content on shared screens or during workspace switch.

## 5. Exchange as an experience system

**Approved clarification.** [ADR-019](11-DECISION-LOG.md#adr-019--m4-accepted-and-m5-authorized-with-exchange-clarification) governs tiers, free negotiation, refunds and voluntary participation across all formats.

### 5.1 Restore the original scope

Exchange should support the human desire to do something together, not merely ask increasingly deep questions. The existing light/medium/deep question system remains one legitimate experience format. Preserve the ability to exchange questions, receive answers, and exercise existing participation choices. Expand the candidate and invitation contracts so Exchange can express challenges, dares, games, creative projects, learning activities, mutual discoveries, rituals and real-world activities.

The experience may be a moment of conversation, an in-app interaction, an asynchronous task, a scheduled real-world experience or a longer-running collaboration. Do not equate depth with intimacy or with a requirement to disclose something sensitive. A playful low-disclosure activity can be valuable; a meaningful shared project may require no personal question at all. Use the existing effort tiers, invitation charge and completion rewards for expanded formats under ADR-019. No reward should coerce disclosure, agreement, or acceptance of an invitation.

### 5.2 Experience proposal contract

| Field group | Minimum information |
|---|---|
| Identity | Experience or candidate ID, revision, relationship scope, origin and permitted audience |
| Human value | Objective, premise, dimensions served, why it is a useful possible experience (internal evidence or novelty provenance) |
| Format | Conversation, game, creative collaboration, challenge, learning, real-world or hybrid; extensible, not a fixed template list |
| Participation | Required participants, each person's optional role, individual choices and acceptance state |
| Feasibility | Remote/in-person/asynchronous mode, time/effort estimate if known, materials, cost or prerequisites when relevant, unknown assumptions |
| Interaction | Human-facing title/description, concrete first step, available actions, optional progression and completion conditions |
| Boundaries | Relationship fit, authorization, privacy, adult consent, optional sharing, safe participation and ability to stop |
| Lifecycle | Proposal, invitation, participant response, active/paused, completion/cancellation/expiry, links to continuity and actual outcomes |

This is a logical extension of Experience and Candidate in Phase 2, using Phase 5 reservation and validity contracts. A08 can elaborate a selected premise, but cannot invent agreement, schedule participants without authorization, charge resources or publish an invitation. The system may ask one relevant question if feasibility is genuinely unknown, or offer something that works remotely without presuming location. The human-facing description should explain what they can actually do, not merely name a category.

### 5.3 Invitation and participation journey

1. A person explicitly asks for an experience, or an authorized proactive decision makes an experience available. The AI-created premise is labeled as an idea, not a message from their contact.
2. The person previews the idea, selects an alternative, edits appropriate details, chooses their own contribution, declines or chooses to invite the other participant. Preview is not an invitation.
3. An explicit invite action creates a human-originated invitation and uses ordinary authorized delivery. An independently authorized shared AI offer can invite both to opt in without falsely attributing initiation to either.
4. Each required participant chooses to accept, decline, request a change, postpone or leave it unanswered. A changed material premise/time requires renewed relevant assent; one person's acceptance is not mutual agreement.
5. A mutually accepted activity can be active immediately or scheduled if the participants agreed on timing. The activity provides a clear next action and preserves progress as appropriate. The system does not need to be continuously online.
6. Completion is recorded based on actual participant action or explicit report, not a clock or AI assumption. Reflection and sharing of results are optional. A participant can exit or cancel within the relevant mechanics without guilt or relationship penalties.

Proposed lifecycle: `preview → invited → response_pending → accepted/active → completed`, with `declined`, `withdrawn`, `expired`, `paused` and `cancelled` branches. An accepted multi-person activity may link to Phase 6 continuity work. Use per-person participation state; shared activity lifecycle does not reveal private reasons for a decline. Repeated invitation delivery requires current authority and an actual relevant human action, not an agent's attempt to increase acceptance.

### 5.4 Illustrative experiences (not static templates)

- Long-distance friends: record short audio clips of an unusual local sound, exchange them later and guess their origins. No assumption of being in the same city or available simultaneously.
- Siblings: each chooses a childhood object or memory to reinterpret through a drawing, joke or story. If memories are sensitive or unknown, choose a neutral premise instead.
- People newly dating: choose a light collaborative hypothetical or imaginative outing; the invitation respects the actual pace of their connection rather than imposing romantic intimacy.
- Established adult partners: a mutually appropriate playful or affectionate activity may include adult themes when requested or explicitly welcomed and authorized. No assumption of consent, physical presence or interest; no unsolicited explicit material on shared or public surfaces.
- People with contrasting tastes: each creates a miniature experience from the other's perspective and compares what they discovered. Understanding is the aim, not agreement or a winner.
- Two new contacts with almost no history: invent a useful object for an improbable environment together. The idea is worthwhile without requiring a personal fact.

These demonstrate diversity of format, duration, personal depth and logistics. They are test fixtures and not the source of production creative generation.

## 6. Games, questions, quests and discovery

Keep the distinct mechanics of existing games and shared activities. A game is not a disguised questionnaire. Use A07 to identify a worthwhile discovery premise, A08 to design or adapt the experience and A09 where constructive challenge or learning is genuinely helpful. A12 proposes learning only from actual authorized outcomes. The game generator consumes shared eligible exposure and pending opportunity information; do not feed a private coaching disclosure into a shared game.

| Existing feature | Intended value under unified intelligence |
|---|---|
| Daily/Duo questions and Prompt Deck | Discover specific tastes, stories, values, unusual ideas and differences; not a repeated list of known interests |
| Pass the Ball | Reciprocal participation and collaborative conversation; preserve turn ownership |
| Teach Me | Introduce each other's worlds or learn something neither already knows |
| Two Truths | Playful discovery without demanding disclosure or promoting every answer into a lasting fact |
| Silly Deck | Preserve humor, imagination and chemistry when content moves to Prompts under §6.2 |
| Quests | Voluntary longer-form practice, learning or shared creativity; avoid obligation or relationship scoring |
| Time Capsule and Photos | Preserve genuine shared memories and voluntary sharing; do not assume hidden content is authorized for AI |
| Call activities and shared gestures | Enable real-time connection and play; ordinary participation remains independent of AI |

The system should support both choosing an existing game with an intelligently selected premise and a more open-ended generated activity. The latter must have validated usable interaction mechanics. A generated idea cannot claim a feature exists when it does not. A user can always choose a familiar activity again. Accepted recurring rituals are meaningful continuity, not unwanted repetition. Explicit feedback about a game or an activity can guide future choices; merely playing it is not evidence that the category is a favorite.

### 6.1 Reusable interactive experiences

**Approved product requirements · ADR-023 · design pending.** After M7 and before M8, hold a dedicated owner design review covering the reusable specification, branded component capabilities, execution model and integration contracts. Obtain explicit approval before implementing any part of the expansion. Extend the responsibilities of A07–A09, E01–E07 and K05–K07 within their existing boundaries. The following defines outcomes. Schema, runtime and migration choices belong to that review.

Staie must be able to invent a new way to play, including new combinations of mechanics. Merely changing text or describing an activity is insufficient. A discovery, moment or shared context can inspire a design. Preserve the reusable mechanics separately from each play’s fresh content, participants, contributions and results. Replay must never import private information from the inspiring context. Independent novelty remains possible.

Use a validated, composable specification interpreted only by supported Staie components. Require safe bounds, validated actions, transitions, audiences and completion conditions. Reject unsupported interactions before presentation. Never execute generated scripts, markup or arbitrary UI instructions. E01 owns authoritative state, E02 authorizes context, E04 arbitrates eligible ideas, E06 renders supported interactions and E07 separates actual exposure, human participation and authorized learning.

Support interactive and illustrative experiences with text inputs, choices, private contributions and controlled reveals, rounds, branching stages, counters, collaborative creation, optional contextual AI assistance, single and multiple photos, audio or song submissions and other supported media. Adapt the controls to the specification. A five-photo contribution needs upload controls for all five, a visible submission count and a completion action tied to the required count. This illustrates composition and does not define a template library.

### 6.2 Home, collection, play and Exchange

- An authorized shared experience created proactively may appear on both Home screens. Preserve private initiative when appropriate. A permitted notification opens the intended experience after a fresh audience and validity check. No private preview, answer or AI session leaks to another viewer.
- Retain generated experiences in a simple, appropriately scoped collection even if nobody starts them immediately. Availability does not imply acceptance or continuing permission to interrupt. No progress dashboard or separate lifecycle-management sections.
- Fold Playful/Silly Deck content into Prompts and replace its wheel position with **Experiences**. Keep the existing wheel navigation. Existing and generated games each have a dedicated interactive surface holding their questions, answers, contributions, media, reveals and results. Chat can link to play. The game must work independently of a chat thread.
- Light, medium or deep Exchange may invite someone to play when appropriate. Reference the same experience and play record across surfaces. Render its actual controls, submission counts and completion requirements from Exchange too. Direct participation is independent of diamonds. Preserve ADR-019 costs, free negotiation, declines, refunds, rewards, consent and retry behavior. No new prices or payouts.

### 6.3 Constellation

Replace the Answers calendar with **Constellation**, the shared visual history of all completed games and experiences. Plot day of month horizontally and time of day vertically. Each completion is a glowing bubble with its corresponding icon. Delicate luminous lines connect bubbles chronologically. Selecting one opens the full authorized record with original answers, contributions, media and results. Preserve historical access and navigation to previous months.

On opening, draw on the approved orb’s dust particles. Bubbles appear and fall smoothly into position, lines trace in order, and the constellation briefly glows before settling. Keep controls accessible by label and keyboard throughout. Present shared memories without scores, performance targets or engagement pressure.

Review time zones, same-time overlaps, missing or removed media, incomplete older records, previous months and retention at the design checkpoint. The current rolling play archive cannot guarantee complete history. Inventory surviving sources and preserve original access before replacing any route. Never manufacture timestamps, outcomes or missing records.

## 7. Perspective and communication development

The legacy Perspective/Meaning, Questions, Patterns, Notes and Lenses concepts mixed shared interpretation, retrospective insights and communication coaching. The updated orb already moves much of live help into private per-viewer assistance. Do not restore the old shared analyst just to populate Perspective. During migration, audit which components are actually reachable, how their data is stored, and which user-created notes or archives remain valuable. Preserve user-owned history and access subject to privacy, and retire duplicate or misleading AI displays only after an approved replacement and migration plan.

Approved responsibility: a user-controlled space to explore a conversation or their own communication, outside the pressure of a live reply. It can help them clarify what is uncertain, understand plausible interpretations grounded in actual words, articulate an intention, formulate a natural question, explore another point of view or reflect on a communication skill. It is not a verdict about what the other person really meant. Two participants can ask about the same exchange and receive different assistance using their own authorized perspective. Shared conversation evidence is not permission to read the other's hidden private reasoning.

Useful experiences include selecting an ambiguous message and exploring several plausible readings, deciding what to ask directly, or requesting help expressing a difficult idea without inventing intent. A user's correction should update the relevant interpretation and eligible memory. A learning suggestion can be constructive without telling a person that their identity, attachment style or relationship is defective. Existing pattern data is historical evidence of limited scope, not a reliable personality or relationship score. Do not present aggregate labels such as the less caring person, the toxic partner or the better communicator. Any retained pattern view needs concrete evidence, uncertainty, correction and private scope. The privacy phase governs review and access. No requirement to restore Meaning View or create an agent-to-agent mediator is implied here.

**Product-owner clarification (approved 2026-12-28):** Perspective is a dedicated new screen accessible from inside Chat and from Home, with an animated element visually related to the orb, contextual guidance and a private conversational interface for the user to discuss the guidance further with their agent. Home opens the explicitly selected relationship; Chat may carry a selected message or conversation reference. The agent uses the existing coordinated capabilities and scoped knowledge, not a separate unrestricted profile or covert mediator. History, learning and sharing are governed by Phase 8. See ADR-024 for the approved presentation.

**M7.1 approved under ADR-024.** Follow the [dedicated design studies and legacy preservation assessment](M7-PERSPECTIVE-REVIEW.md) with an enlarged starting orb that settles smoothly into its compact conversational size. Keep the existing motion under ADR-022, branded atmosphere, typography and individual controls. Omit the enclosing glass panel. Preserve existing archives in place.

## 8. Continuity and shared initiative

Continuity is a system responsibility with a human-visible way to retrieve and manage real plans. A lightweight entry point through existing Home or Exchange/activity areas is proposed, not a mandatory calendar or separate management dashboard. Show only meaningful, currently authorized state. Distinguish a proposed idea, pending invitation, mutual plan, active experience and completed item. Offer optional reminders and follow-up only under the authority specified in Phase 6. Human choices to edit dates, cancel, finish, decline, defer, or request a reminder must be possible without navigating a chat transcript. The user's own private reminders remain separate from shared commitments.

Example: two long-distance friends agree to a creative project on Sunday. The commitment exists beyond either device's chat session. One friend privately receives an appropriate opportunity to initiate it. The friend can invite the other, choose a different time or defer. The other friend does not see a private initiation score or the AI's reasoning. If both agreed and one later reports completion, the corresponding work is reconciled with appropriate shared evidence. If actual completion is unknown, Staie does not invent it. No one is penalized because they are less active in Staie or because they contributed outside it.

## 9. Delivery and human action contracts

The following map Phase 6's gradient and Phase 5's immediate lane to observable surface behavior. They are not mandatory escalation levels or final visual designs.

| Delivery state | Experience | What counts as exposure |
|---|---|---|
| Quiet | Ordinary UI unchanged | None |
| Prepared | Candidate retained internally for revalidation | None |
| Available | Discoverable entry point or content when opened by the viewer | Generic affordance alone is not exposure to a premise; record actual premise display |
| Timely offer | Contextually appropriate, dismissible private or authorized shared offer | Record actual visible offer by audience, once per presentation identity |
| Notification | Separately authorized reminder/offer with minimal safe preview | Dispatch distinct from display; unknown OS display is unknown, not seen |
| Immediate cue | Private, proportionate communication support available near relevant interaction | Record actual cue/assistance display separately from assessed event; no inference that it was read |
| Deliberate request | User opens requested help, play or exploration | Record presented content only, independently of optional-offer pacing |

A surface receives an approved presentation envelope: decision/candidate ID, audience and scope, validity/consent version, display mode, safe content, allowed actions, expiry or revalidation condition and presentation identity. Runtime controls action eligibility and identifiers. The surface must verify current relationship, viewer, consent and revision before display and actions. Shared audiences may require separate actual-presentation records. Private exposure stays private; use only authorized cross-feature comparisons. Never reveal that a similar private idea was shown to someone else.

Record `ready`, `dispatched`, `presented`, `opened`, `dismissed`, `accepted`, `declined`, `completed`, `corrected`, `failed`, `withdrawn` or applicable states as distinct events. Duplicate rendering, app reload, scroll virtualization or a push retry must not multiply exposure or acceptance. If a candidate is never displayed, release its reservation without recording exposure. Track cue display separately from full assistance content when the cue does not reveal the underlying premise. Record no assumed reason from nonresponse. A user's dismissal of an unsolicited card does not cancel a separately agreed plan. Dismiss, decline, defer, cancel and correction have different semantics. Do not make declining harder than accepting; no negative language or obligation for ignoring optional assistance.

Notifications are not a substitute for in-app intelligence. Preserve ordinary communication notifications independent of optional AI settings. Deep links must revalidate viewer, relationship, invitation status and consent before opening. If the item was completed, revoked, removed or expired, do not expose old private content or restart it. Privacy-safe fallback is required; exact lock-screen policy is Phase 8. No notification cascade after an outage, no push escalation because an idea was not opened, and no creative notification whose only purpose is increasing app engagement.

## 10. Knowledge controls, adult context and accessibility

Provide a discoverable way for an owner to review and correct relevant knowledge and control personal learning and proactive behavior. Distinguish the person's stated preferences from tentative observations. Present source/uncertainty when useful and permitted; never expose another participant's private evidence or hidden notes. Correcting a claim should stop obsolete personalization and reconcile pending offers. Choosing to share a preference is a separate explicit action; accepting a game or editing wording is not blanket permission to export knowledge. Preserve current per-contact settings and separate proactive/draft choices until Phase 8 defines any migration. Permission is checked at processing and delivery, not only in settings UI.

Support different adult relationships and actual interaction styles: affectionate, playful, intellectual, practical, sexually intimate, quiet or any combination. Do not default to romance, treat siblings as dating, imply nearby physical access for distant participants, or infantilize consensual adults. Relationship labels provide context but never establish consent. Do not infer identity or preference from a single interaction. Requested adult expression and appropriate intimacy support remain within actual consent and applicable provider/safety boundaries; unsolicited exposure to explicit content is not a feature requirement.

All experiences should have accessible controls, clear focus and labels, keyboard navigation where applicable, small-screen layout and non-motion alternatives for meaningful information. Do not rely only on orb color, motion, haptics or sound to distinguish a communication cue. Preserve the approved Astral Nebula and smooth transitions at full motion, including when a host advertises reduced motion. ADR-022 excludes a separate reduced-motion mode or suppression logic. Equivalent information and actions must be available through labels, focus, keyboard and assistive semantics. A user should not need to inspect multiple screens to find an active invitation or decline one. Failures for explicit requests should be recoverable in the relevant surface; background failures must not produce misleading verdicts or filler. Messaging, human-authored activities and existing archives remain usable during AI outage.

## 11. Technical integration boundaries

The following is a planning map grounded in the earlier static audit, not a fresh execution of every component. Phase 10 must verify actual active routes, current deployed build, data ownership, provider contracts and feature behavior before implementation.

| Source area | Preserve / integrate |
|---|---|
| `src/components/TalkSpace.jsx`, `PhotosSpace.jsx`, `components/assistance/*` | Preserve chat, quote, draft, media and orb experience; integrate selected delivery modes without coupling messaging to inference |
| `src/hooks/useCommunicationAssistance.js`, `src/lib/assistanceTiming.js`, `functions/assistance/*` | Preserve scoped interactive guidance and validity controls; move global eligibility and cross-feature decisions to unified orchestration |
| `src/components/HomeSpace.jsx`, `HomeActions.jsx`, `SharedGestures.jsx`, `SharedActivityBubbles.jsx` | Preserve existing focal visual language and human gestures; integrate authorized experience state and voluntary entry points |
| `src/components/ExchangeSection.jsx`, `src/lib/exchangeEngine.js`, `discovery.js`, `playGenerator.js` | Retain working questions and activity paths; integrate shared context, candidate selection, invitation lifecycle and additional experience formats |
| `DailyQuestion.jsx`, `PromptDeck.jsx`, `PassBall.jsx`, `TeachMe.jsx`, `TwoTruths.jsx`, `SillyDeck.jsx`, `QuestsSection.jsx`, `TimeCapsule.jsx` | Inventory current mechanics, preserve value, route outcomes and learning through approved contracts |
| `PerspectiveSpace.jsx`, `MeaningPanel.jsx`, `PatternsPanel.jsx`, `MemoryPanel.jsx`, `QuestionsPanel.jsx` | Audit active routes and historical data; replace unsupported or duplicated AI analysis with private, actionable experience; no automatic deletion |
| `src/lib/reminders.js`, `functions/index.js`, notification and deep-link components | Preserve ordinary notifications, integrate due-work validity, consent-aware optional delivery and deduplication |
| `src/lib/firestoreSync.js`, `useBridgeStore.js`, workspace selection and rules | Verify multi-contact isolation, durable state and explicit permission boundaries across all experiences |

Do not create a separate private data reader per feature, duplicate candidate generator with its own local global policy, or retain legacy AI calls unnoticed. Reuse compatible features via adapters; old and new routing must not deliver the same unsolicited opportunity simultaneously. No change to native notification widgets, call mechanics, reward economy, graphics, navigation, current settings or production data without implementation review. Existing deployed runtime remains reported by the owner; the current source baseline was not re-fetched or executed during this phase.

## 12. Behavioral acceptance requirements

These are logical acceptance contracts. Phase 9 will turn them into executable and human-evaluated fixtures. They supplement, not replace, prior B/KM/AR/OR/PI requirements.

| ID | Expected behavior | Trace |
|---|---|---|
| EX01 | Messaging, media, calls and ordinary gesture use remain available when AI is unavailable or disabled. | C01, C17, OR-I1 |
| EX02 | The resting orb remains accessible on demand; no need to wait for an incoming message or ordinary opportunity. | C17, OR11 |
| EX03 | Selected orb guidance is valuable without generated wording; explicit wording is optional and never sent automatically. | C01, C03 |
| EX04 | Draft transfer preserves existing draft unless a user chooses append/replace; stale result cannot overwrite another thread. | B15, OR-I1 |
| EX05 | Authorized short/consecutive authored-message assessment works independently of orb visibility or ordinary cooldown. | B01, B18, OR-I2 |
| EX06 | A relevant immediate cue can be presented without requiring reply generation, blocking send or revealing it to the contact. | C04, C12 |
| EX07 | Fast send before draft assessment completes does not cancel committed-message coverage; post-send help is contextual and voluntary. | OR-I2, B17 |
| EX08 | Playful profanity and ordinary adult interaction do not automatically trigger conflict cues; uncertainty remains explicit. | B02, B11 |
| EX09 | Natural chat ending, request for space or decline does not trigger a new unrelated activity just to continue engagement. | B12, B20 |
| EX10 | Home preserves gestures and activities without treating AI output as a gesture from the other person. | C01, C17 |
| EX11 | A private opportunity is never displayed on a shared surface or another contact's workspace. | C12, B15 |
| EX12 | Concurrent optional offers across Home and chat coordinate foreground attention; deliberate requests remain available. | OR11, OR12 |
| EX13 | Exchange can propose feasible non-question experiences, including remote, asynchronous and longer-running formats. | C13, B10 |
| EX14 | Previewing an experience creates neither a human invitation nor a commitment. | PI-I1, C01 |
| EX15 | Explicit human invitation is distinguished from AI-originated shared offer; no invented authorship. | OR23, PI26 |
| EX16 | One person's acceptance does not create mutual agreement; material changes require appropriate renewed assent. | PI-I1 |
| EX17 | Decline, defer, cancel and completion have distinct effects. Only ordinary Exchange declines follow the weekly allowance and existing charge in [ADR-019](11-DECISION-LOG.md#adr-019--m4-accepted-and-m5-authorized-with-exchange-clarification). Negotiation and boundary-setting stay free. | C16, B20 |
| EX18 | Questions, games and expanded experiences work independently of durable learning. Preserve the economy and effort tiers under ADR-019. | C17, C10 |
| EX19 | Sparse context produces enjoyable activity variety; cross-feature semantic repetition is coordinated within scope. | B06–B08, KM10 |
| EX20 | Different preferences enable curiosity and constructive exploration without demanding agreement. | B09, C07 |
| EX21 | Same ambiguous conversation receives viewer-specific, evidence-aware private help, not shared intent verdicts. | B03, C12 |
| EX22 | Perspective does not resurrect shared cached labels or unsupported psychological scores. | C02, C12 |
| EX23 | A knowledge correction changes relevant future assistance without exposing partner-private evidence. | B16, KM lifecycle |
| EX24 | Shared plans can be found and managed without requiring either person to remember chat history. | C14, B13 |
| EX25 | Private reciprocal initiative creates a human opportunity without exposing comparison or assigning blame. | B14, C15 |
| EX26 | Prepared, presented, opened, declined and completed states remain distinct; unshown generation is not exposure. | OR13, PI22 |
| EX27 | An ignored creative offer does not escalate into push or another feature; explicit continuation remains possible. | PI23, C16 |
| EX28 | A stale notification or deep link cannot disclose expired/revoked information or resurrect an activity. | OR16, PI24 |
| EX29 | Multi-device re-render and retries cannot duplicate a presentation or charge/acceptance action. | OR18, PI21 |
| EX30 | Permission revocation withdraws affected offers and disables affected processing, while ordinary messaging continues. | B20, C12 |
| EX31 | Immediate support and user controls are understandable without relying solely on color, movement, sound or touch gestures. | C17, C18 |
| EX32 | Explicit request failures are honestly recoverable; absence of a cue never represents a validated finding of safety. | B17, OR-I4 |
| EX33 | Siblings, distant friends, dating and established adults receive contextually appropriate experiences without romantic assumptions, invented proximity or coerced intimacy. | B10–B11, C11 |
| EX34 | Existing user-created archives, notes and activity state are not destroyed merely because the legacy AI route is retired. | C17, C12 |
| EX35 | Perspective is accessible from Chat and Home and provides animated presence, contextual guidance and a private agent dialogue scoped to the selected relationship. | ADR-009, C12 |
| EX36 | Staie can compose genuinely new playable mechanics and reuse them with fresh content independently of their original context. | C06–C08, PI09 |
| EX37 | Only validated, supported mechanics render through branded components with interaction-specific controls, privacy, counts and completion. Arbitrary generated code cannot execute. | C12, C17, ADR-023 |
| EX38 | Shared Home offers, private initiative, reusable collection access and authorized notification targets preserve audience, source and experience identity. | PI21–PI24, EX10–EX12 |
| EX39 | Prompts absorbs Playful content, Experiences takes its wheel position and every game has its own playable interface and results. | C17, ADR-023 |
| EX40 | Any Exchange tier can link to the same playable experience with its required controls. Direct play is diamond-independent and invitation economics remain unchanged. | EX17–EX18, ADR-019 |
| EX41 | Constellation preserves chronological access to completed shared records across months with day/time axes, icon bubbles, traced connections and a settling arrival animation, without scoring. | C12, C17, EX34 |

## 13. Approved decisions

- [x] Keep ordinary messaging and existing shared interactions central. Treat the orb as one preserved private assistance experience within the broader system.
- [x] Provide distinct, private, proportionate immediate-assistance delivery independent of ordinary orb opportunity eligibility; do not reintroduce blocking sends.
- [x] Preserve Home's shared presence and gesture design; integrate opportunities without building a new AI dashboard or disguising private suggestions as partner actions.
- [x] Restore Exchange's broad experience scope through an extensible invitation and participation lifecycle, including external and longer-running activities; preserve existing question mechanics pending separate economy review.
- [x] Integrate existing games, quests and play through shared candidate, exposure and learning contracts while preserving their mechanics and human enjoyment.
- [x] Provide a dedicated Perspective screen from Chat and Home with animated intelligence presence, private guidance and private agent dialogue; audit historical data and routes before retiring obsolete interfaces.
- [x] Provide lightweight continuity access through suitable existing surfaces; make human invitation, assent, completion and optional sharing explicit.
- [x] Adopt presentation/outcome contracts, privacy-aware delivery, clear voluntary controls, accessibility and independently functioning ordinary experiences.

## 14. Deferred choices and next phase

Phase 8 finalizes permission scopes, default settings and review flows; sent/draft/voice processing and learning authority; private and shared disclosure, adult boundaries, revocation, provider handling, retention and deletion; and notification previews. Phase 9 defines executable behavioral tests and qualitative evaluation of interruption, creativity, communication value, cross-feature learning and accessibility. Phase 10 determines adapter contracts, migration sequencing, current feature/economy audit, rollout and actual infrastructure. Visual designs, exact placement, notification cadence, reward economy, other new screens or navigation, orb urgency treatment and final copy remain unapproved. Perspective as a dedicated screen with Chat and Home entry points is approved. No production tests or changes were made in this phase.

**End of approved Experience Architecture.**
