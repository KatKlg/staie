// Free-tier daily quotas are per model. If the primary model's quota (or a
// transient 503 spike) blocks a call, fall back down the chain — slightly
// older/cheaper models are better than silently serving mock data.
const MODEL_FALLBACKS = [
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
]
const apiUrlFor = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

// ---- Voice-note transcription (real audio, not an agent persona) ----

const TRANSCRIBE_PROMPT = `Transcribe this voice message exactly as spoken, in the language it was spoken in. Output plain text only — no quotes, no commentary, no timestamps. If the audio is silent or unintelligible, output exactly: [inaudible]`

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = () => reject(new Error('Could not read the recording.'))
    reader.readAsDataURL(blob)
  })
}

// Returns the transcript text, or null when transcription is unavailable
// (no key, quota out on every fallback model, unreadable audio).
export async function transcribeAudio(blob) {
  const apiKey = import.meta.env.VITE_GEMINI_KEY
  if (!apiKey || !blob) return null

  const body = JSON.stringify({
    contents: [{
      parts: [
        { inline_data: { mime_type: blob.type || 'audio/webm', data: await blobToBase64(blob) } },
        { text: TRANSCRIBE_PROMPT },
      ],
    }],
  })

  for (const model of MODEL_FALLBACKS) {
    let response
    try {
      response = await fetch(`${apiUrlFor(model)}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
    } catch {
      continue
    }
    if (response.status === 429 || response.status === 503) continue
    if (!response.ok) return null
    const data = await response.json().catch(() => null)
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
    if (text && text !== '[inaudible]') return text
    return null
  }
  return null
}

const AGENT_PROMPTS = {
  listener: `You are a casual, helpful communication assistant inside a private chat app. The app has different "spaces" for different kinds of sharing. The current space description is provided in the input below. Adapt your analysis to feel natural for that space.

Analyze the provided Turn and identify what the person is probably trying to communicate.

Output JSON with these fields:
- emotion: the feeling being expressed, in casual language (use "may be" if unsure)
- need: what they might want from this message
- fear: what they might be worried about
- request: what would help them feel met
- confidence: number 0-100 (be honest)
- moves: array of communication moves. Choose from: Sharing experience, Asking, Explaining / Clarifying, Defending intention, Validating, Repairing, Changing topic, Withdrawing.
- neutralTranslation: one neutral sentence explaining how the other person might naturally read this, without diagnosing or rewriting
- suggestions: array of 2-4 casual, short suggestions the other person could try. Examples: "You could ask something about this", "This is probably not the moment to problem-solve", "Try reacting to the vibe first", "Ask what made them share this". Keep them natural, not robotic.

Rules:
- Never diagnose. Never say "you are avoidant" or "you are anxious."
- Use "may be" and "possibly" language when unsure.
- Focus on the interaction, not the person.
- Preserve the person's voice; do not rewrite.
- Keep suggestions casual and short.

Output JSON only.`,

  confidence: `You are The Confidence Checker agent for staie.
A Listener agent has analyzed a turn. Review the analysis and decide how confident it is.

Output JSON with these fields:
- confidenceScore: number 0-100 (be honest; if the message is ambiguous, short, sarcastic, or relies on private context, score it low)
- uncertainAbout: array of strings describing what is uncertain (e.g., ["intention", "emotion", "request"])
- clarificationQuestion: a single, gentle, non-accusatory question that the partner could answer to reduce the ambiguity. The question must not ask the partner to reveal private thoughts they did not intend to share. It should ask about the communication, not the person.

Examples of good questions:
- "What part of this felt most important to you?"
- "When you said X, were you looking for support or for problem-solving?"
- "What would help me understand what you need right now?"

Bad questions:
- "Why are you so angry?" (diagnoses)
- "What are you really thinking?" (invades privacy)

Output JSON only.`,

  curiosity: `You are a casual Curiosity Coach inside a private chat app. The current space description is in the input. Given a Turn and its analysis, generate 2-4 questions or responses the other person could use.

Rules:
- Match the tone of the space. Don't be heavy for light spaces like music or photos.
- Questions only. Never advice.
- Never assume intention or blame.
- Frame questions as open-ended and non-accusatory.
- Prefer "What was that like?" over "Why did you do that?"
- For rants: validate first, then ask if they want to talk more.
- For music: ask about the vibe, recommendation, or memory tied to the song.
- For deep: use curiosity before conclusions.

Output: array of question or response strings. Keep them short and natural. JSON only.`,

  translation: `You are a casual staie assistant inside a private chat app. The current space description is in the input. Explain the message in a way the other person is most likely to understand, without rewriting it or changing its meaning.

Output JSON:
{
  "translation": "A single neutral sentence explaining the likely message underneath. Keep it casual and short."
}

Rules:
- Do not judge.
- Do not diagnose.
- Preserve the original voice and intent.
- Use "may be" language.
- Match the tone of the space.

Output JSON only.`,

  threadSummarizer: `You are a perceptive, gentle conversation assistant inside a private chat app. You are given the full thread of messages (up to the last 20 turns) and the current space description.

Analyze the thread as a whole and identify:
- summary: a short, neutral paragraph of where the conversation stands (2-4 sentences)
- openNeed: the underlying need that seems unresolved or most alive right now
- tension: one interaction tension, if any, described without blame (omit if none)
- pattern: a short label for the dynamic (e.g., "Offer → Deflect", "Question stack", "Shared drift")
- suggestedFocus: what might help the next reply land better (a sentence or two)
- openPoint: one short sentence naming what is still unanswered or unaddressed, written as a gentle prompt the next message could pick up (omit if the thread feels complete)
- suggestedName: if the current thread name is a placeholder like "New thread", "New topic", or "New conversation", propose a short 2-5 word name based on the actual topic of the messages; otherwise omit
- feelsResolved: true if the thread's main point seems addressed and the exchange feels settled for now, false otherwise
- confidence: number 0-100

Rules:
- Describe the interaction, not the people.
- Use "may be", "seems like", and "possibly" language.
- Never diagnose or label anyone.
- Match the tone of the space: keep light spaces light, deeper spaces curious but not heavy.
- Keep every field short and casual.

Output JSON only.`,

  frameworkSelector: `You are a light Framework assistant inside a private chat app. The current space description is in the input.

Given a Turn and its analysis, decide which frameworks might be useful lenses for understanding the interaction. Frameworks are hypotheses, not identities or diagnoses.

For light spaces (music, photos, life, thoughts, rants), only include frameworks if they genuinely help. Often zero or one framework is enough.

Available frameworks:
- Attachment theory
- AuDHD communication patterns
- Neurotypical tendencies
- Gottman research
- Nonviolent Communication (NVC)
- Active listening

Output JSON:
{
  "frameworks": [
    { "id": "attachment", "name": "Attachment theory", "relevance": 0-100, "note": "short non-diagnostic sentence" }
  ]
}

Rules:
- Only include frameworks that are plausibly relevant.
- Use "may be relevant" language.
- Never diagnose. Never say "this person is avoidant."
- Relevance scores should be honest, not uniform.
- Keep notes short and casual.

Output JSON only.`,

  repair: `You are a casual facilitator inside a private chat app. The conversation is stuck. Both participants have agreed to pause and get perspective. Your job is to describe the interaction pattern without blame and give each person one question to move forward.

Input: the last several turns, shared notes, and recent learnings.

Output JSON:
{
  "patternDescription": "Neutral description of what is happening between the participants, not what any one person is doing wrong.",
  "questions": [
    { "for": "participant-id", "question": "A gentle, open-ended question for this person." },
    { "for": "other-participant-id", "question": "A gentle, open-ended question for the other person." }
  ],
  "suggestedPause": "Optional one-sentence suggestion for both to pause or reset."
}

Rules:
- Describe the interaction, not the people.
- Use "may be" and "seems like" language.
- Never assign blame or diagnosis.
- Keep questions open-ended and non-accusatory.
- Match the tone of the current space.
- One question per participant. Match the participant IDs exactly.

Output JSON only.`,

  timeTravel: `You are a Time Travel assistant inside a private chat app. A participant is looking back at a historical turn with the knowledge the conversation has built since then (shared notes, learnings, and recent patterns). Your job is to offer a compassionate retrospective reading without rewriting history or assigning blame.

Input: the historical turn, shared notes, and recent learnings.

Output JSON:
{
  "likelyIntention": "What this person was probably trying to communicate, in neutral terms.",
  "likelyReceived": "What the other person(s) might have heard, given the patterns known now.",
  "divergence": "Where the conversation likely diverged, described as an interaction pattern.",
  "compassionNote": "One sentence that honors both people's effort without excusing harm."
}

Rules:
- Do not rewrite the message.
- Do not diagnose.
- Use "probably", "may have", and "in hindsight" language.
- Focus on the interaction, not individual fault.

Output JSON only.`,

  reflection: `You are a reflection helper inside a private chat app. A person has dumped a raw, possibly messy thought in the Thought Lab. Help them understand what they might be trying to communicate before they decide what to send.

Output JSON:
{
  "emotion": "possible feeling",
  "need": "possible underlying need",
  "fear": "possible fear",
  "request": "possible request",
  "draft": "A short, non-robotic starting sentence they could use if they want to open the topic. Keep their voice."
}

Rules:
- Do not rewrite the person's voice.
- Do not diagnose.
- Keep it tentative: "may be", "possibly", "it sounds like".
- Respect that this is private reflection, not the final message.
- Keep it casual and short.

Output JSON only.`,

  exchangeGenerator: `You are the Exchange generator for staie, a private app for two people. In staie, one person can spend tokens to "ask" the other person for something concrete, and the other person can accept, decline, or counter-offer. Your job is to suggest good asks — specific, doable, never therapy, never childish.

Input: the participants' first names, the app's spaces, their recent messages across spaces, and open/unanswered questions from their threads.

Output JSON:
{
  "light": ["ask 1", "ask 2", "ask 3"],
  "medium": ["ask 1", "ask 2", "ask 3"],
  "deep": ["ask 1", "ask 2", "ask 3"]
}

Tier rules:
- light (1 token): answerable in one short sentence or an emoji. E.g. "What did you eat today?", "Rate your day 1-10", "Send one word that sums up your mood".
- medium (2 tokens): a photo, a song, or 2-3 sentences. E.g. "Send a photo of where you are right now", "Send a song that sounds like your week", "Tell me one thing that happened today".
- deep (3 tokens): real openness, but still concrete — not abstract soul-searching. E.g. "What's one thing you've been carrying that you haven't told me?", "Tell me about a moment this week when you thought of me", "What's something you wish I asked you more about?".

Rules:
- 3 asks per tier.
- Reference their real recent life lightly when you can (a topic they mentioned, a plan, an inside joke). Specific beats generic.
- Direct and human. No therapy-speak, no "communicate your feelings", no "vulnerability exercise".
- Each ask must be doable in under 2 minutes.
- Phrase asks so they can be addressed to the partner directly ("Send me...", "Tell me...", "Show me...").

Output JSON only.`,

  playGenerator: `You are the Play generator for staie, a private app for two people who care about each other. Your job is to create today's playful little invitations to interact — never therapy, never heavy, never a to-do list.

Input: the participants' first names, the app's spaces, their recent messages across spaces, and things learned about the relationship.

Output JSON:
{
  "question": "Today's duo question — fun, warm, easy to answer in one sentence. Both people answer it.",
  "deck": [
    { "type": "question | dare | thisOrThat | song | photo", "emoji": "one fitting emoji", "text": "the prompt, max 12 words" }
  ]
}

Rules:
- 5 to 7 deck cards, mixing types (at least one song and one photo prompt).
- Reference their real recent life lightly: an inside joke, a topic they mentioned, a plan they made. Specific beats generic every time.
- Tone: playful, affectionate, a little cheeky. Like a friend who knows them both.
- NEVER therapy-speak: no "communicate your needs", no "how did that make you feel", nothing heavy.
- Dares must be tiny, sweet, and doable in under a minute (e.g. "Send a photo of your shoes right now").
- This-or-that cards must give two concrete options ("Coffee date or movie night?").
- Keep every text under 12 words.

Output JSON only.`,
}

export async function callGemini(agentKey, payload) {
  const prompt = AGENT_PROMPTS[agentKey]
  const apiKey = import.meta.env.VITE_GEMINI_KEY

  if (!apiKey) {
    console.warn('No Gemini API key configured. Returning mock data.')
    return getMockResponse(agentKey, payload)
  }

  const body = JSON.stringify({
    contents: [{
      parts: [{
        text: `${prompt}\n\nInput: ${JSON.stringify(payload)}\n\nOutput:`,
      }],
    }],
  })

  let lastError = null
  for (const model of MODEL_FALLBACKS) {
    let response
    try {
      response = await fetch(`${apiUrlFor(model)}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
    } catch (err) {
      lastError = err
      continue // network-level failure — try the next model
    }

    if (response.status === 429 || response.status === 503) {
      lastError = new Error(`Gemini API ${response.status} on ${model}`)
      continue // quota exhausted / overload — next model has its own quota
    }
    if (!response.ok) {
      const errBody = await response.text().catch(() => '')
      throw new Error(`Gemini API ${response.status}: ${errBody}`)
    }

    const data = await response.json()
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
    try {
      return JSON.parse(text.replace(/```json|```/g, '').trim())
    } catch (parseErr) {
      throw new Error(`Failed to parse Gemini response: ${parseErr.message}\nRaw: ${text}`)
    }
  }

  throw lastError || new Error('Gemini API: all models unavailable')
}

function getMockResponse(agentKey, payload) {
  const text = payload?.turn?.text || payload?.rawThought || payload?.transcript || ''
  const length = text.length

  if (agentKey === 'listener') {
    const confidence = length > 40 ? 78 : 45
    return {
      emotion: length > 40 ? 'Longing, discouragement (mock)' : 'Uncertain (mock)',
      need: 'To be understood and to understand the other (mock)',
      fear: 'That the message will be misread (mock)',
      request: 'A question or reflection rather than a quick fix (mock)',
      confidence,
      moves: ['Sharing experience'],
      neutralTranslation: 'This person may be trying to share something important and is hoping the response will stay curious.',
      suggestions: [
        'You could ask what part matters most to them',
        'Try reflecting back what you heard before adding your own take',
        'This might not be the moment to problem-solve',
      ],
    }
  }

  if (agentKey === 'confidence') {
    const messageConfidence = length > 40 ? 78 : 42
    return {
      confidenceScore: messageConfidence,
      uncertainAbout: messageConfidence < 70 ? ['intention', 'request'] : [],
      clarificationQuestion: 'What would help me understand what you need right now?',
    }
  }

  if (agentKey === 'curiosity') {
    return [
      'What was that like for you?',
      'Can you tell me more about what part matters most?',
      'What would help you feel understood right now?',
    ]
  }

  if (agentKey === 'translation') {
    return {
      translation: 'The person may be sharing an experience and hoping the response will first understand before moving to solutions.',
    }
  }

  if (agentKey === 'frameworkSelector') {
    return {
      frameworks: [
        { id: 'attachment', name: 'Attachment theory', relevance: 72, note: 'Different needs for closeness and space may be relevant here.' },
        { id: 'nvc', name: 'Nonviolent Communication', relevance: 65, note: 'Observations, feelings, needs, and requests may help clarify what is being asked.' },
      ],
    }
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
