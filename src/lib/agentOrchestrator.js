import { callGemini } from './gemini'

const CONFIDENCE_THRESHOLD = 70

/**
 * Orchestrates the multi-agent analysis pipeline for a normal turn:
 * 1. Listener — extracts meaning, need, fear, request, moves, confidence.
 * 2. Confidence Checker — validates the Listener result.
 * 3. If confidence is high enough, runs Curiosity Coach, Staie, and Framework Selector in parallel.
 * 4. If confidence is low, returns a clarification request (Communication Staie).
 */
export async function analyzeTurn(turn, context, previousClarifications = []) {
  const listenerResult = await callGemini('listener', {
    turn,
    context,
    spaceId: context.spaceId,
    previousClarifications,
  })

  const confidenceResult = await callGemini('confidence', {
    turn,
    listenerAnalysis: listenerResult,
    spaceId: context.spaceId,
  })

  const confidenceScore = Number(confidenceResult.confidenceScore) || Number(listenerResult.confidence) || 50

  if (confidenceScore < CONFIDENCE_THRESHOLD) {
    return {
      status: 'clarification_needed',
      analysis: {
        ...normalizeListenerResult(listenerResult),
        confidence: confidenceScore,
        moves: listenerResult.moves || ['Sharing experience'],
        suggestions: listenerResult.suggestions || [],
      },
      clarification: {
        question: confidenceResult.clarificationQuestion || 'What did you mean here?',
        uncertainAbout: Array.isArray(confidenceResult.uncertainAbout) ? confidenceResult.uncertainAbout : [],
        answers: [],
      },
    }
  }

  const [curiosityResult, translationResult, frameworkResult] = await Promise.all([
    callGemini('curiosity', {
      turn,
      analysis: listenerResult,
      context,
      spaceId: context.spaceId,
    }),
    callGemini('translation', {
      turn,
      analysis: listenerResult,
      context,
      spaceId: context.spaceId,
    }),
    callGemini('frameworkSelector', {
      turn,
      analysis: listenerResult,
      context,
      spaceId: context.spaceId,
    }),
  ])

  return {
    status: 'complete',
    analysis: {
      ...normalizeListenerResult(listenerResult),
      confidence: confidenceScore,
      moves: listenerResult.moves || ['Sharing experience'],
      neutralTranslation: translationResult.translation || listenerResult.neutralTranslation || '',
      curiosityQuestions: Array.isArray(curiosityResult) ? curiosityResult : [],
      frameworks: Array.isArray(frameworkResult.frameworks) ? frameworkResult.frameworks : [],
      suggestions: listenerResult.suggestions || [],
    },
  }
}

/**
 * Re-runs analysis after a clarification answer has been collected.
 */
export async function analyzeWithClarification(turn, context, clarification) {
  const previousClarifications = clarification?.answers || []
  return analyzeTurn(turn, context, previousClarifications)
}

/**
 * Analyzes a whole thread: its arc, unresolved need, interaction pattern, and next-step suggestion.
 */
export async function analyzeThread(thread, turns, context) {
  return callGemini('threadSummarizer', {
    thread,
    turns: turns.slice(-20),
    context,
  })
}

/**
 * Facilitates a repair conversation when the interaction is stuck.
 */
export async function runRepairMode(turns, context, participants) {
  return callGemini('repair', {
    turns: turns.slice(-8),
    context,
    participants,
  })
}

/**
 * Retrospective analysis of a historical turn using current relationship memory.
 */
export async function runTimeTravel(turn, context) {
  return callGemini('timeTravel', {
    turn,
    context,
  })
}

/**
 * Transcribes a voice note. Returns a placeholder transcript for demo.
 */
export async function transcribeVoiceNote(blob, context) {
  // In a real implementation, this would send the audio to a transcription service.
  // For the demo, we ask Gemini for a plausible placeholder transcript based on context.
  return callGemini('transcribe', {
    context,
    transcript: '[Voice note placeholder]',
  })
}

function normalizeListenerResult(result) {
  return {
    emotion: result.emotion || 'TBD',
    need: result.need || 'TBD',
    fear: result.fear || 'TBD',
    request: result.request || 'TBD',
  }
}
