import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { useAuthStore } from './useAuthStore'
import { calculateHealth } from '../lib/healthCalculator'
import { applyTheme, persistTheme, THEMES } from '../lib/theme'
import { messageClockData } from '../lib/messageReceipts'
import { TIERS, TIER_COST, DECLINE_COST, ASK_COST, WEEKLY_GRANT, currentWeekKey, generateId as generateExchangeId } from '../lib/exchangeEngine'

function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function nowISO() {
  return new Date().toISOString()
}

function mergeReadDates(local = {}, remote = {}) {
  const merged = { ...local }
  for (const [id, at] of Object.entries(remote)) {
    if (Date.parse(at) > (Date.parse(merged[id]) || 0)) merged[id] = at
  }
  return merged
}

function cleanupEmptyThreads(threads, turns, affectedThreadIds, currentSelectedThreadId) {
  const emptyIds = new Set()
  for (const threadId of affectedThreadIds) {
    const hasTurns = turns.some((t) => t.threadId === threadId)
    if (!hasTurns) emptyIds.add(threadId)
  }
  if (emptyIds.size === 0) return { threads, selectedThreadId: currentSelectedThreadId }

  const nextThreads = threads.filter((t) => !emptyIds.has(t.id))
  let selectedThreadId = currentSelectedThreadId
  if (emptyIds.has(currentSelectedThreadId)) {
    const sameSpaceThread = nextThreads.find((t) => t.spaceId === threads.find((th) => th.id === currentSelectedThreadId)?.spaceId)
    selectedThreadId = sameSpaceThread?.id || nextThreads[0]?.id || null
  }
  return { threads: nextThreads, selectedThreadId }
}

export const USERS = {
  alex: { id: 'alex', name: 'Alex', initial: 'A' },
  kat: { id: 'kat', name: 'Kat', initial: 'K' },
}

export const seedSpaces = [
  { id: 'music', name: 'Hot Track', emoji: '🔥', description: 'What are you listening to right now?', color: '#f59e0b' },
  { id: 'life', name: 'Life', emoji: '📰', description: 'Updates and news about our lives', color: '#10b981' },
  { id: 'photos', name: 'Photos', emoji: '🖼️', description: 'Moments and memories', color: '#ec4899' },
  { id: 'thoughts', name: 'Thoughts', emoji: '💭', description: 'Random thoughts', color: '#8b5cf6' },
  { id: 'rants', name: 'Rants', emoji: '🌶️', description: 'Let it out', color: '#ef4444' },
  { id: 'deep', name: 'Deep', emoji: '🌊', description: 'Conversations for understanding', color: '#4f46e5' },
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

export const seedFrameworks = [
  { id: 'attachment', name: 'Attachment theory', enabled: true, note: 'Different needs for closeness and space may be relevant.' },
  { id: 'audhd', name: 'AuDHD communication patterns', enabled: true, note: 'Differences in processing speed, executive function, and emotional regulation may be relevant.' },
  { id: 'neurotypical', name: 'Neurotypical tendencies', enabled: true, note: 'Default social communication norms may not fit everyone equally.' },
  { id: 'gottman', name: 'Gottman research', enabled: true, note: 'Bids for connection, repair attempts, and turning toward may be relevant.' },
  { id: 'nvc', name: 'Nonviolent Communication', enabled: true, note: 'Observations, feelings, needs, and requests can clarify the message.' },
  { id: 'active-listening', name: 'Active listening', enabled: true, note: 'Reflecting, paraphrasing, and withholding judgment can deepen understanding.' },
]

// Demo mode persists to localStorage under a dedicated key (migrated once from the
// original bare key). Signed-in accounts use Firestore as the source of truth, so
// local persistence is skipped to avoid leaking one account's data into another.
const LEGACY_PERSIST_KEY = 'staie-store-v0.3.3'
const DEMO_PERSIST_KEY = `demo-${LEGACY_PERSIST_KEY}`

function migrateDemoKey() {
  try {
    if (localStorage.getItem(DEMO_PERSIST_KEY) === null && localStorage.getItem(LEGACY_PERSIST_KEY) !== null) {
      localStorage.setItem(DEMO_PERSIST_KEY, localStorage.getItem(LEGACY_PERSIST_KEY))
      localStorage.removeItem(LEGACY_PERSIST_KEY)
    }
  } catch {
    // localStorage unavailable — nothing to migrate
  }
}

const modeAwareStorage = {
  getItem: () => {
    if (!useAuthStore.getState().demoMode) return null
    migrateDemoKey()
    return localStorage.getItem(DEMO_PERSIST_KEY)
  },
  setItem: (_name, value) => {
    if (!useAuthStore.getState().demoMode) return
    try {
      localStorage.setItem(DEMO_PERSIST_KEY, value)
    } catch {
      // storage full or unavailable — demo data stays in memory only
    }
  },
  removeItem: () => {},
}

export const useBridgeStore = create(
  persist(
    (set, get) => ({
      // Navigation: home is a virtual landing; other values are space ids
      activeSpace: 'home',
      activeView: 'talk', // 'talk' | 'media' | 'perspective'
      selectedTurnId: 1,
      activeSubtab: 'meaning',
      draftInput: '',
      chatDrafts: {},
      selectedVersionId: 1,
      selectedThreadId: 2,
      selectedSpaceId: 'deep',
      currentUserId: 'alex',
  participants: [USERS.alex, USERS.kat],
  conversationName: 'staie',
  spaces: seedSpaces,
  // Seeded lazily for demo mode only — the full conversation history is
  // ~900 KB of source and must not ship in every user's initial bundle.
  threads: [],
  turns: [],
  sharedNotes: seedSharedNotes,
  learnings: seedLearnings,
  memoryFacts: [],
  // Per-person communication profiles: { [participantId]: { [frameworkId]: { relevance, note, updatedAt } } }
  profiles: {},
  // Suggestion outcomes: which reply templates were tapped and actually sent.
  // Feeds the memory distiller so profiles learn what works for this pair.
  outcomes: [],
  pendingChipUse: null,
  frameworks: seedFrameworks,
  healthSnapshots: [],
  repairMode: false,
  peopleOpen: false, settingsOpen: false,
  workspaceOpen: false,
  perspectiveOpen: false,
  jumpToTurnId: null,
  theme: 'dark',
  // Multi-select state for moving/deleting messages
  selectionMode: false,
  selectedTurnIds: [],
  // Multi-select state for moving/deleting threads
  threadSelectionMode: false,
  selectedThreadIds: [],
  // Pending media keyed by threadId so it never leaks across spaces/threads
  pendingMedia: {},
  // Per-space last active view so returning to a space feels continuous
  spaceLastView: {},

  // Home playground: daily AI-generated content + playful interactions.
  // date is the local day (YYYY-MM-DD) the question/deck were generated for.
  play: { date: null, question: null, deck: [], nudges: [], archive: [] },

  // The Exchange: token-based ask/decline economy between participants.
  // tokenBalances: { [userId]: number }
  // exchanges: [{ id, fromId, toId, tier, content, cost, status, counter, reply, createdAt, updatedAt }]
  tokenBalances: {},
  exchanges: [],
  exchangeSuggestions: null,
  lastAllowanceWeek: null,
  // One free decline per participant per week; further declines cost DECLINE_COST.
  declineAllowance: { week: null, used: [] },

  // Time capsules: locked messages/songs that open after a date or when a
  // linked Exchange ask is completed.
  // [{ id, fromId, toId, kind: 'message'|'song', text, unlockType: 'time'|'ask',
  //    unlockAt, exchangeId, createdAt, openedAt }]
  capsules: [],

  // Notifications: read marker for the activity feed, per-space visit stamps
  // (drive the unread dots), and per-type in-app sound preferences
  // ('off' | 'soft' | 'chime' | 'pop').
  notifState: { feedReadAt: null, spaceVisitedAt: {}, threadReadAt: {}, activityReadAt: {} },
  notificationError: null,
  notifPrefs: {
    message: 'chime', exchange: 'soft', capsule: 'soft', nudge: 'soft',
    readReceipts: true,
    autoDownload: { wifi: true, mobile: false },
    dataSaver: false,
    uploadQuality: 'compressed', // 'compressed' | 'original'
    autoSaveGallery: false,
  },
  turnReceipts: {}, // Delivery and seen times for messages in the current workspace.
  quests: { week: null, items: [] }, // cooperative weekly quests (synced)
  digest: null, // "Your week" card (synced)

  markThreadRead: (threadId, at) => set((s) => {
    if (!(Date.parse(at) > (Date.parse(s.notifState.threadReadAt?.[threadId]) || 0))) return s
    return { notifState: { ...s.notifState, threadReadAt: { ...s.notifState.threadReadAt, [threadId]: at } } }
  }),

  markActivityRead: (id, at) => set((s) => {
    if (!(Date.parse(at) > (Date.parse(s.notifState.activityReadAt?.[id]) || 0))) return s
    return { notifState: { ...s.notifState, activityReadAt: { ...s.notifState.activityReadAt, [id]: at } } }
  }),

  markFeedRead: () => set((s) => ({
    notifState: { ...s.notifState, feedReadAt: nowISO() },
  })),

  setNotifPref: (kind, sound) => set((s) => ({
    notifPrefs: { ...s.notifPrefs, [kind]: sound },
  })),

  setPref: (key, value) => set((s) => ({
    notifPrefs: { ...s.notifPrefs, [key]: value },
  })),

  // ---- Navigation ----
  // Thread memory is per-launch: entering a room after a fresh app start
  // opens a new conversation (first message creates its thread); within the
  // same launch you always return to the thread you left. Notification
  // deep-links override this by selecting their thread explicitly.
  sessionTouchedSpaces: [],
  sessionLastThread: {},

  homeActivity: null,
  openHomeActivity: (homeActivity) => set({ activeSpace: 'home', perspectiveOpen: false, jumpToTurnId: null, homeActivity }),
  goHome: () => set({ activeSpace: 'home', perspectiveOpen: false, jumpToTurnId: null, homeActivity: null }),
  setSpace: (spaceId) => set((s) => {
    const lastView = s.spaceLastView[spaceId] || 'talk'
    const threadsInSpace = s.threads.filter((t) => t.spaceId === spaceId)
    // Remember where we left the room we're leaving (same-launch only).
    const sessionLastThread = s.selectedSpaceId && s.selectedThreadId
      ? { ...s.sessionLastThread, [s.selectedSpaceId]: s.selectedThreadId }
      : s.sessionLastThread
    const touched = s.sessionTouchedSpaces.includes(spaceId)
    const lastThread = touched ? sessionLastThread[spaceId] : null
    const selectedThreadId = touched
      ? (threadsInSpace.find((t) => t.id === lastThread)?.id
          ?? threadsInSpace.find((t) => t.id === s.selectedThreadId)?.id
          ?? threadsInSpace[0]?.id
          ?? null)
      : null
    return {
      activeSpace: spaceId,
      activeView: lastView,
      selectedSpaceId: spaceId,
      selectedThreadId,
      perspectiveOpen: false,
      jumpToTurnId: null,
      homeActivity: null,
      sessionLastThread,
      sessionTouchedSpaces: touched ? s.sessionTouchedSpaces : [...s.sessionTouchedSpaces, spaceId],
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

  // ---- Theme ----
  setTheme: (theme) => {
    const next = THEMES.includes(theme) ? theme : 'dark'
    persistTheme(next)
    applyTheme(next)
    set({ theme: next })
  },
  toggleTheme: () => set((s) => {
    const idx = THEMES.indexOf(s.theme)
    const next = THEMES[(idx + 1) % THEMES.length]
    persistTheme(next)
    applyTheme(next)
    return { theme: next }
  }),

  // ---- The Exchange ----
  // Weekly: balances refill UP TO the grant — earned tokens are never wiped,
  // and unused grants don't pile up (keeps scarcity without punishing earners).
  ensureWeeklyAllowance: () => set((s) => {
    const week = currentWeekKey()
    if (s.lastAllowanceWeek === week) return {}
    const balances = { ...s.tokenBalances }
    for (const p of s.participants) {
      balances[p.id] = Math.max(balances[p.id] || 0, WEEKLY_GRANT)
    }
    return { tokenBalances: balances, lastAllowanceWeek: week }
  }),

  setExchangeSuggestions: (recipientUid, suggestions) => set((s) => ({
    exchangeSuggestions: {
      byRecipient: { ...s.exchangeSuggestions?.byRecipient, [recipientUid]: { ...suggestions, fetchedAt: Date.now() } },
    },
  })),

  // Asking always costs ASK_COST (1). Two shapes: a bundle of three
  // questions (options) where the recipient picks the depth, or a single ask
  // (tier + content, used by time-capsule attachments). Rewards are minted
  // on completion, never taken from the asker beyond the flat price.
  createExchange: ({ toId, options, tier, content }) => {
    let created = null
    set((s) => {
      const balance = s.tokenBalances[s.currentUserId] || 0
      if (balance < ASK_COST) return {}
      const single = !options && typeof content === 'string'
      const clean = single ? null : Object.fromEntries(
        TIERS.map((t) => [t, (options?.[t] || '').trim()])
      )
      if (!single && TIERS.some((t) => !clean[t])) return {}
      if (single && !content.trim()) return {}
      const singleTier = TIERS.includes(tier) ? tier : 'light'
      created = {
        id: generateExchangeId(),
        fromId: s.currentUserId,
        toId,
        options: clean,
        tier: single ? singleTier : null, // bundles set it when the recipient picks
        content: single ? content.trim() : '',
        price: ASK_COST, // what the asker paid (refunded on decline/cancel)
        cost: single ? (TIER_COST[singleTier] ?? TIER_COST.light) : null, // recipient's reward
        status: 'pending',
        counter: null,
        reply: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      return {
        exchanges: [...s.exchanges, created],
        tokenBalances: { ...s.tokenBalances, [s.currentUserId]: balance - ASK_COST },
      }
    })
    return created
  },

  // Recipient picks which of the three questions to answer. That choice IS
  // the acceptance: the ask locks to that tier/content, and the reward is
  // that tier's cost, earned on completion.
  pickExchangeTier: (id, tier) => set((s) => {
    const ex = s.exchanges.find((e) => e.id === id)
    if (!ex || ex.status !== 'pending' || !ex.options?.[tier] || ex.toId !== s.currentUserId) return {}
    return {
      exchanges: s.exchanges.map((e) => e.id === id
        ? {
            ...e,
            tier,
            content: e.options[tier],
            cost: TIER_COST[tier] ?? TIER_COST.light,
            status: 'accepted',
            acceptedBy: s.currentUserId,
            updatedAt: new Date().toISOString(),
          }
        : e),
    }
  }),

  acceptExchange: (id) => set((s) => ({
    exchanges: s.exchanges.map((e) => e.id === id && e.status === 'pending'
      ? { ...e, status: 'accepted', acceptedBy: s.currentUserId, updatedAt: new Date().toISOString() }
      : e),
  })),

  declineExchange: (id) => set((s) => {
    const ex = s.exchanges.find((e) => e.id === id)
    if (!ex || ex.status !== 'pending') return {}
    const week = currentWeekKey()
    const allowance = s.declineAllowance?.week === week ? s.declineAllowance : { week, used: [] }
    const isFree = !allowance.used.includes(s.currentUserId)
    const recipientBalance = s.tokenBalances[s.currentUserId] || 0
    if (!isFree && recipientBalance < DECLINE_COST) return {}
    return {
      exchanges: s.exchanges.map((e) => e.id === id
        ? { ...e, status: 'declined', updatedAt: new Date().toISOString() }
        : e),
      tokenBalances: {
        ...s.tokenBalances,
        ...(isFree ? {} : { [s.currentUserId]: recipientBalance - DECLINE_COST }),
        // Refund what the asker actually paid (flat price on new asks).
        [ex.fromId]: (s.tokenBalances[ex.fromId] || 0) + (ex.price ?? ex.cost ?? 0),
      },
      declineAllowance: { week, used: isFree ? [...allowance.used, s.currentUserId] : allowance.used },
    }
  }),

  counterExchange: (id, counter) => set((s) => ({
    exchanges: s.exchanges.map((e) => e.id === id && e.status === 'pending'
      ? {
          ...e,
          status: 'countered',
          counter: {
            tier: counter.tier,
            content: (counter.content || '').trim(),
            cost: TIER_COST[counter.tier] ?? TIER_COST.light,
          },
          updatedAt: new Date().toISOString(),
        }
      : e),
  })),

  acceptCounter: (id) => set((s) => {
    const ex = s.exchanges.find((e) => e.id === id)
    if (!ex || ex.status !== 'countered' || !ex.counter) return {}
    // New asks charge a flat price up front — accepting a counter costs
    // nothing more. Legacy asks (no price field) settle the tier difference.
    const diff = ex.price != null ? 0 : ex.counter.cost - ex.cost
    const balance = s.tokenBalances[s.currentUserId] || 0
    if (diff > 0 && balance < diff) return {}
    return {
      exchanges: s.exchanges.map((e) => e.id === id
        ? {
            ...e,
            tier: e.counter.tier,
            content: e.counter.content,
            cost: e.counter.cost,
            counter: null,
            status: 'accepted',
            acceptedBy: s.currentUserId,
            updatedAt: new Date().toISOString(),
          }
        : e),
      tokenBalances: { ...s.tokenBalances, [s.currentUserId]: balance - diff },
    }
  }),

  declineCounter: (id) => set((s) => {
    const ex = s.exchanges.find((e) => e.id === id)
    if (!ex || ex.status !== 'countered') return {}
    return {
      exchanges: s.exchanges.map((e) => e.id === id
        ? { ...e, status: 'cancelled', counter: null, updatedAt: new Date().toISOString() }
        : e),
      tokenBalances: { ...s.tokenBalances, [s.currentUserId]: (s.tokenBalances[s.currentUserId] || 0) + (ex.price ?? ex.cost ?? 0) },
    }
  }),

  completeExchange: (id, reply) => set((s) => {
    const ex = s.exchanges.find((e) => e.id === id)
    if (!ex || ex.status !== 'accepted' || ex.toId !== s.currentUserId) return {}
    return {
      exchanges: s.exchanges.map((e) => e.id === id
        ? { ...e, status: 'completed', reply: (reply || '').trim(), updatedAt: new Date().toISOString() }
        : e),
      tokenBalances: { ...s.tokenBalances, [s.currentUserId]: (s.tokenBalances[s.currentUserId] || 0) + ex.cost },
    }
  }),

  // ---- People ----
  setCurrentUserId: (id) => set({ currentUserId: id }),
  togglePeople: () => set((s) => ({ peopleOpen: !s.peopleOpen })),
  closePeople: () => set({ peopleOpen: false }),
  toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen })),
  closeSettings: () => set({ settingsOpen: false }),
  addParticipant: (name) => set((s) => {
    const id = name.toLowerCase().replace(/\s+/g, '-') + '-' + generateId()
    const participant = { id, name, initial: name.charAt(0).toUpperCase() }
    return { participants: [...s.participants, participant] }
  }),
  removeParticipant: (id) => set((s) => ({
    participants: s.participants.filter((p) => p.id !== id),
    currentUserId: s.currentUserId === id ? s.participants[0]?.id : s.currentUserId,
  })),

  // ---- Linked partner (real account) ----
  // Upserted from the auth profile when a partner link (or name change) lands.
  linkPartnerParticipant: ({ uid, name }) => set((s) => {
    const initial = (name || '?').charAt(0).toUpperCase()
    if (s.participants.some((p) => p.id === uid)) {
      return {
        participants: s.participants.map((p) =>
          p.id === uid ? { ...p, name, initial } : p
        ),
      }
    }
    return { participants: [...s.participants, { id: uid, name, initial }] }
  }),
  unlinkPartnerParticipant: (uid) => set((s) => ({
    participants: s.participants.filter((p) => p.id !== uid),
  })),

  // ---- Input & workspace ----
  // Session drafts never enter room sync. Keep the existing unsent-input
  // guard populated while any conversation has a draft.
  setChatDraft: (key, text) => set(s => {
    const drafts = { ...s.chatDrafts }
    if (text) drafts[key] = text
    else delete drafts[key]
    return { chatDrafts: drafts, draftInput: text || Object.values(drafts)[0] || '' }
  }),
  setInput: (text) => set((s) => ({ draftInput: typeof text === 'function' ? text(s.draftInput) : text })),
  clearInput: () => set({ draftInput: '', activeScaffold: null }),
  toggleWorkspace: () => set((s) => ({ workspaceOpen: !s.workspaceOpen })),
  setSubtab: (sub) => set({ activeSubtab: sub }),

  // ---- Threads ----
  selectThread: (threadId) => set((s) => ({
    selectedThreadId: threadId,
    jumpToTurnId: threadId === s.selectedThreadId ? s.jumpToTurnId : null,
    sessionLastThread: s.selectedSpaceId
      ? { ...s.sessionLastThread, [s.selectedSpaceId]: threadId }
      : s.sessionLastThread,
  })),
  createThread: (name = 'New thread', topic = 'New topic', openQuestion = null) => set((s) => {
    const nextId = generateId()
    const nextThread = {
      id: nextId,
      spaceId: s.selectedSpaceId,
      name,
      kind: 'thread',
      state: 'open',
      topic,
      lastDiscussed: 'just now',
      openQuestion,
      createdAt: nowISO(),
    }
    return { threads: [...s.threads, nextThread], selectedThreadId: nextId }
  }),

  // ---- Selection ----
  enterSelectionMode: () => set({ selectionMode: true }),
  exitSelectionMode: () => set({ selectionMode: false, selectedTurnIds: [] }),
  toggleTurnSelection: (turnId) => set((s) => {
    const selected = new Set(s.selectedTurnIds)
    if (selected.has(turnId)) selected.delete(turnId)
    else selected.add(turnId)
    return { selectedTurnIds: Array.from(selected) }
  }),
  clearSelection: () => set({ selectedTurnIds: [] }),

  // ---- Thread selection ----
  enterThreadSelectionMode: () => set({ threadSelectionMode: true }),
  exitThreadSelectionMode: () => set({ threadSelectionMode: false, selectedThreadIds: [] }),
  toggleThreadSelection: (threadId) => set((s) => {
    const selected = new Set(s.selectedThreadIds)
    if (selected.has(threadId)) selected.delete(threadId)
    else selected.add(threadId)
    return { selectedThreadIds: Array.from(selected) }
  }),
  clearThreadSelection: () => set({ selectedThreadIds: [] }),

  // ---- Move / delete turns ----
  deleteTurns: (turnIds) => set((s) => {
    const nextTurns = s.turns.filter((t) => !turnIds.includes(t.id))
    const affectedThreadIds = new Set(s.turns.filter((t) => turnIds.includes(t.id)).map((t) => t.threadId))
    const { threads, selectedThreadId } = cleanupEmptyThreads(s.threads, nextTurns, affectedThreadIds, s.selectedThreadId)
    return {
      turns: nextTurns,
      threads,
      selectedThreadId,
      selectedTurnIds: s.selectedTurnIds.filter((id) => !turnIds.includes(id)),
    }
  }),
  moveTurns: ({ turnIds, targetThreadId, newThread }) => set((s) => {
    let threads = s.threads
    let targetId = targetThreadId

    if (newThread?.spaceId && newThread?.name) {
      const nextId = generateId()
      threads = [
        ...threads,
        {
          id: nextId,
          spaceId: newThread.spaceId,
          name: newThread.name,
          kind: 'thread',
          state: 'open',
          topic: newThread.name,
          lastDiscussed: 'just now',
          openQuestion: null,
          createdAt: nowISO(),
        },
      ]
      targetId = nextId
    }

    const targetThread = threads.find((t) => t.id === targetId)
    if (!targetThread) return {}

    const movedIds = new Set(turnIds)
    const nextTurns = s.turns.map((t) =>
      movedIds.has(t.id) ? { ...t, threadId: targetId } : t
    )

    const sourceThreadIds = new Set(s.turns.filter((t) => turnIds.includes(t.id)).map((t) => t.threadId))
    const { threads: cleanedThreads, selectedThreadId } = cleanupEmptyThreads(threads, nextTurns, sourceThreadIds, s.selectedThreadId)

    return {
      turns: nextTurns,
      threads: cleanedThreads,
      selectedTurnIds: [],
      selectionMode: false,
      selectedThreadId: targetId,
      selectedSpaceId: targetThread.spaceId,
      activeSpace: targetThread.spaceId,
      activeView: 'talk',
    }
  }),

  // ---- Move / delete threads ----
  deleteThreads: (threadIds) => set((s) => {
    const idSet = new Set(threadIds)
    const nextThreads = s.threads.filter((t) => !idSet.has(t.id))
    const nextTurns = s.turns.filter((t) => !idSet.has(t.threadId))
    const { threads, selectedThreadId } = cleanupEmptyThreads(nextThreads, nextTurns, new Set(), s.selectedThreadId)
    return {
      threads,
      turns: nextTurns,
      selectedThreadId,
      selectedThreadIds: s.selectedThreadIds.filter((id) => !idSet.has(id)),
      threadSelectionMode: false,
    }
  }),
  moveThreads: ({ threadIds, targetSpaceId }) => set((s) => {
    const idSet = new Set(threadIds)
    const nextThreads = s.threads.map((t) =>
      idSet.has(t.id) ? { ...t, spaceId: targetSpaceId } : t
    )
    let nextSelectedThreadId = s.selectedThreadId
    let nextSelectedSpaceId = s.selectedSpaceId
    let nextActiveSpace = s.activeSpace
    if (idSet.has(s.selectedThreadId)) {
      nextSelectedSpaceId = targetSpaceId
      nextActiveSpace = targetSpaceId
    }
    return {
      threads: nextThreads,
      selectedThreadIds: [],
      threadSelectionMode: false,
      selectedThreadId: nextSelectedThreadId,
      selectedSpaceId: nextSelectedSpaceId,
      activeSpace: nextActiveSpace,
    }
  }),
  mergeThreads: ({ threadIds, targetThreadId, newThread }) => set((s) => {
    const sourceIds = new Set(threadIds)
    if (sourceIds.has(targetThreadId)) sourceIds.delete(targetThreadId)
    if (sourceIds.size === 0) return {}

    let threads = s.threads
    let targetId = targetThreadId

    if (newThread?.spaceId && newThread?.name) {
      const nextId = generateId()
      threads = [
        ...threads,
        {
          id: nextId,
          spaceId: newThread.spaceId,
          name: newThread.name,
          kind: 'thread',
          state: 'open',
          topic: newThread.name,
          lastDiscussed: 'just now',
          openQuestion: null,
          createdAt: nowISO(),
        },
      ]
      targetId = nextId
    }

    const targetThread = threads.find((t) => t.id === targetId)
    if (!targetThread) return {}

    const nextTurns = s.turns.map((t) =>
      sourceIds.has(t.threadId) ? { ...t, threadId: targetId } : t
    )

    const { threads: cleanedThreads, selectedThreadId } = cleanupEmptyThreads(
      threads,
      nextTurns,
      sourceIds,
      s.selectedThreadId
    )

    return {
      turns: nextTurns,
      threads: cleanedThreads,
      selectedThreadIds: [],
      threadSelectionMode: false,
      selectedThreadId: targetId,
      selectedSpaceId: targetThread.spaceId,
      activeSpace: targetThread.spaceId,
      activeView: 'talk',
    }
  }),

  // ---- Shared memory ----
  editSharedMemory: (field, record, text) => set(s => {
    if (!['sharedNotes', 'learnings', 'memoryFacts'].includes(field)) return {}
    const updated = { ...record, text, updatedAt: nowISO(), source: 'shared-correction', visibility: 'shared' }
    return { [field]: s[field].flatMap(item => item !== record ? [item] : text ? [updated] : []) }
  }),
  removeProfileObservation: (participantId, lensId) => set(s => {
    const next = { ...s.profiles[participantId] }
    delete next[lensId]
    return { profiles: { ...s.profiles, [participantId]: next } }
  }),
  addSharedNote: (text) => set((s) => ({
    sharedNotes: [...s.sharedNotes, { text, agreed: true }],
  })),
  addLearning: (text) => set((s) => ({
    learnings: [...s.learnings, { text, date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }],
  })),
  // Durable AI-distilled couple memory (plans, preferences, jokes). Applies
  // ops from the memory distiller; keeps at most 30 facts, dropping the
  // oldest resolved ones first.
  upsertMemoryFacts: ({ add = [], update = [] }) => set((s) => {
    let facts = s.memoryFacts.map((f) => {
      const u = update.find((x) => x.id === f.id)
      if (!u) return f
      return {
        ...f,
        ...(u.status !== undefined ? { status: u.status } : {}),
        ...(u.text !== undefined ? { text: u.text } : {}),
        updatedAt: new Date().toISOString(),
      }
    })
    const existingTexts = new Set(facts.map((f) => f.text.toLowerCase()))
    const fresh = add.filter((f) => !existingTexts.has(f.text.toLowerCase()))
    facts = [...facts, ...fresh]
    if (facts.length > 30) {
      const resolved = facts.filter((f) => f.status === 'done' || f.status === 'past')
      const open = facts.filter((f) => f.status !== 'done' && f.status !== 'past')
      const resolvedKept = resolved.slice(-Math.max(0, 30 - open.length))
      facts = [...open, ...resolvedKept]
    }
    return { memoryFacts: facts }
  }),
  // AI-distilled per-person communication profiles (how each partner best
  // receives and processes). Applies entries from the memory distiller.
  upsertFrameworkProfiles: (entries) => set((s) => {
    const profiles = { ...s.profiles }
    for (const e of entries) {
      profiles[e.participantId] = {
        ...(profiles[e.participantId] || {}),
        [e.frameworkId]: { relevance: e.relevance, note: e.note, updatedAt: new Date().toISOString() },
      }
    }
    return { profiles }
  }),
  recordChipInsert: ({ key, label, prefix, threadId, chipKind = 'template', strategy = null }) => set((s) => {
    const outcome = {
      id: crypto.randomUUID(),
      kind: 'chip',
      chipKind,
      strategy,
      key,
      label,
      action: 'inserted',
      threadId,
      at: new Date().toISOString(),
    }
    return {
      outcomes: [...s.outcomes, outcome].slice(-50),
      pendingChipUse: { id: outcome.id, prefix },
    }
  }),
  // Starter lines the bar has already put in front of this user, per thread.
  // The analyst sees these so it never re-offers the same joke or callback:
  // an inside joke suggested twice is a joke killed.
  shownStarters: [],
  recordShownStarters: (threadId, strategies) => set((s) => {
    const texts = (strategies || []).flatMap((st) => st.starters || [])
    if (!threadId || texts.length === 0) return {}
    const existing = new Set(s.shownStarters.map((e) => e.text))
    const fresh = texts
      .filter((t) => !existing.has(t))
      .map((text) => ({ text, threadId, at: new Date().toISOString() }))
    if (fresh.length === 0) return {}
    return { shownStarters: [...s.shownStarters, ...fresh].slice(-60) }
  }),
  // Called when a message is sent: if the draft still contains the inserted
  // template's prefix, the suggestion genuinely made it into the conversation.
  markPendingChipSent: (sentText) => set((s) => {
    if (!s.pendingChipUse || !sentText.includes(s.pendingChipUse.prefix)) {
      return { pendingChipUse: null }
    }
    return {
      pendingChipUse: null,
      outcomes: s.outcomes.map((o) =>
        o.id === s.pendingChipUse.id ? { ...o, action: 'sent' } : o
      ),
    }
  }),
  toggleFramework: (id) => set((s) => ({
    frameworks: s.frameworks.map((f) => f.id === id ? { ...f, enabled: !f.enabled } : f),
  })),

  // ---- Turns ----
  jumpToTurn: (id) => {
    const state = get()
    const turn = state.turns.find((t) => t.id === id)
    const thread = state.threads.find((t) => t.id === turn?.threadId)
    if (!thread) return
    if (state.activeSpace !== thread.spaceId) state.setSpace(thread.spaceId)
    state.setView('talk')
    state.selectThread(thread.id)
    state.selectTurn(id)
    set({ jumpToTurnId: id })
  },
  finishTurnJump: (id) => set((s) => s.jumpToTurnId === id ? { jumpToTurnId: null } : s),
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

  addTurn: (turn) => {
    let created = null
    set((s) => {
      let threads = s.threads
      let threadId = turn.threadId ?? null
      // The turn's own space wins (e.g. call screenshots land in Photos
      // without yanking the user out of the call); fall back to selected.
      const targetSpaceId = turn.spaceId || s.selectedSpaceId
      if (!threadId || !threads.some((t) => t.id === threadId)) {
        // Only an explicitly selected thread catches a threadless message —
        // a fresh conversation creates its own thread instead of leaking
        // into the room's latest one.
        threadId = threads.find((t) => t.spaceId === targetSpaceId && t.id === s.selectedThreadId)?.id ?? null
      }
      if (!threadId) {
        // No thread in this space yet: the first message creates its own thread.
        const preview = (turn.text || '').replace(/^\[(Photo|Video|Voice note)]\s?/, '').trim().slice(0, 40)
        const starter = {
          id: generateId(),
          spaceId: targetSpaceId || s.spaces[0]?.id,
          name: preview || 'New conversation',
          kind: 'thread',
          state: 'open',
          topic: preview || 'New conversation',
          lastDiscussed: 'just now',
          openQuestion: null,
          createdAt: nowISO(),
        }
        threads = [...threads, starter]
        threadId = starter.id
      }
      const createdAt = turn.createdAt || nowISO()
      const time = turn.time || nowTime()
      created = {
        ...turn,
        ...messageClockData(createdAt),
        id: turn.id || generateId(),
        threadId,
        createdAt,
        time,
        editType: turn.editType || 'original',
        versions: turn.versions || [{ id: 1, kind: 'original', text: turn.text, createdAt: time }],
        reactions: turn.reactions || {},
        comments: turn.comments || [],
      }
      const nextThreads = threads.map((t) =>
        t.id === threadId ? { ...t, lastDiscussed: 'just now', state: t.state === 'resolved' ? 'open' : t.state } : t
      )
      const nextTurns = [...s.turns, created]
      const previousHealth = s.healthSnapshots.length > 0 ? s.healthSnapshots[s.healthSnapshots.length - 1] : null
      const health = calculateHealth(nextTurns, nextThreads, previousHealth)
      const healthSnapshot = { ...health, timestamp: new Date().toISOString() }
      return {
        turns: nextTurns,
        threads: nextThreads,
        // Sending into a thread means viewing it — a fresh conversation shows
        // its first message immediately.
        selectedThreadId: threadId,
        selectedTurnId: created.id,
        activeView: 'talk',
        healthSnapshots: [...s.healthSnapshots, healthSnapshot].slice(-50),
      }
    })
    return created
  },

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
        : { ...t, comments: [...(t.comments || []), { id: generateId(), userId, text, createdAt: nowISO() }] }
    ),
  })),

  // ---- Home playground ----
  setPlayContent: ({ date, question, deck, archive, promptVersion }) => set((s) => ({
    play: { ...s.play, date, question, deck, ...(archive ? { archive } : {}), ...(promptVersion ? { promptVersion } : {}) },
  })),

  setQuests: (quests, balances) => set((s) => ({
    quests,
    ...(balances ? { tokenBalances: balances } : {}),
  })),

  setDigest: (digest) => set({ digest }),

  answerDailyQuestion: (userId, text) => set((s) => {
    if (!s.play.question) return {}
    return {
      play: {
        ...s.play,
        question: {
          ...s.play.question,
          answers: {
            ...(s.play.question.answers || {}),
            [userId]: { text, createdAt: nowISO() },
          },
        },
      },
    }
  }),

  sendNudge: (type) => set((s) => {
    const from = s.currentUserId
    const to = s.participants.find((p) => p.id !== from)?.id ?? null
    const nudge = { id: generateId(), from, to, type, createdAt: nowISO() }
    return { play: { ...s.play, nudges: [nudge, ...(s.play.nudges || [])].slice(0, 10) } }
  }),

  useDeckCard: (id) => set((s) => ({
    play: { ...s.play, deck: (s.play.deck || []).filter((c) => c.id !== id) },
  })),

  // ---- Time capsules ----
  createCapsule: ({ toId, kind, text, unlockType, unlockAt, exchangeId }) => set((s) => {
    const capsule = {
      id: generateId(),
      fromId: s.currentUserId,
      toId,
      kind: kind || 'message',
      text: (text || '').trim(),
      unlockType,
      unlockAt: unlockAt || null,
      exchangeId: exchangeId || null,
      createdAt: nowISO(),
      openedAt: null,
    }
    return { capsules: [...s.capsules, capsule] }
  }),

  openCapsule: (id) => set((s) => ({
    capsules: s.capsules.map((c) =>
      c.id === id && !c.openedAt ? { ...c, openedAt: nowISO() } : c
    ),
  })),

  deleteCapsule: (id) => set((s) => ({
    capsules: s.capsules.filter((c) => c.id !== id),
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

  // Generic field patch (e.g. async voice-note transcript landing after send).
  updateTurnFields: (id, patch) => set((s) => ({
    turns: s.turns.map((t) => (t.id === id ? { ...t, ...patch } : t)),
  })),
  updateThreadAnalysis: (threadId, result) => set((s) => ({
    threads: s.threads.map((t) => {
      if (t.id !== threadId) return t
      const analysis = result?.analysis || result || null
      const openPoint = result?.openPoint ?? result?.analysis?.openPoint
      const suggestedName = result?.suggestedName ?? result?.analysis?.suggestedName      // AI may name threads the user left with a placeholder name; never rename user-named threads.
      const isPlaceholder = ['New thread', 'New topic', 'New conversation'].includes(t.name)
      const feelsResolved = (result?.feelsResolved ?? result?.analysis?.feelsResolved) === true
      return {
        ...t,
        analysis,
        openQuestion: typeof openPoint === 'string' && openPoint.trim() ? openPoint : null,
        state: feelsResolved ? 'resolved' : 'open',
        ...(isPlaceholder && typeof suggestedName === 'string' && suggestedName.trim()
          ? { name: suggestedName.trim().slice(0, 60) }
          : {}),
        lastAnalyzedAt: new Date().toISOString(),
      }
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

  // ---- Firestore sync (signed-in accounts only; demo mode never calls these) ----
  hydrateFromRemote: ({ threads, turns, memory, config, asUserId }) => set((s) => ({
    threads: threads ?? [],
    turns: turns ?? [],
    sharedNotes: memory?.sharedNotes ?? [],
    learnings: memory?.learnings ?? [],
    memoryFacts: memory?.facts ?? [],
    profiles: memory?.profiles ?? {},
    outcomes: memory?.outcomes ?? [],
    frameworks: memory?.frameworks ?? s.frameworks,
    spaces: config?.spaces ?? s.spaces,
    conversationName: config?.conversationName ?? s.conversationName,
    participants: config?.participants ?? s.participants,
    // In a shared room the creator is participants[0]; the partner hydrating
    // the same room must still be themselves.
    currentUserId: (asUserId && config?.participants?.some((p) => p.id === asUserId))
      ? asUserId
      : config?.participants?.[0]?.id ?? s.currentUserId,
    activeSpace: 'home',
    activeView: 'talk',
    selectedTurnId: null,
    jumpToTurnId: null,
    homeActivity: null,
    selectedVersionId: null,
    // Fresh launch: no thread selected — entering a room opens a new
    // conversation; the per-launch memory takes over from there.
    selectedThreadId: null,
    selectedSpaceId: threads?.[0]?.spaceId ?? 'deep',
    selectionMode: false,
    selectedTurnIds: [],
    threadSelectionMode: false,
    selectedThreadIds: [],
    pendingMedia: {},
    healthSnapshots: [],
    play: { date: null, question: null, deck: [], nudges: [], archive: [] },
    shownStarters: [],
    tokenBalances: {},
    exchanges: [],
    exchangeSuggestions: null,
    lastAllowanceWeek: null,
    declineAllowance: { week: null, used: [] },
    capsules: [],
    quests: { week: null, items: [] },
    digest: null,
    turnReceipts: {},
    notifState: { feedReadAt: null, spaceVisitedAt: {}, threadReadAt: {}, activityReadAt: {} },
    notifPrefs: {
      message: 'chime', exchange: 'soft', capsule: 'soft', nudge: 'soft',
      readReceipts: true,
      autoDownload: { wifi: true, mobile: false },
      dataSaver: false,
      uploadQuality: 'compressed',
      autoSaveGallery: false,
    },
  })),

  applyRemoteTurns: (upserts, deletedIds) => set((s) => {
    const deleted = new Set(deletedIds)
    const upsertMap = new Map(upserts.map((t) => [t.id, t]))
    const kept = s.turns.filter((t) => !deleted.has(t.id))
    const existingIds = new Set(kept.map((t) => t.id))
    return {
      turns: [
        ...kept.map((t) => upsertMap.get(t.id) || t),
        ...upserts.filter((t) => !existingIds.has(t.id)),
      ],
    }
  }),

  applyRemoteThreads: (upserts, deletedIds) => set((s) => {
    const deleted = new Set(deletedIds)
    const upsertMap = new Map(upserts.map((t) => [t.id, t]))
    const kept = s.threads.filter((t) => !deleted.has(t.id))
    const existingIds = new Set(kept.map((t) => t.id))
    const threads = [
      ...kept.map((t) => upsertMap.get(t.id) || t),
      ...upserts.filter((t) => !existingIds.has(t.id)),
    ]
    const selectedMissing = s.selectedThreadId && !threads.some((t) => t.id === s.selectedThreadId)
    return {
      threads,
      ...(selectedMissing ? { selectedThreadId: threads[0]?.id ?? null } : {}),
    }
  }),

  applyRemoteMeta: ({ memory, config, play, gestures, exchange, capsules, notif, turnReceipts, quests, digest }) => set((s) => ({
    ...(memory ? {
      sharedNotes: memory.sharedNotes ?? [],
      learnings: memory.learnings ?? [],
      memoryFacts: memory.facts ?? [],
      profiles: memory.profiles ?? {},
      outcomes: memory.outcomes ?? [],
      frameworks: memory.frameworks ?? s.frameworks,
    } : {}),
    ...(config ? {
      spaces: config.spaces ?? s.spaces,
      conversationName: config.conversationName ?? s.conversationName,
      participants: config.participants ?? s.participants,
    } : {}),
    ...(play ? {
      play: {
        date: play.date ?? null,
        promptVersion: play.promptVersion ?? null,
        question: play.question ?? null,
        deck: play.deck ?? [],
        nudges: play.nudges ?? [],
        archive: play.archive ?? [],
        passBall: play.passBall ?? null,
        twoTruths: play.twoTruths ?? null,
        teachMe: play.teachMe ?? null,
        teachMeLog: play.teachMeLog ?? [],
      },
    } : {}),
    ...(gestures ? { play: { ...s.play, nudges: gestures } } : {}),
    ...(exchange ? {
      tokenBalances: exchange.tokenBalances ?? {},
      exchanges: exchange.exchanges ?? [],
      exchangeSuggestions: exchange.exchangeSuggestions ?? null,
      lastAllowanceWeek: exchange.lastAllowanceWeek ?? null,
      declineAllowance: exchange.declineAllowance ?? { week: null, used: [] },
    } : {}),
    ...(quests ? { quests: { week: quests.week ?? null, items: quests.items ?? [] } } : {}),
    ...(digest ? { digest: digest.text ? digest : null } : {}),
    ...(turnReceipts ? { turnReceipts } : {}),
    ...(capsules ? { capsules: capsules.capsules ?? [] } : {}),
    ...(notif ? {
      notifState: {
        feedReadAt: Date.parse(s.notifState.feedReadAt) > (Date.parse(notif.feedReadAt) || 0) ? s.notifState.feedReadAt : (notif.feedReadAt ?? null),
        spaceVisitedAt: mergeReadDates(s.notifState.spaceVisitedAt, notif.spaceVisitedAt),
        threadReadAt: mergeReadDates(s.notifState.threadReadAt, notif.threadReadAt),
        activityReadAt: mergeReadDates(s.notifState.activityReadAt, notif.activityReadAt),
      },
      notifPrefs: {
        message: notif.prefs?.message ?? 'chime',
        exchange: notif.prefs?.exchange ?? 'soft',
        capsule: notif.prefs?.capsule ?? 'soft',
        nudge: notif.prefs?.nudge ?? 'soft',
        readReceipts: notif.prefs?.readReceipts ?? true,
        autoDownload: notif.prefs?.autoDownload ?? { wifi: true, mobile: false },
        dataSaver: notif.prefs?.dataSaver ?? false,
        uploadQuality: notif.prefs?.uploadQuality ?? 'compressed',
        autoSaveGallery: notif.prefs?.autoSaveGallery ?? false,
      },
    } : {}),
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
        // On voice notes the transcript IS the text — editing one fixes the other
        ...(t.kind === 'voice' ? { transcript: newText } : {}),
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
    const newText = `[Rephrased: ${optionLabel}]: ${turn.text}`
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

  // ---- Repair ----
  toggleRepairMode: () => set((s) => ({ repairMode: !s.repairMode })),

  // ---- Delete / remove media ----
  removeMediaFromTurn: (id) => set((s) => {
    const turn = s.turns.find((t) => t.id === id)
    if (!turn) return s
    if (turn.mediaUrl) URL.revokeObjectURL(turn.mediaUrl)
    const textOnly = turn.text.replace(/^\[(Photo|Video)]\s?/, '').trim()
    if (!textOnly) {
      const nextTurns = s.turns.filter((t) => t.id !== id)
      const affectedThreadIds = new Set([turn.threadId])
      const { threads, selectedThreadId } = cleanupEmptyThreads(s.threads, nextTurns, affectedThreadIds, s.selectedThreadId)
      return { turns: nextTurns, threads, selectedThreadId }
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
    const nextTurns = s.turns.filter((t) => t.id !== id)
    const affectedThreadIds = turn ? new Set([turn.threadId]) : new Set()
    const { threads, selectedThreadId } = cleanupEmptyThreads(s.threads, nextTurns, affectedThreadIds, s.selectedThreadId)
    return { turns: nextTurns, threads, selectedThreadId }
  }),
}), {
  name: LEGACY_PERSIST_KEY,
  version: 3,
  storage: createJSONStorage(() => modeAwareStorage),
  migrate: (persistedState, version) => {
    const state = { ...persistedState }
    if (version < 1) {
      if (Array.isArray(state.turns)) {
        state.turns = state.turns.map((t, i) => ({
          ...t,
          createdAt: t.createdAt || new Date(Date.now() - (state.turns.length - i) * 1000).toISOString(),
        }))
      }
      if (Array.isArray(state.threads)) {
        state.threads = state.threads.map((t, i) => ({
          ...t,
          createdAt: t.createdAt || new Date(Date.now() - (state.threads.length - i) * 1000).toISOString(),
        }))
      }
    }
    if (version < 2) {
      // Rename the 'bridge' space to 'deep' and the bridgeTranslation field.
      if (Array.isArray(state.spaces)) {
        state.spaces = state.spaces.map((s) =>
          s.id === 'bridge'
            ? { ...s, id: 'deep', name: s.name === 'Bridge' || s.name === 'staie' ? 'Deep' : s.name }
            : s,
        )
      }
      if (Array.isArray(state.threads)) {
        state.threads = state.threads.map((t) =>
          t.spaceId === 'bridge' ? { ...t, spaceId: 'deep' } : t,
        )
      }
      if (Array.isArray(state.turns)) {
        state.turns = state.turns.map((t) => {
          if (t.spaceId === 'bridge') {
            t = { ...t, spaceId: 'deep' }
          }
          if (t.thread?.spaceId === 'bridge') {
            t = { ...t, thread: { ...t.thread, spaceId: 'deep' } }
          }
          if (t.analysis?.bridgeTranslation !== undefined) {
            const { bridgeTranslation, ...restAnalysis } = t.analysis
            t = { ...t, analysis: { ...restAnalysis, neutralTranslation: bridgeTranslation } }
          }
          return t
        })
      }
      if (state.selectedSpaceId === 'bridge') {
        state.selectedSpaceId = 'deep'
      }
      if (state.activeSpace === 'bridge') {
        state.activeSpace = 'deep'
      }
      if (state.spaceLastView) {
        state.spaceLastView = Object.fromEntries(
          Object.entries(state.spaceLastView).map(([k, v]) => [k === 'bridge' ? 'deep' : k, v]),
        )
      }
    }
    if (version < 3) delete state.promptInterests
    return state
  },
  partialize: (state) => Object.fromEntries(
    Object.entries(state).filter(([key]) => !['chatDrafts', 'pendingMedia', 'turnReceipts', 'jumpToTurnId', 'sessionTouchedSpaces', 'sessionLastThread'].includes(key))
  ),
}))

// Demo conversations seed on demand: only in demo mode, and only when the
// demo has no data yet (persisted demo state rehydrates synchronously, so a
// returning demo session already has turns and skips this).
if (useAuthStore.getState().demoMode && useBridgeStore.getState().turns.length === 0) {
  import('./seedData').then(({ seedThreads, seedTurns }) => {
    if (useAuthStore.getState().demoMode && useBridgeStore.getState().turns.length === 0) {
      useBridgeStore.setState({ threads: seedThreads, turns: seedTurns })
    }
  })
}
