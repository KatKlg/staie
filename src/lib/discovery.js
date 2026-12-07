import { contextDuoAnswers, contextFacts, contextTurn } from './aiContext'
import { sortByCreatedAt } from './sortByCreatedAt'
import { filterSharedJokes, filterSuggestions, isSharedJoke, settledFactTexts } from './suggestionFilter'

export function discoveryScope(state) {
  return JSON.stringify([state.currentUserId, state.participants.map((person) => person.id).sort()])
}

export function discoveryContext(state, recipientUid) {
  const { participants, turns, memoryFacts, play, promptInterests } = state
  const ordered = sortByCreatedAt(turns, 'desc')
  const jokes = (memoryFacts || []).filter((fact) => isSharedJoke(fact) && typeof fact.text === 'string').map((fact) => fact.text)
  const interests = participants.map(({ id, name }) => ({
    name, wantsToTalkAbout: promptInterests?.[id] || null,
    recentShares: ordered.filter((turn) => turn.user === id && !turn.promptSource)
      .map((turn) => contextTurn(turn, participants))
      .filter((turn) => !turn.contentUnavailable && filterSharedJokes([turn.text], jokes).length > 0).slice(0, 5)
      .map(({ text, age }) => ({ text, age })),
  }))
  const previousPrompts = [
    play?.question?.text, play?.passBall?.question, ...(play?.teachMe?.prompts || []),
    ...(play?.archive || []).slice(-20).map((round) => round.text),
    ...(play?.deck || []).map((card) => card.text),
    ...ordered.filter((turn) => turn.promptSource).slice(0, 16).map((turn) => turn.text),
  ].filter(Boolean)
  const memory = (memoryFacts || []).filter((fact) => !isSharedJoke(fact) && fact.status !== 'done' && fact.status !== 'past')
  return {
    participants: participants.map((person) => person.name),
    askingAs: participants.find(({ id }) => id === state.currentUserId)?.name,
    answeringAs: participants.find(({ id }) => id === recipientUid)?.name,
    people: interests,
    memoryFacts: contextFacts(memory, 18),
    duoAnswers: contextDuoAnswers(play, participants, 10),
    previousPrompts,
  }
}

export function freshDiscoveryText(value, state, used = []) {
  if (typeof value !== 'string' || !value.trim()) return null
  const text = value.trim().slice(0, 200)
  const normalized = (item) => item.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const key = normalized(text)
  if (!key || used.some((item) => normalized(item) === key)) return null
  const jokes = (state.memoryFacts || []).filter((fact) => isSharedJoke(fact) && typeof fact.text === 'string').map((fact) => fact.text)
  const fresh = filterSuggestions([text], [...settledFactTexts(state.memoryFacts), ...used])
  return filterSharedJokes(fresh, jokes)[0] || null
}
