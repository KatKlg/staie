export function offer(slot='duo',topic='echo',steps='What sound would you collect?') {
  return {slot,format:slot==='duo'?'question':'collage',steps,goal:'Discover different soundscapes',
    roles:['Pick a sound','Add another'],mode:'async',duration:'A minute each',materials:'Chat',
    choice:'Choose an imaginary sound if you prefer',completion:'Compare both soundscapes',
    discovery:{premise:'Invent a soundscape',why:'Contrast senses',evidenceKinds:['choice']},
    ...(slot==='practice' && {stretch:{aim:'Try a different perspective',alternative:'Compare imaginary examples',voluntary:true}}),
    voluntary:true,safe:true,audience:'general',requiresPurchase:false,prerequisites:[],sources:[],
    premise:{action:'compare',topic,concepts:[topic],source:'S05',benefit:'strong',fit:'direct',
      timing:'now',uncertainty:'low',useful:true,evidence:[]},
    ...(['card','play'].includes(slot) && {emoji:'✨'}),...(slot==='card' && {type:'dare'})}
}
export const pack=task=>({offers:({
  duo:['duo'],passTheBall:['serve'],playGenerator:['duo','card'],sillyPrompts:['play'],teachMe:['explore'],
  exchangeGenerator:['light','medium','deep'],questIdea:['practice'],truthsTheme:['theme'],
})[task].map((slot,i)=>offer(slot,slot+i,i?'Build a soundscape together.':undefined))})
