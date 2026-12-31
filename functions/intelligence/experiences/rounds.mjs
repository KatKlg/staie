// Only the reveal transaction can copy a sealed answer to the shared round.
import { arrangeTruths } from './truths.mjs'
import { check, id, only, text, fingerprint } from '../contracts.mjs'

import { publishRound } from '../knowledge/ledger.mjs'

export function roundDigest(slot,steps,topic,card) {
  return fingerprint([slot,steps,topic||null,slot==='card'?[card.type,card.emoji]:null])
}

export async function authorizeRound(db,tx,s,input,now,policy) {
  const {action,payload:p}=input
  const task={draw:'duo',daily:'playGenerator',teach:'teachMe'}[action]
  if (!task || (action==='teach' && p.prompts?.length===0)) return
  check(policy.enabled && policy.experiences,'unavailable')
  const items=[]
  if (action==='teach') {
    check(Array.isArray(p.prompts) && p.prompts.length<=3)
    p.prompts.forEach((text,i)=>items.push({ticket:p.tickets?.[i],digest:roundDigest('explore',text,p.topic)}))
  } else {
    items.push({ticket:p.ticket,digest:roundDigest('duo',p.question)})
    if (action==='daily') {
      check(Array.isArray(p.deck) && p.deck.length<=7 && p.deck.every(card))
      for (const c of p.deck) items.push({ticket:c.ticket,digest:roundDigest('card',c.text,null,c)})
    }
  }
  await publishRound(db,tx,s,{task,generation:input.generation,learning:!!policy.knowledge},items,now)
}

const secret=(db,room,key)=>db.doc('experienceSecrets/'+fingerprint([room.path,key]))
const append=(play,entry)=>{ play.archive=[...(play.archive||[]),entry].slice(-90) }
const index=i=>Number.isInteger(i) && i>=0 && i<3
const key=q=>q?.id || q?.date || q?.text || null
const card=value=>only(value,['id','type','emoji','text','ticket']) && id(value.id) &&
  ['question','thisOrThat','song','photo','dare'].includes(value.type) && text(value.emoji,24) && text(value.text,280)
const ticket=value=>value && id(value.reservationId) && ['duo','teachMe','playGenerator'].includes(value.task)
  ? {ticket:{reservationId:value.reservationId,task:value.task}} : {}

export async function playAction(db,tx,room,play,actor,other,input,at,evidence,order) {
  const {action,payload:p,operationId}=input
  const q=play.question, ball=play.passBall, round=play.twoTruths
  const answers=q?.answers || {}
  if (action==='draw' || action==='daily') {
    check(key(q)===p.previous && text(p.date,16),'stale')
    if (action==='daily') {
      check(Array.isArray(p.deck) && p.deck.length && p.deck.length<=7 && p.deck.every(card))
      check(!(play.date===p.date && play.promptVersion===3 && q),'stale')
      play.deck=p.deck.map(({id,type,emoji,text,ticket:t})=>({id,type,emoji,text,...ticket(t)}))
      play.promptVersion=3
      if (play.date===p.date && Object.keys(answers).length) return
    }
    check(text(p.question,280))
    if (q && Object.keys(answers).length) append(play,{id:key(q),text:q.text,answers,closedAt:at})
    play.date=p.date
    play.question={id:operationId,text:p.question,answers:{},...ticket(p.ticket)}
  } else if (action==='answer') {
    check(q && key(q)===p.id && !answers[actor] && text(p.text,1600),'stale')
    const ref=secret(db,room,['duo',p.id])
    const answer={text:p.text,createdAt:at}
    if (!answers[other]) {
      tx.create(ref,{actor,answer,epoch:evidence.epoch})
      q.answers={[actor]:{createdAt:at,sealed:true}}
    } else {
      const sealed=answers[other].sealed && (await tx.get(ref)).data()
      check(!answers[other].sealed || sealed?.actor===other,'stale')
      q.answers={[other]:sealed?.answer || answers[other],[actor]:answer}
      if (sealed?.epoch && sealed.epoch===evidence.epoch)
        evidence.add('duo',p.id,other,sealed.answer,q.text)
      evidence.add('duo',p.id,actor,answer,q.text)
      if (sealed) tx.delete(ref)
    }
  } else if (action==='truths') {
    check(!round && Array.isArray(p.statements) && p.statements.length===3 &&
      p.statements.every(v=>text(v,800)) && index(p.lieIndex))
    const {statements,lieIndex}=arrangeTruths(p.statements,p.lieIndex,order)
    tx.create(secret(db,room,['truths',operationId]),{lieIndex,epoch:evidence.epoch})
    play.twoTruths={id:operationId,statements,fromUid:actor,toUid:other,
      state:'guessing',guess:null,createdAt:at}
  } else if (action==='guess') {
    check(round?.state==='guessing' && round.id===p.id && actor===round.toUid && index(p.index),'stale')
    const ref=secret(db,room,['truths',round.id])
    const sealed=(await tx.get(ref)).data()
    const lie=round.lieIndex ?? sealed?.lieIndex
    check(index(lie),'stale')
    if (sealed?.epoch && sealed.epoch===evidence.epoch && round.fromUid===other)
      round.statements.forEach((text,i)=>{
        if (i!==lie) evidence.add('twoTruths',round.id,other,{text,createdAt:round.createdAt},'',i)
      })
    tx.delete(ref)
    Object.assign(round,{state:'revealed',lieIndex:lie,guess:p.index,guessedAt:at})
    append(play,{id:round.id,kind:'twoTruths',round,closedAt:at,
      text:'Two truths & a lie: '+round.statements.map((s,i)=>(i+1+') '+s)).join('  '),
      answers:{[other]:{text:'The lie was #'+(lie+1),createdAt:round.createdAt},
        [actor]:{text:'Guessed #'+(p.index+1)+(p.index===lie?' ✓':' ✗'),createdAt:at}}})
  } else if (action==='clearTruths') {
    check(round?.id===p.id && (round.state==='revealed' || round.fromUid===actor),'stale')
    tx.delete(secret(db,room,['truths',round.id]))
    play.twoTruths=null
  } else if (action==='serve') {
    check(!ball && text(p.text,800))
    play.passBall={id:operationId,fromUid:actor,toUid:other,question:p.text,state:'asked',createdAt:at}
  } else if (action==='return') {
    check(ball?.state==='asked' && ball.id===p.id && actor===ball.toUid && text(p.text,1600),'stale')
    evidence.add('passBall',ball.id,actor,{text:p.text,createdAt:at},ball.question)
    Object.assign(ball,{answer:p.text,answeredAt:at,state:'answered'})
  } else if (action==='reflect') {
    check(ball?.state==='answered' && ball.id===p.id && actor===ball.fromUid && text(p.text,1600),'stale')
    evidence.add('reflection',ball.id,actor,{text:p.text,createdAt:at},ball.question)
    append(play,{id:ball.id,kind:'passBall',fromUid:actor,toUid:other,text:ball.question,closedAt:at,
      answers:{[actor]:{text:p.text,createdAt:at},[other]:{text:ball.answer,createdAt:ball.answeredAt}}})
    play.passBall=null
  } else if (action==='teach') {
    check(!play.teachMe && text(p.topic,280) && Array.isArray(p.prompts) &&
      p.prompts.length<=3 && p.prompts.every(t=>text(t,280)))
    evidence.add('teachMe',operationId,actor,{text:p.topic,createdAt:at})
    play.teachMe={id:operationId,expertUid:actor,topic:p.topic,prompts:p.prompts,createdAt:at,
      tickets:p.prompts.map((_,i)=>ticket(p.tickets?.[i]).ticket || null)}
    play.teachMeLog=[...(play.teachMeLog||[]),at].slice(-30)
  } else if (action==='clearTeach') {
    check(play.teachMe && play.teachMe.id===p.id,'stale')
    play.teachMe=null
  } else if (action==='useCard') {
    check(play.deck?.some(c=>c.id===p.id),'stale')
    play.deck=play.deck.filter(c=>c.id!==p.id)
  } else check(false)
}

// Upgrade an in-progress legacy game without discarding either person's work.
export function sealLegacy(db,tx,room,play) {
  const q=play.question, round=play.twoTruths
  const entries=Object.entries(q?.answers || {})
  if (entries.length===1 && entries[0][1].text) {
    const [actor,answer]=entries[0]
    tx.set(secret(db,room,['duo',key(q)]),{actor,answer})
    q.answers={[actor]:{createdAt:answer.createdAt||q.createdAt||null,sealed:true}}
  }
  if (round?.state==='guessing' && index(round.lieIndex)) {
    tx.set(secret(db,room,['truths',round.id]),{lieIndex:round.lieIndex})
    delete round.lieIndex
  }
}
