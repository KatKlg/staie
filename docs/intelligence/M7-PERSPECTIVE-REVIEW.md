# Perspective · M7.1 design review

**Approved · 30 December 2026**

[ADR-024](11-DECISION-LOG.md#adr-024--perspective-implementation) supersedes two details in the original studies. Enlarge the starting orb and transition smoothly to its conversational size. Remove the enclosing glass panel.

[Experience requirements](07-EXPERIENCE-ARCHITECTURE.md#7-perspective-and-communication-development) · [Privacy](08-PRIVACY-AND-BOUNDARIES.md#4-perspective-private-conversational-intelligence) · [Master checklist](IMPLEMENTATION-CHECKLIST.md#m7--dedicated-perspective)

## Implemented Perspective

| Start | Dialogue | Edited preview |
|---|---|---|
| ![Starting screen with the enlarged orb above the prompt](assets/m7-start.png) | ![Compact orb beside guidance for the selected message](assets/m7-dialogue.png) | ![Review of the edited wording and destination before adding it to a draft](assets/m7-preview.png) |

These captures show the running mobile build in Chrome at 390 × 844. The thin strip at the top identifies the local emulator. All messages and model outputs are synthetic. See the [verification record](IMPLEMENTATION-CHECKLIST.md#m7-verification-record) for scope and outstanding checks.

**Original design studies**

Give the user one private conversation with Staie. Start with what they want to explore. Keep the selected person, the source of the conversation and the privacy boundary visible. Let them leave with a better question, a clearer intention, a draft or simply a decision to leave things alone.

## A conversation on mobile

| From Home | From a message in Chat | After requesting wording |
|---|---|---|
| ![A private start with Mira selected, no chat attached and optional message selection](assets/perspective-start.jpg) | ![Mira’s selected message, the user’s question and a grounded response inviting clarification](assets/perspective-dialogue.jpg) | ![Only the proposed draft appears in the transfer preview with a named destination and an option to keep it private](assets/perspective-preview.jpg) |
| The user can begin with their own thoughts. | The original words remain distinct from Staie’s interpretation. | The user approves exactly what will enter the composer. |

[Light theme at phone size](assets/perspective-light.jpg) · [Start](assets/perspective-start.jpg) · [Conversation](assets/perspective-dialogue.jpg) · [Transfer preview](assets/perspective-preview.jpg)

## Following up on desktop

![The user clarifies what they want to express. Staie offers an editable draft after that request.](assets/perspective-desktop.jpg)

These are static design studies rendered in isolated Chrome using synthetic dialogue. They show moments in a possible interaction. The examples serve only this review. The original studies used no live model, production data or running application.

## Entry and return

- **Home.** Put a small labelled Perspective chip beside the existing Continue shortcut, wrapping on small screens. Keep it available when there is no recent thread. Leave the game wheel, shared gestures and calls in place. Use the explicitly selected person. With no contact selected, require a choice before retrieving any relationship context.
- **Chat.** Add Perspective beside Notes & memory in the existing thread menu. Offer “Explore in Perspective” in the message actions and on relevant private guidance. Keep the current reply and quick-assistance swipes. Pass only an authorized reference to a thread, message revision or private guidance. Show what is attached and allow removal. Never silently include the chat draft.
- **Return.** Back, Escape and platform Back return to the exact originating surface. Use the existing [chat session](../../src/hooks/useChatSession.js) to preserve draft, reply target and position. End the private working session on exit. On account, link or generation change, clear it, cancel pending work and reject late results. Revalidate every deep link before loading its reference. On stale or revoked context, offer a fresh own-text session if permitted.

## Layout and motion

Use the [app shell](../../src/App.jsx), [theme](../../src/index.css), existing aurora, glass panels, Fredoka headings, Manrope text, wordmark, person avatar with initial fallback, reply quote, outgoing bubble and [Talk composer](../../src/components/TalkSpace.jsx). Retain the single column on desktop with a readable width. On mobile keep the header and private input reachable around the scrolling conversation and keyboard. History status opens the session controls. The private send button is named “Ask Staie”. It cannot post to the human thread.

The same [LivingOrb](../../src/components/assistance/LivingOrb.jsx) and [Astral Nebula renderer](../../src/components/assistance/StaieOrb.js) provide the animated presence. Start with one enlarged sphere above the first question. As dialogue begins, ease the same sphere into its 32 px size beside Staie’s latest guidance, leaving room for its dust. Keep the existing bounce, drift, particles and settling. Preserve the ordinary composer orb in Chat. No additional motion mode or disabled animation branch. Provide text for context, privacy, pending work, errors and completion, visible focus, keyboard and screen-reader access, and touch targets of at least 44 px. Verify large text, narrow screens and assistive use separately.

## What Staie can do here

1. **Start with the user’s aim.** The private session can start without a message. Revalidate scope server-side before reading shared context. A03 can distinguish the exact words, the user’s interpretation, plausible alternatives and what remains uncertain. Answer naturally, with a follow-up only where it helps. An ordinary ending, disagreement or a boundary can be a good outcome.
2. **Continue privately.** Use [Perspective mode](../../functions/intelligence/instructions/modes/perspective.md) and the existing orchestration. A05 supports connection, A09 helps explore another viewpoint and A04 handles wording on request. Invoke discovery or creative help when asked. Respect language, corrections, uncertainties and relevant authorized preferences. Keep A02 independent. No partner-private inputs, verdicts, diagnostic labels, agent-to-agent dialogue or relationship scores.
3. **Correct or forget.** “That’s not quite it” invites the user to explain in their own words. Update the session understanding. An explicit saved-memory correction or removal must go through the existing owner controls, invalidate dependent results and leave authored messages intact. A disagreement creates no personality claim.
4. **Transfer deliberately.** The user can revise wording, preview a specific artifact and destination, then add it to their draft. Preserve existing text or require a deliberate replacement. Keep private cancels the transfer. Recheck the target before insertion. Only Chat can send, following a separate human action.
5. **Keep privacy visible.** History starts off. Settings separate review and deletion of owner-only, per-link history from personal learning and explicit private note saves. No automatic transcript or learning from a session. No partner-visible status, typing, notifications, room writes, shared exposure or game suggestions derived from private dialogue. An outage leaves the user’s input intact for retry within the session.

## Notes and archive preservation assessment

Source review at [d41c534](https://github.com/KatKlg/staie/commit/d41c53421a43d9af22f52ea1e0a80cc9bfc02627). A local relative-import walk from [main.jsx](../../src/main.jsx) reached 139 source files. This assesses the selected code path only. Installed older clients, data volumes, missing metadata and restoration remain unverified.

| What exists | Approved preservation decision |
|---|---|
| [ChatAssistance](../../src/components/assistance/ChatAssistance.jsx) and the Chat menus still reach [ConversationMemory](../../src/components/assistance/ConversationMemory.jsx) and [MemoryPanel](../../src/components/MemoryPanel.jsx). People can add shared notes and learnings, edit them and remove them for both. | Keep Notes & memory in Chat, its shared audience label and human controls. Keep the existing records in place. New private notes must never use this shared editor or its storage. |
| [Firestore sync](../../src/lib/firestoreSync.js) reads and writes whole memory documents at `rooms/{room}/meta/memory` or `users/{uid}/meta/memory`. [The store](../../src/stores/useBridgeStore.js) includes sharedNotes, learnings, facts, frameworks, profiles and outcomes. A single client can set `agreed: true`. Older entries can lack IDs, dates or authorship. | Retain their original namespace, ordering, text, attribution where available and audience. No copy into a new link or automatic memory import. Never infer bilateral confirmation from the flag. Keep unknown provenance unknown. Test simultaneous edits and old clients before any write-format change. |
| Earlier AI summaries, thread analysis, open questions, [patterns](../../src/components/PatternsPanel.jsx) and [lenses](../../src/components/FrameworksPanel.jsx) remain reachable. Some records include human edits. | Retain authorized historical access with clear origin and uncertainty. Keep human corrections and removal controls. Exclude old verdicts, derived labels, scores and unverified summaries from new live retrieval, even if an old record was edited. |
| [PerspectiveSpace](../../src/components/PerspectiveSpace.jsx), MeaningPanel, QuestionsPanel, ThoughtLab, useThreadAnalysis, useTurnAnalysis and agentOrchestrator are outside this entry graph. The [internal A03 task](../../functions/intelligence/runtime/registry.mjs) currently supports a bounded [private session](../../functions/intelligence/context.mjs) and a reflection. | Leave legacy modules dormant. Reuse scoped runtime tasks after approval. The existing internal task alone does not provide both entry routes, multi-capability dialogue, selected-message authorization, history controls or a transfer preview. |
| [Rules](../../firestore.rules) distinguish member-readable room data from owner paths. [Knowledge controls](../../src/components/assistance/KnowledgeSettings.jsx) review distinct private/shared partitions. [Local suggestion history](../../src/lib/assistanceHistory.js) stores comparison keys. | Room membership alone cannot authorize AI processing. Recheck current generation, actor, purpose, source revision, expiry and grants. Keep private session history separate from claims and comparison keys. No partner-readable trace of use. |
| [Answers](../../src/components/AnswersCalendar.jsx) reads the play archive. [Round writers](../../functions/intelligence/experiences/rounds.mjs) cap it at 90. Digests, Exchange, capsules, media, rewards and pending activities have separate lifecycles. | Leave those stores and routes unchanged for M7. Preserve every surviving record and original access rules. The later Constellation design must address the rolling cap and historical gaps. Never invent missing contributions, timestamps or results. |

**Before any switch** exercise two contacts with colliding IDs, owner-only records, historical shared notes, ambiguous authorship, edited AI summaries, hidden answers, stale deep links and an unsent reply. Compare authorized reads and stored records before and after navigation, correction, deletion, reconnection, logout, rollback and old-client sync. Verify independent history and learning grants, partner blindness, exact preview transfer and rejection after revocation. Keep shared notes accessible on rollback without reviving old analysis. The [M7 verification record](IMPLEMENTATION-CHECKLIST.md#m7-verification-record) distinguishes completed synthetic checks from open device, migration and release checks.

**Review outcome**

The owner approved the entry points, single conversation layout, optional draft transfer and in-place preservation plan. The [master checklist](IMPLEMENTATION-CHECKLIST.md#m7--dedicated-perspective) remains authoritative.
