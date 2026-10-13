// All AI calls go through Cloud Functions: the Gemini key and the agent
// prompts live server-side, and only signed-in users can call them (demo mode
// signs in anonymously). This module is just the client for those callables
// plus the offline mock for signed-out development.
import { getFunctions, httpsCallable } from 'firebase/functions'
import { auth, firebaseApp } from './firebase'

const functions = getFunctions(firebaseApp, 'europe-west1')
const callAgentFn = httpsCallable(functions, 'callAgent')
const transcribeAudioFn = httpsCallable(functions, 'transcribeAudio')

// ---- Voice-note transcription (real audio, not an agent persona) ----

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = () => reject(new Error('Could not read the recording.'))
    reader.readAsDataURL(blob)
  })
}

// Returns the transcript text, or null when transcription is unavailable
// (signed out, function unreachable, unreadable audio).
export async function transcribeAudio(blob) {
  await auth.authStateReady()
  if (!blob || !auth.currentUser) return null
  try {
    const res = await transcribeAudioFn({
      data: await blobToBase64(blob),
      mimeType: blob.type || 'audio/webm',
    })
    return res.data?.text || null
  } catch {
    return null
  }
}

export async function callGemini(agentKey, payload) {
  await auth.authStateReady()
  if (!auth.currentUser) {
    console.warn('No signed-in user. Returning mock data.')
    return getMockResponse(agentKey, payload)
  }
  const res = await callAgentFn({ agentKey, payload })
  return res.data
}

function getMockResponse(agentKey, payload) {
  const text = payload?.turn?.text || payload?.rawThought || payload?.transcript || ''
  const length = text.length

  if (agentKey === 'turnAnalyst') {
    const confidence = length > 40 ? 78 : 45
    const result = {
      emotion: length > 40 ? 'Longing, discouragement (mock)' : 'Uncertain (mock)',
      need: 'To be understood and to understand the other (mock)',
      fear: 'That the message will be misread (mock)',
      request: 'A question or reflection rather than a quick fix (mock)',
      moves: ['Sharing experience'],
      neutralTranslation: 'This person may be trying to share something important and is hoping the response will stay curious.',
      curiosityQuestions: [
        'What was that like for you?',
        'Can you tell me more about what part matters most?',
        'What would help you feel understood right now?',
      ],
      suggestions: [
        'You could ask what part matters most to them',
        'Try reflecting back what you heard before adding your own take',
        'This might not be the moment to problem-solve',
      ],
      confidence,
      afterSend: {
        note: '',
        followUpAfterHours: 4,
        followUpNote: 'It has been a while, a gentle check-in fits now.',
        followUp: ['how did it go?', 'thinking about earlier'],
        anyway: ['still thinking about this', 'one more thing before I forget'],
      },
      replyStrategies: [
        {
          label: 'Acknowledge',
          icon: '👂',
          starters: ['That sounds like a lot', 'I had no idea it felt like that', 'Thanks for telling me this'],
        },
        {
          label: 'Ask more',
          icon: '❓',
          starters: ['What was the hardest part?', 'How long has this been sitting with you?', 'What would help right now?'],
        },
        {
          label: 'Share back',
          icon: '🌱',
          starters: ['Something similar happened to me', 'I have been thinking about this too', 'From my side it looked like'],
        },
        {
          label: 'Lighten it',
          icon: '✨',
          starters: ['Okay but imagine us', 'On a lighter note', 'You know what this calls for?'],
        },
      ],
    }
    if (confidence < 70) result.clarificationQuestion = 'What would help me understand what you need right now?'
    return result
  }

  if (agentKey === 'replyContinuation') {
    return {
      continuations: [
        'and I want to get this right',
        'when you have a minute',
        'because it matters to me',
      ],
    }
  }

  if (agentKey === 'memoryDistiller') {
    return { add: [], update: [], profiles: [] }
  }

  if (agentKey === 'threadSummarizer') {
    return {
      summary: 'This thread seems to be circling around a concern without quite landing on a shared understanding. Both people are trying to connect, but the replies may be moving past each other.',
      openNeed: 'To feel heard and to know the other person is really taking the concern in.',
      tension: 'One person is raising a pattern while the other is responding to the latest example.',
      pattern: 'Pattern → Example mismatch',
      suggestedFocus: 'Slow down and ask what the concern looks like from the other person\'s side before problem-solving.',
      openPoint: 'The original concern is still waiting for a direct answer (mock).',
      suggestedName: 'Unspoken concern (mock)',
      feelsResolved: false,
      confidence: 68,
    }
  }

  if (agentKey === 'repair') {
    return {
      patternDescription: 'Both participants seem to care, but they are operating at different levels of abstraction: one is naming the framework, the other is asking for the first example.',
      questions: [
        { for: 'kat', question: 'What is one small concrete moment where you felt the framework could have helped?' },
        { for: 'alex', question: 'What would help you feel safe enough to look at the framework before the examples?' },
      ],
      suggestedPause: 'It may help to slow down and agree on the goal of this conversation before continuing.',
    }
  }

  if (agentKey === 'timeTravel') {
    return {
      likelyIntention: 'The person was probably trying to name the conversation they wanted to have, not accuse the other.',
      likelyReceived: 'The other person may have heard a request to start a long, abstract discussion when they were ready for a concrete example.',
      divergence: 'The turn moved from a specific invitation to a meta-framework before both people agreed on that shift.',
      compassionNote: 'Both people were trying to protect the relationship; the mismatch was in the starting point, not in the caring.',
    }
  }

  if (agentKey === 'reflection') {
    return {
      emotion: 'Overwhelm or longing (mock)',
      need: 'Clarity and a sense of being heard (mock)',
      fear: 'That the real message will get lost (mock)',
      request: 'Space to sort thoughts and a partner who stays curious (mock)',
      draft: 'I am still figuring out what I want to say, but I think the important part is...',
    }
  }

  if (agentKey === 'exchangeGenerator') {
    return {
      light: [
        'Rate your day from 1 to 10 and tell me why in one line',
        'What did you actually eat today? Be honest',
        'Send me one emoji that sums up your mood right now',
      ],
      medium: [
        'Send me a photo of what you can see from where you are',
        'Send me a song that sounds like your week so far',
        'Tell me one small thing that happened today that I don\'t know about',
      ],
      deep: [
        'What\'s one thing you\'ve been carrying around that you haven\'t told me yet?',
        'Tell me about a moment this week when you thought of me',
        'What\'s something you wish I asked you about more?',
      ],
    }
  }

  if (agentKey === 'playGenerator') {
    return {
      question: 'What made you laugh today — even a little?',
      deck: [
        { type: 'question', emoji: '🎲', text: 'What is your current unpopular opinion?' },
        { type: 'thisOrThat', emoji: '⚖️', text: 'Slow morning together or spontaneous night out?' },
        { type: 'dare', emoji: '📸', text: 'Dare: send a photo of your exact view right now' },
        { type: 'song', emoji: '🎧', text: 'Send a song that sounds like your mood today' },
        { type: 'photo', emoji: '🌇', text: 'Photo prompt: something small that made you smile' },
        { type: 'dare', emoji: '💌', text: 'Dare: compliment them in exactly five words' },
      ],
    }
  }

  return {}
}
