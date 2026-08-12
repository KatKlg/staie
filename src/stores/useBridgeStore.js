import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const USERS = {
  alex: { id: 'alex', name: 'Alex', initial: 'A' },
  kat: { id: 'kat', name: 'Kat', initial: 'K' },
}

const nowTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const seedSpaces = [
  { id: 'music', name: 'Hot Track', emoji: '🔥', description: 'What are you listening to right now?', color: '#f59e0b' },
  { id: 'life', name: 'Life', emoji: '📰', description: 'Updates and news about our lives', color: '#10b981' },
  { id: 'photos', name: 'Photos', emoji: '🖼️', description: 'Moments and memories', color: '#ec4899' },
  { id: 'thoughts', name: 'Thoughts', emoji: '💭', description: 'Random thoughts', color: '#8b5cf6' },
  { id: 'rants', name: 'Rants', emoji: '🌶️', description: 'Let it out', color: '#ef4444' },
  { id: 'bridge', name: 'Bridge', emoji: '🌊', description: 'Conversations for understanding', color: '#4f46e5' },
]

const seedThreads = [
  { id: 1, spaceId: 'bridge', name: 'Feeling connected', kind: 'thread', state: 'open', topic: 'connection', lastDiscussed: 'just now', openQuestion: 'What helps us feel like we are together?' },
  { id: 2, spaceId: 'bridge', name: 'Communication framework', kind: 'thread', state: 'active', topic: 'communication patterns', lastDiscussed: 'just now', openQuestion: 'How do we learn this new communication framework together?' },
  { id: 3, spaceId: 'life', name: 'Daily logistics', kind: 'thread', state: 'resolved', topic: 'logistics', lastDiscussed: 'yesterday', openQuestion: null },
  { id: 4, spaceId: 'thoughts', name: 'Random shower ideas', kind: 'thread', state: 'open', topic: 'thoughts', lastDiscussed: '2h ago', openQuestion: 'What is on your mind?' },
  { id: 5, spaceId: 'music', name: 'Weekend playlist', kind: 'thread', state: 'open', topic: 'music', lastDiscussed: '20m ago', openQuestion: 'What should we listen to this weekend?' },
  { id: 6, spaceId: 'photos', name: 'Moments', kind: 'thread', state: 'open', topic: 'memories', lastDiscussed: 'just now', openQuestion: 'What moment should we remember?' },
]

const seedTurns = [
  {
    id: 1,
    user: 'kat',
    threadId: 2,
    kind: 'text',
    text: "I wonder which planets have to align for us to learn to communicate.. 🥺",
    time: '8:14 PM',
    editType: 'original',
    versions: [{ id: 1, kind: 'original', text: "I wonder which planets have to align for us to learn to communicate.. 🥺", createdAt: '8:14 PM' }],
    analysis: {
      emotion: 'Longing, discouragement',
      need: 'A reliable way to reach each other',
      fear: 'That effort will never be enough',
      request: 'Commit to learning the communication framework together',
      confidence: 84,
      moves: ['Sharing experience', 'Asking', 'Repairing'],
      curiosityQuestions: [
        'What does "learning to communicate" look like to you?',
        'When do you feel we understand each other best?',
        'What part of our pattern feels hardest to change?',
      ],
      bridgeTranslation: 'Kat is not saying communication is impossible. She is saying the conditions feel rare and asking whether both people are willing to build them deliberately.',
    },
  },
  {
    id: 2,
    user: 'alex',
    threadId: 2,
    kind: 'text',
    text: "We can do it. Tell me what's on your mind and how you would have liked it, and what you didn't like. I'm taking a shower to go do the groceries, so I might not read you right away.",
    time: '8:21 PM',
    editType: 'original',
    versions: [{ id: 1, kind: 'original', text: "We can do it. Tell me what's on your mind and how you would have liked it, and what you didn't like. I'm taking a shower to go do the groceries, so I might not read you right away.", createdAt: '8:21 PM' }],
    analysis: {
      emotion: 'Willingness, practical orientation',
      need: 'To be helpful and to know what concrete thing to address',
      fear: 'Being asked to read a long emotional message without enough time',
      request: 'Specific examples and preferred outcomes',
      confidence: 78,
      moves: ['Validating', 'Asking', 'Explaining / Clarifying'],
      curiosityQuestions: [
        'What would feel like a good place to start?',
        'Is it okay if I take some time before I reply?',
        'What do you need from me while you wait?',
      ],
      bridgeTranslation: 'Alex is agreeing to the conversation and asking for concrete content. He is also naming a timing constraint so it is not read as withdrawal.',
    },
  },
  {
    id: 3,
    user: 'kat',
    threadId: 2,
    kind: 'text',
    text: "Baby it's not just a message you'll read after your groceries and it'll all be fixed. If it was so easy we would have done it already. I just got mentally exhausted and I think so did you. So to do this properly, I will have to teach you an entire new communication skill. This will take a bit and of course we need to pause and talk normally in between. This is not a lecture.",
    time: '8:27 PM',
    editType: 'original',
    versions: [{ id: 1, kind: 'original', text: "Baby it's not just a message you'll read after your groceries and it'll all be fixed. If it was so easy we would have done it already. I just got mentally exhausted and I think so did you. So to do this properly, I will have to teach you an entire new communication skill. This will take a bit and of course we need to pause and talk normally in between. This is not a lecture.", createdAt: '8:27 PM' }],
    analysis: {
      emotion: 'Urgency, care, exhaustion',
      need: 'To set the frame before diving into examples',
      fear: 'That Alex will expect a quick fix and feel disappointed',
      request: 'Agree to learn a shared framework before analyzing examples',
      confidence: 90,
      moves: ['Explaining / Clarifying', 'Sharing experience', 'Validating'],
      curiosityQuestions: [
        'What would help this feel like a conversation, not a lecture?',
        'What scares you most about starting with the framework?',
        'How will we know when we are ready to look at specific examples?',
      ],
      bridgeTranslation: 'Kat is not criticizing Alex. She is trying to establish prerequisites: the method has to come before the examples, and both people need patience.',
    },
  },
  {
    id: 4,
    user: 'kat',
    threadId: 1,
    kind: 'text',
    text: "I keep feeling like we lose connection in the middle of conversations. Even on casual stuff. I need us to stay curious long enough that we actually spend time together in the exchange.",
    time: '8:31 PM',
    editType: 'original',
    versions: [{ id: 1, kind: 'original', text: "I keep feeling like we lose connection in the middle of conversations. Even on casual stuff. I need us to stay curious long enough that we actually spend time together in the exchange.", createdAt: '8:31 PM' }],
    analysis: {
      emotion: 'Loneliness within conversation',
      need: 'Continuity and mutual engagement',
      fear: 'That the relationship lives in statements exchanged, not in shared understanding',
      request: 'Practice keeping the thread alive with questions and reflection',
      confidence: 88,
      moves: ['Sharing experience', 'Requesting change'],
      curiosityQuestions: [
        'What does a conversation feel like when it is alive to you?',
        'Can you give me a recent example of the exchange ending too soon?',
        'What would I do differently if I wanted you to feel we were together in it?',
      ],
      bridgeTranslation: 'Kat is describing a pattern, not a single failure. She wants the back-and-forth itself to become a shared experience.',
    },
  },
  {
    id: 5,
    user: 'kat',
    threadId: 5,
    kind: 'text',
    text: "Currently obsessed with this shoegaze track. It somehow matches my brain today. 🎧",
    time: '7:45 PM',
    editType: 'original',
    versions: [{ id: 1, kind: 'original', text: "Currently obsessed with this shoegaze track. It somehow matches my brain today. 🎧", createdAt: '7:45 PM' }],
    analysis: {
      emotion: 'Relief, softness',
      need: 'To share a vibe and be met in it',
      fear: 'The recommendation will be ignored or dismissed',
      request: 'Listen, react, or share something back',
      confidence: 92,
      moves: ['Sharing experience', 'Inviting'],
      curiosityQuestions: [
        'What does this track make you feel?',
        'What else have you been listening to?',
        'Want me to send you something that matches this mood?',
      ],
      bridgeTranslation: 'Kat is sharing a feeling through music and wants a small moment of connection, not a deep conversation.',
    },
  },
]

const seedSharedNotes = [
  { text: 'Understand before solving.', agreed: true },
  { text: 'Pause is allowed when overwhelmed.', agreed: true },
  { text: 'Ask one curiosity question before explaining.', agreed: true },
  { text: 'Kat feels connected when questions keep the conversation alive.', agreed: true },
  { text: 'Alex needs time to process before replying to difficult topics.', agreed: true },
  { text: 'Frameworks are lenses, not identities.', agreed: true },
]

const seedLearnings = [
  { text: 'Kat regulates through connection and co-processing, not distance.', date: 'Today' },
  { text: 'Alex tends to zoom in on concrete examples; Kat tends to zoom out to the framework first.', date: 'Today' },
  { text: 'Both repeatedly communicate goodwill, which is a strength to build on.', date: 'Today' },
]

const seedFrameworks = [
  { id: 'attachment', name: 'Attachment theory', enabled: true, note: 'Different needs for closeness and space may be relevant.' },
  { id: 'audhd', name: 'AuDHD communication patterns', enabled: true, note: 'Differences in processing speed, executive function, and emotional regulation may be relevant.' },
  { id: 'neurotypical', name: 'Neurotypical tendencies', enabled: true, note: 'Default social communication norms may not fit everyone equally.' },
  { id: 'gottman', name: 'Gottman research', enabled: true, note: 'Bids for connection, repair attempts, and turning toward may be relevant.' },
  { id: 'nvc', name: 'Nonviolent Communication', enabled: true, note: 'Observations, feelings, needs, and requests can clarify the message.' },
  { id: 'active-listening', name: 'Active listening', enabled: true, note: 'Reflecting, paraphrasing, and withholding judgment can deepen understanding.' },
]

export const useBridgeStore = create(
  persist(
    (set, get) => ({
      // Navigation: home is a virtual landing; other values are space ids
      activeSpace: 'bridge',
      activeView: 'talk', // 'talk' | 'media' | 'perspective'
      selectedTurnId: 1,
      activeSubtab: 'meaning',
      draftInput: '',
      selectedVersionId: 1,
      selectedThreadId: 2,
      selectedSpaceId: 'bridge',
      currentUserId: 'alex',
  participants: [USERS.alex, USERS.kat],
  conversationName: 'Bridge',
  spaces: seedSpaces,
  threads: seedThreads,
  turns: seedTurns,
  sharedNotes: seedSharedNotes,
  learnings: seedLearnings,
  frameworks: seedFrameworks,
  healthSnapshots: [],
  repairMode: false,
  peopleOpen: false,
  workspaceOpen: false,
  perspectiveOpen: false,
  // Pending media keyed by threadId so it never leaks across spaces/threads
  pendingMedia: {},
  // Per-space last active view so returning to a space feels continuous
  spaceLastView: {},

  // ---- Navigation ----
  goHome: () => set({ activeSpace: 'bridge', perspectiveOpen: false }),
  setSpace: (spaceId) => set((s) => {
    const lastView = s.spaceLastView[spaceId] || 'talk'
    const threadsInSpace = s.threads.filter((t) => t.spaceId === spaceId)
    const selectedThreadId = threadsInSpace.find((t) => t.id === s.selectedThreadId)?.id
      || threadsInSpace[0]?.id
      || s.selectedThreadId
    return {
      activeSpace: spaceId,
      activeView: lastView,
      selectedSpaceId: spaceId,
      selectedThreadId,
      perspectiveOpen: false,
    }
  }),
  setView: (view) => set((s) => {
    const next = { activeView: view }
    if (s.activeSpace !== 'home') {
      next.spaceLastView = { ...s.spaceLastView, [s.activeSpace]: view }
    }
    if (view === 'perspective') next.perspectiveOpen = true
    return next
  }),

  // ---- People ----
  setCurrentUserId: (id) => set({ currentUserId: id }),
  togglePeople: () => set((s) => ({ peopleOpen: !s.peopleOpen })),
  closePeople: () => set({ peopleOpen: false }),
  addParticipant: (name) => set((s) => {
    const id = name.toLowerCase().replace(/\s+/g, '-') + '-' + Math.random().toString(36).slice(2, 6)
    const participant = { id, name, initial: name.charAt(0).toUpperCase() }
    return { participants: [...s.participants, participant] }
  }),
  removeParticipant: (id) => set((s) => ({
    participants: s.participants.filter((p) => p.id !== id),
    currentUserId: s.currentUserId === id ? s.participants[0]?.id : s.currentUserId,
  })),

  // ---- Input & workspace ----
  setInput: (text) => set((s) => ({ draftInput: typeof text === 'function' ? text(s.draftInput) : text })),
  clearInput: () => set({ draftInput: '', activeScaffold: null }),
  toggleWorkspace: () => set((s) => ({ workspaceOpen: !s.workspaceOpen })),
  setSubtab: (sub) => set({ activeSubtab: sub }),

  // ---- Threads ----
  selectThread: (threadId) => set({ selectedThreadId: threadId }),
  createThread: (name = 'New thread', topic = 'New topic', openQuestion = null) => set((s) => {
    const nextId = Math.max(...s.threads.map((t) => t.id), 0) + 1
    const nextThread = {
      id: nextId,
      spaceId: s.selectedSpaceId,
      name,
      kind: 'thread',
      state: 'open',
      topic,
      lastDiscussed: 'just now',
      openQuestion,
    }
    return { threads: [...s.threads, nextThread], selectedThreadId: nextId }
  }),

  // ---- Shared memory ----
  addSharedNote: (text) => set((s) => ({
    sharedNotes: [...s.sharedNotes, { text, agreed: true }],
  })),
  addLearning: (text) => set((s) => ({
    learnings: [...s.learnings, { text, date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }],
  })),
  toggleFramework: (id) => set((s) => ({
    frameworks: s.frameworks.map((f) => f.id === id ? { ...f, enabled: !f.enabled } : f),
  })),

  // ---- Turns ----
  selectTurn: (id) => set((s) => {
    const turn = s.turns.find((t) => t.id === id)
    if (!turn) return { selectedTurnId: null }
    const versions = Array.isArray(turn.versions) ? turn.versions : []
    const lastVersionId = versions.length > 0 ? versions[versions.length - 1].id : null
    return {
      selectedTurnId: id,
      selectedThreadId: turn.threadId ?? s.selectedThreadId,
      selectedVersionId: lastVersionId,
    }
  }),

  addTurn: (turn) => set((s) => {
    const threadId = turn.threadId ?? s.selectedThreadId ?? 1
    const time = turn.time || nowTime()
    const nextTurn = {
      ...turn,
      threadId,
      time,
      editType: turn.editType || 'original',
      versions: turn.versions || [{ id: 1, kind: 'original', text: turn.text, createdAt: time }],
      reactions: turn.reactions || {},
      comments: turn.comments || [],
    }
    const nextThreads = s.threads.map((t) =>
      t.id === threadId ? { ...t, lastDiscussed: 'just now', state: t.state === 'resolved' ? 'open' : t.state } : t
    )
    return { turns: [...s.turns, nextTurn], threads: nextThreads, selectedTurnId: nextTurn.id, activeView: 'talk' }
  }),

  toggleReaction: (turnId, userId, emoji) => set((s) => ({
    turns: s.turns.map((t) => {
      if (t.id !== turnId) return t
      const reactions = { ...(t.reactions || {}) }
      if (reactions[userId] === emoji) {
        delete reactions[userId]
      } else {
        reactions[userId] = emoji
      }
      return { ...t, reactions }
    }),
  })),

  addComment: (turnId, userId, text) => set((s) => ({
    turns: s.turns.map((t) =>
      t.id !== turnId
        ? t
        : { ...t, comments: [...(t.comments || []), { id: Math.random().toString(36).slice(2), userId, text, createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }] }
    ),
  })),

  // ---- Pending media (keyed by threadId) ----
  getPendingMedia: (threadId) => {
    return get().pendingMedia[threadId] || []
  },
  addPendingMedia: (threadId, items) => set((s) => ({
    pendingMedia: {
      ...s.pendingMedia,
      [threadId]: [...(s.pendingMedia[threadId] || []), ...items],
    },
  })),
  removePendingMedia: (threadId, itemId) => set((s) => {
    const list = s.pendingMedia[threadId] || []
    return {
      pendingMedia: {
        ...s.pendingMedia,
        [threadId]: list.filter((i) => i.id !== itemId),
      },
    }
  }),
  clearPendingMedia: (threadId) => set((s) => {
    const next = { ...s.pendingMedia }
    delete next[threadId]
    return { pendingMedia: next }
  }),

  // ---- Analysis ----
  updateTurnAnalysis: (id, result) => set((s) => ({
    turns: s.turns.map((t) => {
      if (t.id !== id) return t
      if (!result) return { ...t, analysis: null, clarification: null }
      const isOrchestratorResult = result.status !== undefined || result.analysis !== undefined
      const analysis = isOrchestratorResult ? result.analysis : result
      const clarification = isOrchestratorResult ? (result.clarification || null) : null
      return { ...t, analysis, clarification }
    }),
  })),

  addClarificationAnswer: (id, user, text) => set((s) => ({
    turns: s.turns.map((t) => {
      if (t.id !== id || !t.clarification) return t
      const answer = { user, text, timestamp: new Date().toISOString() }
      return {
        ...t,
        clarification: {
          ...t.clarification,
          answers: [...(t.clarification.answers || []), answer],
        },
      }
    }),
  })),

  addHealthSnapshot: (snapshot) => set((s) => ({
    healthSnapshots: [...s.healthSnapshots, snapshot].slice(-50),
  })),

  selectVersion: (versionId) => set({ selectedVersionId: versionId }),

  // ---- Edits ----
  surfaceEditTurn: (id, newText) => set((s) => {
    let nextVersionId = null
    const nextTurns = s.turns.map((t) => {
      if (t.id !== id) return t
      const existingVersions = Array.isArray(t.versions) ? t.versions : []
      const nextVersion = {
        id: existingVersions.length + 1,
        kind: 'surface-edit',
        text: newText,
        createdAt: nowTime(),
      }
      nextVersionId = nextVersion.id
      return {
        ...t,
        text: newText,
        editType: 'surface-edit',
        versions: [...existingVersions, nextVersion],
      }
    })
    return { turns: nextTurns, selectedVersionId: nextVersionId }
  }),

  meaningEditTurn: (id, newText) => set((s) => {
    let nextVersionId = null
    const nextTurns = s.turns.map((t) => {
      if (t.id !== id) return t
      const existingVersions = Array.isArray(t.versions) ? t.versions : []
      const nextVersion = {
        id: existingVersions.length + 1,
        kind: 'meaning-edit',
        text: newText,
        createdAt: nowTime(),
      }
      nextVersionId = nextVersion.id
      return {
        ...t,
        text: newText,
        editType: 'meaning-edit',
        versions: [...existingVersions, nextVersion],
      }
    })
    return { turns: nextTurns, selectedVersionId: nextVersionId }
  }),

  rephraseTurn: (id, optionLabel) => set((s) => {
    const turn = s.turns.find((t) => t.id === id)
    if (!turn) return s
    const newText = `[Rephrased — ${optionLabel}]: ${turn.text}`
    let nextVersionId = null
    const nextTurns = s.turns.map((t) => {
      if (t.id !== id) return t
      const existingVersions = Array.isArray(t.versions) ? t.versions : []
      const nextVersion = {
        id: existingVersions.length + 1,
        kind: 'meaning-edit',
        text: newText,
        createdAt: nowTime(),
      }
      nextVersionId = nextVersion.id
      return {
        ...t,
        text: newText,
        editType: 'meaning-edit',
        versions: [...existingVersions, nextVersion],
      }
    })
    return { turns: nextTurns, selectedVersionId: nextVersionId }
  }),

  prepareContinueTurn: (id) => set((s) => {
    const turn = s.turns.find((t) => t.id === id)
    if (!turn) return {}
    const thread = s.threads.find((t) => t.id === turn.threadId)
    const threadName = thread?.name || 'this conversation'
    const preview = turn.text.length > 60 ? `${turn.text.substring(0, 60)}...` : turn.text
    const continuation = `(Continuing "${threadName}": "${preview}") `
    return {
      selectedThreadId: turn.threadId ?? s.selectedThreadId,
      draftInput: continuation,
      activeView: 'talk',
    }
  }),

  // ---- Repair ----
  toggleRepairMode: () => set((s) => ({ repairMode: !s.repairMode })),

  // ---- Delete / remove media ----
  removeMediaFromTurn: (id) => set((s) => {
    const turn = s.turns.find((t) => t.id === id)
    if (!turn) return s
    if (turn.mediaUrl) URL.revokeObjectURL(turn.mediaUrl)
    const textOnly = turn.text.replace(/^\[(Photo|Video)]\s?/, '').trim()
    if (!textOnly) {
      return { turns: s.turns.filter((t) => t.id !== id) }
    }
    return {
      turns: s.turns.map((t) =>
        t.id !== id
          ? t
          : { ...t, kind: 'text', text: textOnly, mediaUrl: null, filename: null, mediaType: null }
      ),
    }
  }),
  deleteTurn: (id) => set((s) => {
    const turn = s.turns.find((t) => t.id === id)
    if (turn?.mediaUrl) URL.revokeObjectURL(turn.mediaUrl)
    return { turns: s.turns.filter((t) => t.id !== id) }
  }),
}), {
  name: 'bridge-store',
  partialize: (state) => Object.fromEntries(
    Object.entries(state).filter(([key]) => !['pendingMedia'].includes(key))
  ),
}))
