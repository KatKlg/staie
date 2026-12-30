// MARK: - Turn an explicitly selected prompt into a dedicated shared round.
import { check } from '../../contracts.mjs'
import { row, label } from './types.mjs'
import { start } from './play.mjs'
import { publish } from './store.mjs'

export async function playCard(tx,a,p,now) {
  const ref=a.s.room.collection('meta').doc('play')
  let title,prompt,control='text',mode='both'
  if (p.source==='playful') {
    // The human explicitly shares only the displayed prompt. No private ticket or history.
    row(p,'source text')
    title='Playful prompt'
    prompt=p.text
  } else {
    const play=(await tx.get(ref)).data()
    if (p.source==='teach') {
      row(p,'source id index')
      const lesson=play?.teachMe
      check(lesson && lesson.id===p.id && lesson.expertUid===a.s.members[1-a.player] &&
        Number.isSafeInteger(p.index) && p.index>=0 && p.index<lesson.prompts.length,'stale')
      title='Teach me your world'
      prompt=lesson.prompts[p.index]
      mode=a.player===0?'second':'first'
    } else {
      row(p,'source id')
      const card=play?.deck?.find(c=>c.id===p.id)
      check(p.source==='deck' && card,'stale')
      prompt=card.text
      control=['photo','song'].includes(card.type)?card.type:'text'
      title=control==='photo'?'Photo prompt':control==='song'?'Song prompt':'Prompt'
      tx.update(ref,{deck:play.deck.filter(c=>c.id!==p.id)})
    }
  }
  check(label(prompt,700))
  const bundle={v:1,definition:{v:1,title,premise:prompt.slice(0,500),
    objective:mode==='both'?'Share your answers together.':'Share what you know.',
    roles:['Player one','Player two'],minutes:5,effort:'light',mode:'async',
    needs:control==='photo'?['camera']:[],resultLabel:title},
    mechanic:{v:1,variables:[],result:'share',stages:[{control,mode,count:1,rounds:1,
      reveal:mode==='both'?'together':'live',effects:[]}]},
    content:{v:1,theme:title,steps:[{cards:[{prompt}]}]}}
  return publish(tx,a,bundle,start(bundle,a.key,now),now,{origin:p.source,epoch:null})
}
