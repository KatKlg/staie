const week = 7 * 86400000

export function playEvents(play = {}, participants = [], now = Date.now()) {
  play ||= {}
  const events = []
  const nameOf = (uid) => participants.find((person) => person.id === uid)?.name || 'Your person'
  const otherThan = (uid) => participants.find((person) => person.id !== uid)?.id
  const memberIds = new Set(participants.map((person) => person.id))
  const add = (event) => {
    if (event.from !== event.to && memberIds.has(event.from) && memberIds.has(event.to)
      && Date.parse(event.at) >= now - week) events.push(event)
  }

  const questions = [play.question, ...(play.archive || []).filter((entry) => !entry.kind
    && Object.keys(entry.answers || {}).length > 1)]
  for (const question of questions) {
    const targetId = question?.id || question?.date || question?.text
    for (const [from, answer] of Object.entries(question?.answers || {})) {
      const to = otherThan(from)
      const bothAnswered = Boolean(question.answers[to])
      add({
        id: `daily-${targetId}-${from}`,
        from, to, at: answer.createdAt, section: 'question', targetId,
        title: `${nameOf(from)} answered the question for both`,
        body: bothAnswered ? 'Read both answers' : 'Answer to reveal',
      })
    }
  }

  const pass = play.passBall
  if (pass) {
    add({
      id: `pass-question-${pass.id}`, from: pass.fromUid, to: pass.toUid,
      at: pass.createdAt, section: 'passball', targetId: pass.id,
      title: `${nameOf(pass.fromUid)} passed you the ball`, body: pass.question,
    })
    add({
      id: `pass-answer-${pass.id}`, from: pass.toUid, to: pass.fromUid,
      at: pass.answeredAt, section: 'passball', targetId: pass.id,
      title: `${nameOf(pass.toUid)} answered your question`, body: 'Read their answer',
    })
  }
  for (const round of play.archive || []) {
    if (round.kind !== 'passBall' || !round.fromUid || !round.toUid) continue
    add({
      id: `pass-answer-${round.id}`, from: round.toUid, to: round.fromUid,
      at: round.answers?.[round.toUid]?.createdAt, section: 'passball', targetId: round.id,
      title: `${nameOf(round.toUid)} answered your question`, body: 'Read their answer',
    })
    add({
      id: `pass-follow-up-${round.id}`, from: round.fromUid, to: round.toUid,
      at: round.closedAt, section: 'passball', targetId: round.id,
      title: `${nameOf(round.fromUid)} replied to your answer`, body: 'Read their follow-up',
    })
  }

  const truthRounds = [play.twoTruths, ...(play.archive || [])
    .filter((entry) => entry.kind === 'twoTruths' && entry.id !== play.twoTruths?.id)
    .map((entry) => entry.round)].filter(Boolean)
  for (const truths of truthRounds) {
    if (truths.state === 'guessing') add({
      id: `truths-question-${truths.id}`, from: truths.fromUid, to: truths.toUid,
      at: truths.createdAt, section: 'twoTruths', targetId: truths.id,
      title: `${nameOf(truths.fromUid)} sent two truths and a lie`, body: 'Make your guess',
    })
    if (truths.state === 'revealed') add({
      id: `truths-reveal-${truths.id}`, from: truths.toUid, to: truths.fromUid,
      at: truths.guessedAt || play.archive?.find((round) => round.id === truths.id)?.closedAt,
      section: 'twoTruths', targetId: truths.id,
      title: `${nameOf(truths.toUid)} made a guess`, body: 'See what they picked',
    })
  }

  const topic = play.teachMe
  if (topic) add({
    id: `teach-topic-${topic.id}`, from: topic.expertUid, to: otherThan(topic.expertUid),
    at: topic.createdAt, section: 'teachMe', targetId: topic.id,
    title: `${nameOf(topic.expertUid)} wants to show you their world`, body: topic.topic,
  })
  return events
}

export function exchangeEvent(exchange, participants, now = Date.now()) {
  const { id, status, fromId, toId, createdAt, updatedAt } = exchange
  const received = status === 'pending' || status === 'cancelled'
    || (status === 'accepted' && exchange.acceptedBy === fromId)
  const from = exchange.lastActor || (received ? fromId : toId)
  const to = from===fromId ? toId : fromId
  const sender = participants.find((person) => person.id === from)
  if (!sender || from === to || !participants.some((person) => person.id === to)) return null
  const at = status === 'pending' ? createdAt : updatedAt
  if (!(Date.parse(at) > 0) || (status !== 'pending' && Date.parse(at) < now - week)) return null
  const titles = {
    pending: 'sent you an invitation',
    negotiating: 'responded to your invitation',
    withdrawn: 'left the exchange',
    paused: 'paused the exchange',
    accepted: exchange.revision ? 'updated your shared activity' : received ? 'accepted your counter-offer' : 'accepted your ask',
    countered: 'made a counter-offer',
    declined: 'passed on your ask',
    cancelled: 'closed the exchange',
    completed: 'completed the exchange',
  }
  if (!titles[status]) return null
  const prefix = status === 'pending' ? 'ask' : status === 'completed' ? 'done' : status
  return {
    id: `${prefix}-${id}${exchange.revision && ['negotiating','paused','accepted'].includes(status)?'-'+exchange.revision:''}`, from, to, at, section: 'exchange', targetId: id,
    title: `${sender.name || 'Your person'} ${titles[status]}`,
    body: status === 'completed' && exchange.reply ? 'Read their reply' : 'Open the Exchange',
  }
}
