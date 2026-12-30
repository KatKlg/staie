// MARK: - Short user-initiated procedural textures, with finite node lifetimes.
export function listen(name) {
  const Audio=window.AudioContext||window.webkitAudioContext
  if (!Audio || name==='silent') return ()=>{}
  const ctx=new Audio()
  const envelope=ctx.createGain(),now=ctx.currentTime
  envelope.connect(ctx.destination)
  envelope.gain.setValueAtTime(.0001,now)
  envelope.gain.linearRampToValueAtTime(.11,now+.06)
  envelope.gain.exponentialRampToValueAtTime(.0001,now+3.4)
  if (['rain','water','wind'].includes(name)) {
    const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
    const channel=noise.getChannelData(0)
    for (let i=0;i<channel.length;i++) channel[i]=2*Math.random()-1
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    source.buffer=noise
    filter.type='lowpass'
    filter.frequency.value=name==='rain'?4900:name==='wind'?510:1100
    filter.frequency.linearRampToValueAtTime(name==='wind'?1150:740,now+3)
    source.connect(filter).connect(envelope)
    source.start()
  } else {
    const osc=ctx.createOscillator()
    osc.frequency.value=name==='click'?980:name==='hum'?110:660
    osc.connect(envelope)
    osc.start()
    osc.stop(now+(name==='click'?.098:3.4))
  }
  const end=()=>{ if (ctx.state!=='closed') void ctx.close() }
  const timer=setTimeout(end,4050)
  return ()=>{clearTimeout(timer); end()}
}
