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
