export interface Turn {
  id: number | string
  user: string
  text: string
  time: string
  thread_id?: string
  context_position?: number
  analysis?: TurnAnalysis
}

export interface TurnAnalysis {
  emotion: string
  need: string
  fear: string
  request: string
  confidence: number
  moves: CommunicationMove[]
  curiosityQuestions?: string[]
  timestamp?: string
}

export type CommunicationMove =
  | 'Sharing experience'
  | 'Asking'
  | 'Explaining / Clarifying'
  | 'Defending intention'
  | 'Validating'
  | 'Repairing'
  | 'Changing topic'
  | 'Withdrawing'

export interface RelationshipMemory {
  id: string
  type: 'sharedNote' | 'learning' | 'preference'
  content: string
  agreed_by: string[]
  created_at: string
}

export interface HealthSnapshot {
  connection: number
  curiosity: number
  understanding: number
  defensiveness: number
  drift: number
}

export interface Pattern {
  name: string
  desc: string
  frequency: string
}

export type DeckCardType = 'question' | 'dare' | 'thisOrThat' | 'song' | 'photo'

export interface DeckCard {
  id: string
  type: DeckCardType
  emoji: string
  text: string
}

export interface Nudge {
  id: string
  from: string
  to: string | null
  type: 'wave' | 'hug' | 'thinking' | 'miss' | 'kiss' | 'love'
  createdAt: string
}

export interface DailyQuestionState {
  text: string
  answers: Record<string, { text: string; createdAt: string }>
}

export interface PlayState {
  date: string | null
  question: DailyQuestionState | null
  deck: DeckCard[]
  nudges: Nudge[]
}

export type CapsuleKind = 'message' | 'song'
export type CapsuleUnlockType = 'time' | 'ask'

export interface TimeCapsuleItem {
  id: string
  fromId: string
  toId: string
  kind: CapsuleKind
  text: string
  unlockType: CapsuleUnlockType
  unlockAt: string | null
  exchangeId: string | null
  createdAt: string
  openedAt: string | null
}
