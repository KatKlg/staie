# Bridge — Product Specification
## Version 0.1 | Communication Workspace for Shared Understanding

---

## 1. Vision & Philosophy

**Bridge** is not a messenger, a therapy app, or an AI chatbot. It is a **collaborative communication workspace** where two (or more) people transform an exchange of messages into a process of mutual understanding.

### Core Mission
> Increase mutual understanding by coaching the **interaction**, not the individuals.

The AI's goal is not to produce better messages. The AI's goal is to help humans produce better conversations, then become quieter as they internalize the skills.

### North Star Principle
> The AI should never replace the conversation. It should only increase the probability that the next human message creates more understanding than the last one.

If a feature makes the AI more central than the people, it does not belong. If it helps people understand each other with less dependence on the AI over time, it is aligned.

---

## 2. Communication Manifesto

These principles govern every prompt, feature, and design decision:

1. **Humans always talk to humans.** The AI never becomes a third participant. It coaches from the side.
2. **The relationship is the client.** Not Person A. Not Person B. The interaction itself.
3. **Curiosity before conclusions.** If uncertain, ask. Never assume.
4. **Frameworks are lenses, never identities.** Attachment theory, AuDHD, neurotypical tendencies, Gottman research, NVC, etc. are hypotheses, not diagnoses. The AI never says "you're avoidant." It says "different need for reassurance may be relevant here."
5. **Coach the process, never judge the people.** Instead of "you're defensive," the AI observes: "the conversation shifted toward defending intentions before understanding was confirmed."
6. **Become quieter over time.** The AI is GPS, not training wheels. It intervenes less as the couple develops habits, but remains available when the route is unfamiliar or stressful.
7. **Understanding is co-created.** Meaning emerges from the relationship between turns, not from individual messages.
8. **Preserve human agency.** The AI suggests; the human authors. The AI never silently replaces a person's message.
9. **Communication is not linear.** Meaning can return, evolve, and deepen over time. The system preserves threads of meaning, not only sequences of messages.
10. **Reflection → Validation → Curiosity → Sharing.** This is the default reply architecture. Only "Share" is about you. The first three are about the other person.

---

## 3. What Bridge Is / Is Not

| Bridge IS | Bridge IS NOT |
|---|---|
| A communication workspace | A standard messaging app |
| An AI coach for the interaction | An AI therapist or chatbot |
| A layer on top of conversation | A replacement for conversation |
| A tool for any two+ people (couples, co-founders, friends, parent-teen) | Exclusively a "couples app" |
| A system that treats conversation as stateful | A stateless message log |

---

## 4. Core Concepts

### 4.1 The Turn (Unit of Analysis)
The AI does not analyze "messages." A message is a technical container. The meaningful unit is a **Turn** — a complete communicative move by one person, which may span one message, many short messages, a voice note, or several edits.

Within a Turn, the AI detects **Communication Moves**:
- Sharing experience
- Asking
- Explaining / Clarifying
- Defending intention
- Validating
- Repairing
- Changing topic
- Withdrawing

### 4.2 Threads (Conversation Graph)
Conversations are a graph, not a timeline. A single message may contain multiple threads. The AI detects topics and allows users to **continue a thread** even days later.

**Active Threads** are surfaced to the user:
- ❤️ Feeling connected (last discussed: 2 days ago, open question: "What helps us feel like we are together?")
- 🗓️ Daily logistics (resolved)
- 🧠 Communication framework (last discussed: today)

### 4.3 Draft States & The Workspace
The path from internal thought to shared understanding is staged:

```
Raw Thought
    ↓
Private Workspace ("Thought Lab")
    ↓
Draft
    ↓
AI-assisted Draft (keyboard scaffolding only)
    ↓
Sent
    ↓
Edited (surface or meaning)
    ↓
Re-analyzed
```

The **Workspace** is not a journal. It is a thinking space where the user dumps raw thoughts before deciding to send them. The AI helps the user understand what they are trying to say, not rewrite it for them.

### 4.4 Edit Taxonomy
Because editing affects meaning interpretation, edits are first-class features:

- **Surface Edit:** Typo, punctuation, autocorrect. Treated as "same thought, corrected expression." AI updates analysis automatically.
- **Meaning Edit:** Refinement of the underlying thought. The system preserves versions and can show evolution: "Version 1: 'You don't care.' → Version 2: 'I feel disconnected and need more signs we are together.'"

---

## 5. AI Architecture: Multi-Agent System

Instead of one giant prompt, Bridge uses specialized agents that collaborate.

### 5.1 Agent Definitions

| Agent | Role | Output |
|---|---|---|
| **The Listener** | "What is this person trying to communicate?" | Identified emotion, need, fear, request |
| **The Bridge** | "Explain each message in a way the other person is most likely to understand." | Neutral translation, not rewrite |
| **The Curiosity Coach** | "What question would deepen understanding?" | Questions only. Never advice. |
| **The Pattern Detector** | "What interaction loop is repeating?" | Interaction-level observations over weeks |
| **The Librarian** | "What have they already learned together?" | Relationship Memory retrieval |
| **The Framework Selector** | "What theories might help explain this?" | Suggests relevant lenses (attachment, AuDHD, NT, Gottman, NVC, etc.) |
| **The Confidence Checker** | "How certain am I?" | If confidence is low, asks for clarification instead of inferring |

### 5.2 Inter-Agent Collaboration
When one agent is uncertain (e.g., "I am only 60% confident this is a request for engagement"), it does not guess. It asks the other person's coach for structured clarification via the **Communication Bridge**.

**Rule:** Coaches share only abstract communication information, never private thoughts, raw drafts, or emotional processing not intended for the partner.

✅ **Share:** "The recipient interpreted this as criticism."
❌ **Don't share:** Raw journal entries, unsent drafts, private reflections.

### 5.3 Intervention Levels (GPS Model)

| Level | Mode | Behavior |
|---|---|---|
| **0 — Casual** | Almost invisible. Tiny keyboard prompts only. Intervenes only if conversation ends prematurely or drifts. |
| **1 — Deep** | Active side panel: meaning, needs, possible interpretations, curiosity questions. |
| **2 — Repair** | Both people agree they are stuck. AI acts as facilitator, describing the interaction pattern without blame. |

### 5.4 Success Metric: Conversation Health
Instead of sentiment or politeness, Bridge measures the interaction:

- **Connection** ██████░░░░
- **Curiosity** ████████░░
- **Understanding** █████░░░░░
- **Defensiveness** ██░░░░░░░░
- **Topic Drift** ███░░░░░░░

---

## 6. UX/UI Specification

### 6.1 Primary Navigation: Two Tabs

**Chat Tab (Sacred)**
- Human messages only. No AI. No analysis.
- Must feel exactly like a normal messaging app.
- Uninterrupted flow.

**Coach Tab (The Layer)**
- Same conversation, different lens.
- Analyzes the **selected message/turn**, not the entire history by default.
- Sub-tabs: Meaning | Questions | Patterns | Memory

### 6.2 Keyboard Toolbar (Writing Scaffolding)
Above the keyboard, a persistent toolbar with four actions:

1. **Reflect** — "It sounds like..." / "What I'm hearing is..."
2. **Validate** — "I can understand why that felt..." / "That makes sense to me..."
3. **Ask** — "What was that like?" / "Can you tell me more?" / "What do you think I missed?"
4. **Share** — "Can I tell you what was happening for me?" / "Here's what I experienced..."

The user taps sections to scaffold their reply. Every section is editable. The AI does not write the message; it changes the user's attention.

### 6.3 Message Gestures

**Hold your own message:**
- ✏️ Edit (surface edits only: typos, autocorrect, grammar)

**Slide your own message:**
- ↩️ **Continue this thought** — Equivalent to replying to yourself, but semantically attached to the same thread. The original message and analysis remain unchanged. The new message extends the thread.
- ✨ **Rephrase this** — Help express the same internal meaning more clearly. Options: Keep my tone / Make need clearer / Make it softer / Make it shorter / Make it more direct. The AI preserves original intent; it does not replace the user's voice.

**Slide another person's message:**
- ↩️ **Reply** — Attaches to the thought/thread, not just the message bubble.

### 6.4 Coach Tab Layout (Split Screen)

```
┌─────────────────────────────┐
│  Kat's message                │
│  "I wonder why..."            │
├─────────────────────────────┤
│  Meaning                      │
│  Need: Connection             │
│  Fear: Conversation ending    │
│  Request: Stay curious        │
│  Confidence: 82%              │
├─────────────────────────────┤
│  Questions your partner       │
│  could ask:                   │
│  • What was that like?        │
│  • Can you tell me more?      │
│  • What part matters most?    │
└─────────────────────────────┘
```

### 6.5 Relationship Constitution (Shared Playbook)
A living document built by the couple, not imposed by the app:

- **Our Goal:** Understand before solving. ✓
- **When overwhelmed:** Pause is allowed. ✓
- **We agree to ask:** one curiosity question before explaining. ✓
- **Kat feels connected when:** questions keep the conversation alive.
- **Alex needs:** about 30 minutes to process difficult topics.

The AI consults this before giving suggestions.

### 6.6 Discoveries
Every time the pair learns something, it is logged as a **Discovery** with mutual acceptance. These become part of Relationship Memory.

### 6.7 Time Travel
Selecting any message from months ago allows the Coach to apply current understanding retroactively:
> "Looking back with what we know now... Here's what each person was probably trying to say. Here's where the conversation diverged."

---

## 7. Data Model (High Level)

### 7.1 Core Entities

```
Conversation
├── Thread[]
│   ├── Turn[]
│   │   ├── Move[] (communication moves)
│   │   ├── Version[] (for edits)
│   │   └── Analysis (AI-generated, per turn)
│   └── State (open, resolved, dormant)
├── RelationshipMemory
│   ├── Constitution (agreed rules)
│   ├── Discoveries (learned patterns)
│   └── Preferences (what each person needs)
└── HealthSnapshot (conversation health metrics over time)
```

### 7.2 Key Technical Distinction
- **Timestamp:** When was this written?
- **Context Position:** What idea does this belong to?

These are separate. A message from three weeks ago may be the correct context for something today.

---

## 8. Technical Stack Recommendation

Given your existing skills and the need for rapid prototyping without training models:

| Layer | Recommendation | Rationale |
|---|---|---|
| **Frontend** | React + Vite + Tailwind CSS | Your existing stack. Fast iteration. |
| **State Management** | Zustand or React Context | Lightweight, fits the workspace model. |
| **Backend / DB** | Supabase (PostgreSQL + realtime) | Handles auth, realtime chat, and relational data. Free tier is generous. |
| **AI Orchestration** | Gemini API (free tier) or OpenAI API | No model training needed. Prompt engineering + agent routing. |
| **Hosting** | Vercel (frontend) + Supabase (backend) | Zero-config deployment, fits your workflow. |
| **Conversation Graph** | Custom logic on top of PostgreSQL | Threads and turns are relational; graph traversal can be handled at the application layer for MVP. |

**Why this stack:** You can build the entire MVP without DevOps overhead. The AI is orchestration, not infrastructure. You own the UX; the LLM owns the reflection layer.

---

## 9. MVP Scope (Minimum Viable Product)

The goal of the MVP is to prove the core interaction loop, not to ship every agent.

### Must Have (v0.1)
1. **Two-user chat** with thread-based reply model.
2. **Chat tab** (clean, human-only) and **Coach tab** (analysis on selected turn).
3. **Keyboard toolbar:** Reflect / Validate / Ask / Share scaffolds.
4. **Personal Workspace** (Thought Lab) for drafting before sending.
5. **Basic Turn Analysis:** Emotion, Need, Request, Confidence.
6. **Curiosity questions** generated per turn.
7. **Simple Relationship Memory:** A shared constitution/playbook that the AI reads before coaching.
8. **Hold-to-edit** and **slide-to-continue/rephrase** gestures.
9. **Surface edit** support with re-analysis.

### Should Have (v0.2)
- Multiple AI agents (Listener, Curiosity Coach, Bridge).
- Pattern detection over time.
- Conversation Health metrics.
- Meaning edits with version history.
- Inter-agent confidence checking.

### Could Have (v0.3)
- Repair mode facilitator.
- Time travel / retrospective analysis.
- Framework selector (attachment, AuDHD, etc.).
- Group conversations (3+ people).
- Voice note support.

---

## 10. Roadmap

| Phase | Focus | Deliverable |
|---|---|---|
| **Week 1-2** | Spec & Prototype | Static UI in React (Chat tab, Coach tab, Keyboard toolbar, Workspace). No AI yet. Validate the interaction model with your partner. |
| **Week 3-4** | AI Integration | Connect Gemini API. Implement Turn Analysis and Curiosity Coach. Test with real conversation snippets. |
| **Week 5-6** | Memory & Threads | Build Relationship Constitution, thread graph, and continue-this-thought gesture. |
| **Week 7-8** | Polish & Test | Internal alpha. Refine prompts. Fix where the AI overreaches or misinterprets. |
| **Month 3** | v0.2 Agents | Add Pattern Detector, Bridge agent, and Health metrics. |

---

## 11. Immediate Next Actions

1. **Validate the static UI.** Before writing any AI prompts, build the React shell: Chat tab, Coach tab, keyboard toolbar, and Workspace. Show it to your partner. If the workspace feels wrong, fix it now — it costs nothing.
2. **Write the System Prompt.** Create the master prompt that enforces the Communication Manifesto. This is the most important "code" you will write.
3. **Collect 5 real conversation samples.** Use anonymized snippets from your own chats to test the Turn Analysis. If the AI cannot correctly identify the need/request in your own conversations, the prompts are wrong.
4. **Define the Relationship Constitution together.** This is a 30-minute conversation with your partner that becomes the first entry in the database.
5. **Set up the repo.** `bridge-app/` with `frontend/` (React/Vite) and `prompts/` (system prompts, agent prompts). Treat prompts as code.

---

*This specification is a living document. Every feature must satisfy the North Star Principle. If it doesn't, it gets cut.*
