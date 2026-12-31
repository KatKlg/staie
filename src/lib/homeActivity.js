import { exchangeEvent, playEvents } from '../../functions/activityEvents.mjs'
import { capsuleUnlocked } from './capsules'
import { isActivityUnread } from './notifFeed'

const recentWindow = 7 * 86400000
const promptSections = { deck: 'prompt', playful: 'silly', teachMe: 'teachMe' }
const sentPlayTitles = {
  'daily-': 'You answered the question for both',
  'pass-question-': 'You passed the ball',
  'pass-answer-': 'You answered a question',
  'pass-follow-up-': 'You followed up on an answer',
  'truths-question-': 'You sent two truths and a lie',
  'truths-reveal-': 'You made a guess',
  'teach-topic-': 'You shared a topic',
}
const sentAskTitles = {
  pending: 'You sent an invitation', completed: 'You completed an exchange',
  negotiating: 'You sent a response', paused: 'You paused the exchange', withdrawn: 'You left the exchange', countered: 'You sent a counter-offer',
  accepted: 'You updated your shared activity', declined: 'You passed on an ask', cancelled: 'You closed the exchange',
}

function needsPlayResponse(event, play) {
  switch (event.section) {
    case 'question': {
      const question = play.question
      return Boolean(question && (question.id || question.date || question.text) === event.targetId && !question.answers?.[event.to])
    }
    case 'passball': return play.passBall?.id === event.targetId
      && play.passBall.state === (event.id.startsWith('pass-question-') ? 'asked' : 'answered')
    case 'twoTruths': return play.twoTruths?.id === event.targetId && play.twoTruths.state === 'guessing'
    default: return false
  }
}

// Project the current workspace's saved activity into the Home scene. The
// existing event IDs and destinations keep taps and read state in sync.
export function homeMoments({ play, participants, currentUserId, partnerId, exchanges, capsules, turns, notifState, now }) {
  if (!partnerId) return { timeline: [], badges: [] }
  const nameOf = (uid) => uid === currentUserId ? 'You' : participants.find((person) => person.id === uid)?.name || 'Your person'
  const timeline = new Map()
  const add = ({ section, targetId, pending = false, ...event }, target) => {
    if (!((event.from === currentUserId && event.to === partnerId) || (event.to === currentUserId && event.from === partnerId))) return
    if (!pending && Date.parse(event.at) < now - recentWindow) return
    if (!Number.isFinite(Date.parse(event.at))) return
    const link = target || { type: 'home', section, id: targetId }
    timeline.set(event.id, { ...event, section, pending, link })
  }

  // Keep old actionable rounds on Home, even after they age out of the bell.
  for (const event of playEvents(play, participants, 0)) {
    const sentTitle = Object.entries(sentPlayTitles).find(([prefix]) => event.id.startsWith(prefix))?.[1]
    const title = event.from === currentUserId ? sentTitle || event.title : event.title
    add({ ...event, title, pending: needsPlayResponse(event, play) })
  }

  for (const exchange of exchanges) {
    const event = exchangeEvent(exchange, participants, 0)
    if (event) {
      const title = event.from === currentUserId ? sentAskTitles[exchange.status] : event.title
      add({ ...event, title, pending: ['pending','countered','negotiating'].includes(exchange.status),
        keepPanelOpen: ['accepted','negotiating','paused'].includes(exchange.status),
        logTitle: event.to === currentUserId && exchange.status === 'pending' ? 'You have a new ask' : undefined })
    }
    // An accepted ask still waits for the recipient to write their answer.
    if (exchange.status === 'accepted') {
      add({ id: `ask-${exchange.id}`, from: exchange.fromId, to: exchange.toId, at: exchange.createdAt,
        title: exchange.toId === currentUserId ? 'You have an active exchange' : `Active exchange with ${nameOf(exchange.toId)}`,
        section: 'exchange', targetId: exchange.id, pending: true, activityOnly: true })
    }
  }

  for (const capsule of capsules) {
    if (capsule.openedAt) {
      add({ id: `cap-opened-${capsule.id}`, from: capsule.toId, to: capsule.fromId, at: capsule.openedAt,
        title: capsule.toId === currentUserId ? 'You opened a capsule' : `${nameOf(capsule.toId)} opened your capsule`,
        section: 'capsule', targetId: capsule.id, keepPanelOpen: true })
    } else {
      const unlocked = capsuleUnlocked(capsule, exchanges, now)
      const title = capsule.fromId === currentUserId ? 'You sealed a capsule'
        : unlocked ? `${nameOf(capsule.fromId)}’s capsule is ready to open` : `${nameOf(capsule.fromId)} sealed a capsule for you`
      add({ id: `cap-${capsule.id}`, from: capsule.fromId, to: capsule.toId, at: capsule.createdAt,
        title, section: 'capsule', targetId: capsule.id, pending: true })
    }
  }

  const prompts = new Map(turns.filter((turn) => promptSections[turn.promptSource]).map((turn) => [String(turn.id), turn]))
  for (const turn of turns) {
    const prompt = prompts.get(String(turn.id))
    const reply = prompts.get(String(turn.replyToId))
    if (!prompt && (!reply || reply.user === turn.user)) continue
    const section = promptSections[(prompt || reply).promptSource]
    const action = section === 'teachMe' && prompt ? 'asked about your topic' : prompt ? 'shared a prompt' : 'replied to a prompt'
    const title = `${nameOf(turn.user)} ${action}`
    add({ id: `msg-${turn.id}`, from: turn.user, to: turn.user === currentUserId ? partnerId : currentUserId,
      at: turn.createdAt, title, section }, { type: 'space', spaceId: turn.spaceId, threadId: turn.threadId, turnId: turn.id })
  }

  const sorted = Array.from(timeline.values()).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return {
    timeline: sorted.filter((event) => !event.activityOnly && Date.parse(event.at) >= now - recentWindow),
    badges: sorted.filter((event) => event.pending || (event.to === currentUserId && isActivityUnread(event, notifState))),
  }
}
