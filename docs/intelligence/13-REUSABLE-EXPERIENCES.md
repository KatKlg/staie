# Staie · Reusable experiences

Approved M7X.1 under [ADR-026](11-DECISION-LOG.md#adr-026--experience-engine-and-delivery). The following X01–X10 requirements are the owner’s handoff. The source bindings below govern implementation. Status and evidence live only in the [master checklist](IMPLEMENTATION-CHECKLIST.md#after-m7--reusable-experiences).

## North Star

Staie must expand what people can discover, create, learn, enjoy and experience together.

The experience engine must enable intelligence to invent genuinely new playable experiences rather than merely select templates, generate questions or describe activities.

The engine must support creative exploration, humor, discovery, cooperation, competition, real-world adventures, artistic expression, shared learning and meaningful relationship experiences.

Experiences should feel like experiences, not conversations disguised as games.

Preserve the constitution, seven responsibility domains, existing orchestration, knowledge model, privacy boundaries, human agency and communication independence.

## X01 — Experience definition and reusable specification

Separate the following entities and lifecycles:

- **Mechanic:** A reusable composition of interaction rules and operations.
- **Experience definition:** A reusable game or experience design with its own identity.
- **Content instance:** The particular theme, objectives, assets, prompts, challenges and initial conditions used for one playthrough.
- **Play session:** An authoritative instance of an experience being played.
- **Contribution:** An attributable human or explicitly identified AI contribution.
- **Shared creation:** A persistent artifact or environment created together.
- **Completed record:** A historical record suitable for Constellation.

Define strict, versioned, machine-readable contracts for each.

An experience definition should express:

- Identity, title, description, intended experience and recognizable creative premise.
- Supported participants, roles and synchronous/asynchronous modes.
- Expected duration, effort, prerequisites and feasibility.
- Typed customizable parameters, defaults and valid ranges.
- Interface composition and scene references.
- Game state variables and ownership.
- Stages, rounds, transitions and available actions.
- Rules, objectives, completion and optional winning conditions.
- Visibility, contribution and reveal contracts.
- Optional adaptive host and participant opportunities.
- Asset requirements and fallback behavior.
- Replay and evolution behavior.
- Result and record presentation.

Separate structural mechanics from replaceable content. Do not equate replay with repeating identical questions.

The engine must accept novel compositions of supported primitives. Do not create a fixed enum of complete game templates that limits invention.

Definitions, mechanics and assets require stable identifiers, immutable versions and compatibility metadata. A running session pins the versions it uses. Evolution must not rewrite earlier playthroughs or destroy the original playable experience.

Implement validation for unsupported operations, incompatible components, invalid references, unreachable objectives, unbounded execution, invalid ownership and infeasible experiences.

## X02 — Adaptive branded interface composition

Build a reusable component registry that the intelligence can compose through validated specifications.

Support at minimum:

- Text, instructions, illustrations and structured content.
- Single-line and expanding multiline inputs.
- Single/multiple choices and configurable selection controls.
- Sliders, numeric values and color controls.
- Cards, grids, tiles, matching, sorting and ordering.
- Private contributions and synchronized reveals.
- Counters, required quantities and stage progress.
- Photo capture/upload, multiple photos, galleries and media playback.
- Audio recordings, audio files and appropriate song references.
- Drawing, collaborative canvases and movable objects.
- Interactive diagrams, connecting nodes and spatial arrangements.
- Timers, turn indicators, inventories, resource displays and game-specific scores.
- Contextual AI assistance, editable AI contributions and optional customization.

These are composable capabilities, not requirements that every experience use all of them.

The AI determines which supported components suit the experience and how they relate to game state. The application controls rendering, interaction validation, responsive layout and accessibility.

Reuse Staie's own typography, palettes, atmospheric backgrounds, components, buttons, panels, inputs, labels, icons and animation language.

Avoid generic form-builder appearance, arbitrary generated CSS/HTML/JavaScript, inconsistent visual identity and cluttered configuration interfaces.

Existing games that currently send their primary interactions to ordinary Chat should gain dedicated play interfaces containing their own questions, contributions and results. Natural discussion outside the game remains available in Chat.

## X03 — Composable 2D and lightweight 3D scene system

The engine must support interactive visual environments, not just cards and text.

Provide validated scene descriptions and reusable rendering primitives supporting:

- 2D and lightweight 3D scenes.
- Shapes, paths, sprites, models, materials and textures.
- Layers, groups, positions, rotation, scale and transformations.
- Drawing surfaces and collaborative compositions.
- Draggable, selectable and connectable objects.
- Characters, creatures, rooms, maps and environments.
- Terrain, sky, lighting, particles, weather and visual effects.
- Animation states and controlled interaction triggers.
- Hotspots, hidden objects, clues and reveals.
- Camera and scene navigation where appropriate.

Support procedural scene and character creation through typed, bounded specifications.

A character can be assembled from reusable geometry, parts, materials, parameters and animation capabilities. Allow customization of appearance, colors, clothing, accessories and other supported properties.

The intelligence should be able to create a new character or creature specification when existing assets are insufficient, within supported composition capabilities.

A room, landscape or world should be assembled from reusable assets. Its objects may acquire gameplay meaning through validated bindings.

Use an appropriate existing or compatible web rendering stack. Audit Staie's dependencies before adding a new renderer. Keep heavy 3D resources lazy-loaded and isolated from ordinary messaging.

Enforce resource limits for geometry, textures, scene complexity, draw calls, animation, memory and device capabilities. Dispose of unused resources and provide usable fallbacks.

Do not execute AI-generated shaders, JavaScript, arbitrary code or unrestricted scene scripts.

## X04 — General mechanics and rules engine

Implement a declarative, composable mechanics system rather than separate bespoke implementations for every invented game.

Support:

- Individual, simultaneous, alternating and collaborative actions.
- Private and shared state.
- Sequential stages, branching paths and bounded rounds.
- Selection, collection, matching, comparison and arrangement.
- Puzzles, clues, hidden information and reveals.
- Inventories, resources, counters and game-specific scoring.
- Strategic decisions and cooperative objectives.
- Timed and event-triggered transitions.
- Creative contributions and open-ended completion.
- Competition, winning conditions and outcomes where appropriate.

Use typed state variables, validated conditions and allowlisted effects.

Examples of permissible operations include setting a value, incrementing a counter, moving an object, adding an inventory item, checking required contributions, revealing authorized content and transitioning to an eligible stage.

The engine, not the model, evaluates rules and authorizes state transitions.

Use a server-authoritative reducer or equivalent transactional execution model. Clients submit intended actions; they cannot directly set authoritative scores, outcomes, completion, resource ownership or another participant's contribution.

Bound iteration, branching, state size and operation counts. Reject arbitrary expressions, code execution, unbounded recursion and model-controlled permission changes.

Use deterministic or recorded randomness where game consistency requires it. Preserve outcomes across devices, refreshes and reconnection.

Create a globally reusable mechanics catalog. Novel mechanics composed from supported primitives can be validated, normalized, versioned and reused across Staie users without transferring personal content, private context or relationship-specific parameters.

Do not confuse game scores with assessments of a person's character or relationship.

## X05 — Experience intelligence: designer, host and participant

Implement three distinct model responsibilities within the existing intelligence architecture.

**Designer**

Invent complete playable experiences from relevant relationship context, current opportunities, direct human requests, previous experiences, shared creations and independent creative exploration.

The designer should:

- Reason about the benefit and enjoyment of the experience.
- Consider different possible mechanics and combinations.
- Discover relevant catalog assets and mechanics.
- Create novel compositions where useful.
- Generate suitable initial content.
- Choose appropriate interaction types, roles, duration and effort.
- Respect actual circumstances, boundaries and feasibility.
- Return a structured specification that can be validated and executed.

Do not limit design to predefined activity categories. Support playful, competitive, collaborative, exploratory, artistic, intellectual and practical experiences.

Experiences can originate from proactive intelligence, explicit user requests, replay/evolution or previous shared creations.

**Adaptive host**

The AI may participate in execution at appropriate, declared points.

It can:

- Generate subsequent challenges from actual contributions.
- Introduce surprises, clues, twists and new creative material.
- Adapt subsequent rounds and difficulty.
- Respond to evolving circumstances.
- Develop an emerging fictional world or collaborative project.
- Decide that no intervention is necessary.

Use explicit host opportunities triggered by relevant game events, requests, stages or due conditions. Do not call the model for every interaction or run continuous indiscriminate inference.

The host proposes bounded, validated changes to eligible future content or state. It cannot retroactively alter outcomes, reveal private information, change authoritative scores, silently expand permissions or rewrite accepted obligations.

Changes affecting material rules, effort, costs or participation require the applicable human decision. Ordinary narrative surprises and anticipated adaptive mechanics do not require approval prompts at every step.

**Creative participant**

Staie may act as a character, collaborator, narrator, fictional opponent or contributor when the experience calls for it.

Clearly distinguish AI contributions from human contributions.

Where the mechanics permit, players can accept, edit, replace or regenerate AI-created material. Do not impose unnecessary confirmation on every creative contribution. Protect hidden clues, fair outcomes and other mechanics whose integrity requires limited editing.

Do not fabricate human answers, infer consent, impersonate the other participant or present generated fictional content as evidence about a person.

Integrate these responsibilities with A06–A12 and the existing orchestration rather than creating an unrelated chatbot system.

Update the actual runtime instruction architecture, task contracts, context assembly, provider routing and manifest. These behaviors must reach real serialized model requests, not exist only in documentation.

Use task-specific contracts and bounded handoffs, avoiding a large undifferentiated prompt on every action.

Preserve existing model-quality gates.

## X06 — Procedural assets, media generation and reusable catalogs

Implement an extensible asset architecture with three sources:

1. Existing developer-curated assets.
2. Runtime procedural composition through validated data.
3. Optional model-generated image and audio assets.

Prefer composition and reuse where appropriate without making reuse a hard restriction on originality.

### Asset contract

Define machine-readable metadata including:

- Stable identity and version.
- Type, category, descriptive tags and compatible rendering capabilities.
- Typed parameters, defaults, ranges and constraints.
- Dimensions, coordinate conventions and compatible layers.
- Attachment points, materials, transformations and animation states.
- Supported interactions.
- Dependencies, provenance, licensing and validation status.
- Audience, storage scope, content digest and resource requirements.
- Preview or thumbnail and fallback representation.

Separate trusted developer-authored renderer modules from runtime-generated asset descriptions and media files.

### Existing personal asset library

The owner already maintains a separate project:

https://github.com/KatKlg/asset-library

Its extraction workflow supports parameterized standalone Three.js, JavaScript, shaders, effects and Web Audio modules.

Use this as a potential curated asset source. Review the registry and extraction contract. Create an import adapter or documented package format compatible with the new catalog.

The actual rich asset collection is currently read from the owner's local library directory. Audit locally available authorized assets if present. Do not assume the public GitHub repository contains that collection.

Reuse compatible assets when genuinely available, verified and licensed. Do not fabricate imports, copy unreviewed code or make Staie depend on a developer-specific absolute path.

Do not modify the separate asset-library repository during this milestone. Its packaging and distribution improvements are a later review.

### Procedural creation

Support reusable parameterized components, composition graphs and procedural asset descriptions that can produce variations without media-generation calls.

The engine should be capable of assembling novel characters, creatures, objects, environments, maps, effects and sounds from supported primitives.

A newly created generic reusable asset may become part of the global catalog after validation. The platform should progressively become more creatively capable through actual use.

Prevent unbounded duplication. Use content digests, normalized descriptors, semantic lookup, compatibility checks and versioning.

### Asset scope

Maintain strict separation between:

- **Global:** Generic reusable creative assets available across all Staie users.
- **Relationship-shared:** Personalized creations, shared environments and relationship-specific material.
- **Private:** Unrevealed contributions, personal media and individual creations.

Global generation requests and promotion pipelines must exclude private dialogue, personal media, identifiable information, relationship-specific details and private contextual provenance.

Do not attempt to make private content globally safe merely by stripping account identifiers afterward. Produce generic assets through an appropriately isolated generation/composition path.

Validate quality, supported structure, privacy, safety, provenance, licensing and resource requirements before promotion. Reject or quarantine uncertain assets. Global catalog writes are server-controlled.

Apply equivalent separation to reusable mechanics.

### Generated images and audio

Implement provider-independent generation contracts and bounded asynchronous jobs, asset request manifests, result validation, storage, caching and lifecycle handling.

Support lightweight illustrations, experience covers, clues, objects, backgrounds and selected richer imagery. Support selected generated audio, ambient sounds, musical cues and experience-specific effects.

Use curated audio, procedural synthesis and reusable musical/sound elements where suitable.

Gemini/Nano Banana and audio-generation providers are potential integrations. Audit their current supported API capabilities and pricing before qualification. Do not assume free-tier availability or select a permanently fixed provider.

The model declares a creative asset requirement. The application controls whether and how to fulfill it.

Provide cost and resource limits, deduplication, cancellation, failure handling and optional asset fallbacks. If a necessary puzzle asset is unavailable, the engine must use a coherent alternate mechanism or keep the experience explicitly unready rather than presenting a broken game.

No live or paid generation calls are authorized in this milestone. Implement and verify the actual provider boundaries with injected fixtures and disabled production configuration. Clearly distinguish functional integration from qualified provider operation.

### Two creative-media phases

Phase 1 is the present M7X scope:

- Functional, visually rich composable engine.
- Reusable procedural 2D/3D assets.
- Customizable characters and environments.
- Audio library and procedural audio.
- Lightweight generated imagery capabilities.
- Selected richer imagery and audio generation capabilities.
- Self-expanding validated global asset and mechanics catalogs.

Do not reduce Phase 1 to an unattractive text-only prototype.

Phase 2 may expand advanced real-time generation, richer artistic capabilities and the private developer asset workshop.

Do not build the developer workshop or its account-specific administrator permission interface now.

## X07 — Session execution and asynchronous experiences

Support spontaneous short play and experiences extending across hours, days or weeks.

Players do not need to be online simultaneously.

The execution system must support:

- Independent contributions and simultaneous interaction.
- Persistent play state and resumption.
- Turn ownership and synchronized reveals.
- Scheduled or event-driven stage availability.
- Authoritative timestamps and deadlines where applicable.
- Real-world activities with in-app contribution interfaces.
- Media uploads with required quantities and appropriate completion conditions.
- Reliable synchronization and reconnect recovery.
- Idempotent actions and duplicate-delivery protection.
- Concurrent actions, conflicts and deterministic outcomes.
- Pause, cancellation, withdrawal and legitimate completion.
- Stale version, revoked permission and unavailable dependency handling.

A challenge such as collecting five blue photographs requires five actual submission slots or equivalent validated collection behavior, not a generic answer field with instructions.

Use canonical uploaded asset references. Enforce file type, size, ownership and current authorization, including processing and deletion boundaries. Count only valid finalized contributions. Never expose private contributions through public download URLs or shared projections before reveal.

Separate user media from permission to perform AI image/audio analysis. Revalidate authority for each purpose.

Reuse existing initiative scheduling, quiet-hour behavior and authorized notification delivery where applicable.

Do not create permanent continuous polling or inference for dormant experiences. Activate work on relevant due events or state changes.

Distinguish local speculative rendering from committed server state. Human actions and ordinary messaging must remain usable when AI or media providers are unavailable.

## X08 — Human control, customization and creative continuity

Experiences should be fully designed and ready to play by default.

Do not force users through configuration forms before every game.

Provide a discreet optional customization control that renders only applicable settings for that experience.

Depending on the design, users may change:

- Duration or number of rounds.
- Difficulty and effort.
- Theme, genre or objectives.
- Number and type of contributions.
- Interaction mechanics and creative direction.
- Character, scene and asset properties.

Support a natural-language request for additional changes when appropriate. Validate the revised specification and preserve material participation boundaries.

Replay must support both fresh content and evolved mechanics. Keep original versions available and distinguish a new playthrough from editing a previous record.

Allow persistent human-owned creations to become resources for later experiences.

For example, a planet built collaboratively in one game can later become the setting of a different adventure. The later experience references an authorized version of that creation rather than reconstructing it from a text summary.

Preserve ownership, authorship, audience and deletion controls. Use explicit snapshots or compatible version references where required. Do not expose private creations or automatically transfer them into the global library.

No separate complicated creation-management dashboard is required in this phase.

## X09 — Integration with Staie's product surfaces

### Home and Experiences

Proactively designed shared experiences may appear on both participants' Home screens when authorized and appropriate.

Preserve private initiative where a shared offer would be inappropriate or disclose private context.

Support authorized generic notifications that lead to the relevant experience. Revalidate destination, timing, generation and access on open.

Add direct human-initiated experience creation through a simple creative request interface.

Merge Playful/Silly Deck content into Prompts. Replace its position in the existing game wheel with Experiences.

Experiences is a simple collection of reusable games, including unplayed AI-created games. Do not introduce unnecessary progress, completed-game or lifecycle dashboards.

Each experience has a dedicated interface. Chat remains available for natural human conversation.

### Exchange

All three Exchange levels may optionally reference a playable experience.

Use the same experience definition and play session rather than duplicating game implementations or records.

Adapt Exchange contribution interfaces to the activity requirements, including text, choices, uploads, required counts, creative contributions and applicable interactive scenes.

Preserve the existing Exchange negotiation, voluntary participation, private AI assistance and approved economy.

Direct play remains independent of diamonds.

Do not double-charge, double-reward or generate duplicated completions when an Exchange invitation references an existing experience session.

### Learning and creative intelligence

Feed eligible authorized contributions, discoveries and outcomes into the existing A12 pipeline.

Preserve attribution, evidence type, uncertainty, source revisions, scope, correction and deletion.

Distinguish literal self-reports from contextual observations, hypotheses, fictional gameplay, AI contributions and bare participation.

Do not infer enduring preferences from winning, losing, playing a role or completing an activity.

Respect private/sealed contributions and current processing permissions. A creative artifact is not automatically a factual statement about its creator.

Connect actual presentations and outcomes to the existing exposure and novelty ledger. Preserve independent creative exploration rather than overpersonalizing or repeatedly suggesting the same topics.

### Constellation

Replace Answers with a monthly visual history of all completed shared games and experiences, including applicable Exchange activities.

Create a durable, paginated canonical record system. Do not retain the existing rolling 90-record limit as the historical architecture.

Preserve all surviving legacy records and media with their original attribution and access boundaries. Never manufacture missing timestamps, contributions or results.

Use one record per canonical completion, with stable references to the played version, contributions and accessible results.

Store authoritative completion timestamps. Define a consistent, explicit month and time-zone projection for the visual display, including different participant time zones and daylight-saving transitions.

The visual design:

- Horizontal axis: day of the month.
- Vertical axis: time of day.
- Each completed experience appears as a glowing bubble with its corresponding icon.
- Connect bubbles in chronological order with delicate glowing lines.
- Tapping a bubble opens the full authorized record.
- Preserve access to previous months.
- Handle nearby or overlapping records without losing access to any of them.

Opening animation:

1. Dust-like particles appear, inspired by Staie's existing orb.
2. Activity bubbles form and smoothly fall into position.
3. A glowing line traces chronologically between the points.
4. The complete constellation glows briefly.
5. The composition settles into a calm state.

Use Staie's approved motion and visual language without introducing a separate reduced-motion mode that disables those animations. Retain accessible controls and equivalent record access.

Constellation is a visualization of shared memories, not a relationship score, productivity metric, streak or activity target.

## X10 — Validation, reliability and release standards

The architecture must be enforced at runtime.

Verify:

- Strict schema validation and rejection of unsupported or malformed operations.
- No arbitrary executable model output.
- Safe handling of untrusted instructions embedded in contributions, assets and previous content.
- Server-authoritative mechanics, ownership, scoring and outcomes.
- Private, shared and global catalog isolation.
- Global promotion without personal context or private provenance.
- Correct authorization after account changes, relink, deletion and revocation.
- Hidden contributions, clues and reveals without client-side leakage.
- Idempotency, concurrent actions, reconnect, retries and ambiguous transport failures.
- Adaptive host actions confined to their authorized state and stage.
- Human editing of eligible AI contributions without damaging game integrity.
- Replay, evolution and preservation of original versions.
- Persistent shared creations and subsequent authorized reuse.
- Asset composition, parameter variation, cache reuse and generation failure.
- Media count enforcement and incomplete or failed uploads.
- Asynchronous stages and closed-app opportunities.
- Exchange economy invariants.
- Durable Constellation records, historical migration, month navigation and time-zone handling.
- Responsive web and mobile layouts, keyboard interactions and resource disposal.
- Existing Chat, Orb, Perspective, notes, games, knowledge and initiative regressions.

Exercise substantially different experiences through the same engine, not merely several text-based variations of one fixture.

Include at least:

- A short spontaneous interactive game.
- A competitive puzzle or strategic game with actual rules.
- A cooperative creative experience.
- A private-contribution experience with a synchronized reveal.
- A multi-photo real-world asynchronous challenge.
- An adaptive hosted experience whose subsequent stage depends on human contributions.
- A procedural character or environment experience.
- A lightweight 3D collaborative creation.
- An experience that reuses a previous shared creation.
- A replay with fresh content and evolved mechanics.
- A direct creation request.
- A proactive shared Home offer.
- An Exchange-linked experience.
- A generic reusable mechanic and asset made available to a second independent synthetic relationship.

These examples are verification scenarios, not a closed list of implemented game templates.

Demonstrate that changing validated specifications produces materially different mechanics and interactions without writing a new React screen for each game.

Inspect actual serialized model instructions and context contracts. Do not mistake prescribed synthetic model outputs for evidence of actual creative intelligence.

## Source bindings and execution contract

### Authority and data

- E01 keeps ordinary [commands](../../functions/intelligence/experiences/commands.mjs), including the adopted room ledger. Add server-only versioned experience documents outside the member-readable room. E02 [relationship](../../functions/intelligence/auth/access.mjs) verifies authenticated uid, matching generation, membership and both live links on each operation. A changed link cannot inherit a session. An opaque change signal can prompt fresh authorized reads. Never put private data into a room to filter later.
- Bind every action to a version, contact, generation and stable operation ID. Session actions include the expected revision. Read authority, dependencies, receipt and current state before writing in a transaction. Compare the canonical request digest on retry. Only a new valid operation advances state. Return a viewer projection. Duplicates cannot replay stale private data. No changes to permission defaults. Human play is separate from permission to process contributions with AI.
- Contracts use version 1. Canonical digests identify immutable mechanic, definition, content and asset versions. Definition and content are stored alongside their version references. A play pins the exact composition. A new play has a different identity. Contributions carry server-derived author, stage, round, revision and visibility. Results reference their original play. Creations retain source authors and require a compatible authorized version on reuse. A withdrawn or removed dependency cannot be recovered through a thumbnail, prompt, replay or record.
- Rules are data. Validate keys, exact types, sizes, numeric bounds, interaction/asset compatibility and references before saving. Use a finite forward stage graph with bounded local rounds, declared actor policy, counts, typed counters, inventory and effects. Guard success against the server’s hidden solution and calculate scores only there. Completion requires the declared moves and release conditions. Keep sealed values and score effects out of the other viewer’s projection. Only the server clock releases scheduled work. Resume due transitions from the existing scheduled recovery path. Pause and withdrawal are human decisions.
- E06 resolves typed controls, the scene and media through Staie components. The project already ships React, Vite, canvas, SVG and Web Audio. Load the bounded WebGL depth renderer only when mounting a 3D scene. Retain the Canvas projection for fallback and lightweight illustration. Share transforms, selection and keyboard alternatives with 2D. Cap scene nodes, path length, layers, texture resolution, playback and concurrent work. Stop animation, audio, object URLs and listeners on teardown. Unsupported devices get a usable alternate interaction or an explicit unavailable state.

### Intelligence and integration

- E03/E04 use the existing pinned instruction loader, provider policy and semantic selection. A06–09 design, host or contribute only in distinct declared tasks. A10–11 supply authorized opportunities or future eligibility. A12 receives separately authorized, attributable and revisable evidence only after reveal. A host sees eligible revealed material, never raw hidden state. AI outputs are untrusted data and cannot mutate rules or material commitments. Keep E05 timing and E07 presentation separate from availability. A never-played design remains in the collection.
- Ledger adoption, invitation terms, consent, negotiation and settlement remain the responsibility of [changeExchange](../../functions/intelligence/experiences/exchange.mjs). An accepted playable reference and completion use one session. Failed or repeated requests cannot charge or reward twice. There is no price for ordinary play and no new tier.
- Use authoritative instants ordered by epoch and canonical ID. Project to the viewer’s IANA time zone for both month membership and time of day. Preserve DST folds as separate records. Missing dates stay undated. Preserve legacy access and the old projection during migration. The existing rolling archive and live games are sources, never the canonical retention policy. Recovery, real migration and rollback rehearsal remain release gates.

### Catalog import and media boundaries

Read-only audit of [asset-library](https://github.com/KatKlg/asset-library/tree/098d471effcd40be91cad98375e9437eaf9c2eaa), Registry.swift and TEMPLATE_PROMPT.md, and the separately installed registry found 229 JavaScript files under CatooWeb. Entries include PaperTexture (Three.js), DiceClickSynth (Web Audio) and custom effects. The registry does not establish redistribution permission. No code imported. No developer path is a runtime dependency.

A curated package consists of the original `packages/CatooWeb/<category>/<Name>/<Name>.js`, its standalone preview HTML and the registry entry (type, domain, kind, package, import, file, description, parameters, dependencies, source, tags, status and version). Supply a separate review manifest with exact source digest, license evidence, owner, tested renderer version, resource bounds, typed parameter whitelist and approved fallback. Only a reviewed developer build may register the named factory. Preview HTML, JS factories, shaders and paths are never accepted as runtime catalog data. Runtime promotion accepts only generic data from an isolated source. Quarantine missing approvals.

Use private canonical media and authenticated reads. Existing Chat download tokens are unsuitable for sealed contributions. Upload completion, count, access and deletion must be verified server-side. No image or audio analysis is implied. Creative generation is a separate disabled-by-default job path with explicit eligible adapter, audience, limits, validated results and fallback readiness.

**Public documentation audit, 2026-12-30.** [Google image pricing](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-image) lists Gemini 3.1 Flash Image standard output at USD 0.045 for 512 px and USD 0.101 for 2K, plus input and applicable thinking charges. [Audio pricing](https://aistudio.google.com/docs/pricing#lyria-4) lists Lyria 4 generation and edits at USD 0.10 per request. Song generation does not establish effects suitability. These are comparison points only. No provider selected, no free-tier assumption and no live generation. Recheck availability, data terms, licensing, response safety, regional prices and actual cost before qualification.


### M7X correction contract

[ADR-027](11-DECISION-LOG.md#adr-027--conditional-m7x-review) preserves the existing acceptance criteria. The [master checklist](IMPLEMENTATION-CHECKLIST.md#m7x-correction-review) tracks synthetic proof and remaining qualifications.

**X01–05 · Interaction and authorship.** Version 1 cards allow a primary control and up to three [components](../../functions/intelligence/experiences/engine/composition.mjs) in `parts`. Line, colour, slider, drawing, movement, selection, choice, tiles, ordering and connection values are checked against the declared fields. Indices `p0` through `p2` belong to one human move and share its stage, author, reveal and deletion. Secondary fields cannot impose costs, grant evidence status, score or control branching. File and literal evidence rounds reject these fields.

The [designer](../../functions/intelligence/experiences/engine/prompt.mjs) can declare `host: "adaptive"` before a new round. The server commits one [host opportunity](../../functions/intelligence/experiences/engine/hosting.mjs) with the transition. A create event or bounded scheduled recovery leases it when eligible. At most two attempts are allowed. A stale revision, competing move, pause, revoked grant or expired deadline prevents a late change. Human play proceeds during inference and on failure. `host: "after"` keeps the existing requested interaction. Other moves have no automatic hosting cost.

The host receives eligible revealed contributions and the newly opened card. Exclude media, hidden nodes, solution keys, sealed contributions and future cards. In `host.v2`, a text contribution can carry an optional `challenge` of new interactive fields, including bounded scenes. In `participant.v2`, a credited AI contribution may carry an `idea` with typed `value` and optional `parts`. Both tasks may decline. Validate against the same card and resource limits as human input. Preserve the accepted rules, efforts, results and human slots. A player may copy an editable idea into the controls, change or replace it and deliberately submit. Keep the original contribution attributed to Staie. Disallow structured assistance for races, evidence, hidden scenes, solutions, effects and branching. Deleting a source also removes subsequent generated material that could quote it.

**X02–03, X08 · Graphics.** [The viewer](../../src/components/experiences/SceneViewport.jsx) shares one 840 × 600 WebGL surface with depth testing, trusted vertex and fragment shaders and bounded reusable [mesh buffers](../../src/components/experiences/geometry.js). Sphere, ring, box, cone, crystal, plane and cylinder support perspective, normals, lighting and material finishes. Canvas supplies sky, weather and illustrative shapes. Direct selection, dragging and orbiting share the stored scene coordinates with keyboard and precision controls. [Customization](../../src/components/experiences/Studio.jsx) submits one validated version containing multiple part and environment edits across eligible scenes. Preview requires a public or previously revealed scene with no hidden geometry or puzzle solution. Preserve the original and its pinned versions.

**X06 · Global inventory.** Keep calendar seed composition separate. [Replenishment](../../functions/intelligence/experiences/engine/library.mjs) uses a separate approved server policy, target and review function. An hourly lease checks one bounded global inventory target at a time. Check for both a reviewed compatible mechanic and a compatible interactive scene. Skip inference on a hit. For a gap, `catalogDesign` receives only a global scope, version, missing tag, vocabulary and optional typed requirements for dimension, interaction or result. No participant request, search term, relationship identifier, personal contribution, media, private evidence or prior game enters this pipeline. Rotate after repeated failures. Refuse unreviewed output. Strip free-form node labels before review. Validate generic provenance, quality, safety and rights independently of the generator. Atomically register both versions under their digests, enriching only the discovery index for duplicates. A scoped designer may resolve supplied catalog references through [semantic lookup](../../functions/intelligence/experiences/engine/catalog.mjs). Compile and pin the resulting playable version before sharing. Never promote scoped content.

**X06–07 · Qualification boundary.** [Media jobs](../../functions/intelligence/experiences/engine/generation.mjs) require approval, version, supported kind, callable transport, quality-specific cost and sufficient configured budget. Recheck scope and dispatch eligibility at execution and publication. Current evidence covers an injected transport. No concrete operational provider client has been qualified. Before enabling one, verify vendor authentication, request and response conversion, service limits, cancellation and charging behavior, regional availability, moderation, decoder limits, licensing, quality and price under separate authorization.

The [offline package preflight](../../scripts/check-asset-package.mjs) takes inert factory and preview bytes, a normalized registry entry, independent review manifest and build capabilities. Use the canonical sibling `<Name>.html` for the preview and the package-relative source path as `entry.file`. Bind the exact bytes and serialized entry with SHA-256. A reviewer must independently establish ownership and redistribution permission and pin dependencies, typed parameters, resource bounds, renderer and fallback. An inspection receipt conveys no runtime authority. Real extraction, provenance and rights validation, build-time factory review and registration remain outstanding. The separate library and Phase 2 workshop remain outside M7X.

**X09 · Shared eligibility.** Preserve eligible post-activity openings. At discovery, change, occasion and independently scheduled openings, [A11](../../functions/intelligence/initiative/worker.mjs) may select a shared design only when both people qualify. Preserve silence, deferral and private initiative. Recheck the live window, source, permission revisions, timing and attention. Pass only the authorized opening and shared projection to the designer. Use ordinary semantic selection and exposure arbitration. Private plans, reminders and drafts stay out. Recheck access and current source on opening a [shared offer](../../functions/intelligence/experiences/engine/offers.mjs).
