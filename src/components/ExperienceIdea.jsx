import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'
import { callActivity } from '../lib/gemini'
import { discoveryScope } from '../lib/discovery'
import { acknowledge, useExperience } from '../hooks/useExperience'

export default function ExperienceIdea({questId}) {
  const [idea,setIdea] = useState()
  const [busy,setBusy] = useState(false)
  const ref = useExperience(idea?.ticket)
  async function explore() {
    const s = useBridgeStore.getState()
    setBusy(true)
    try {
      const result = await callActivity(questId?'questIdea':'truthsTheme',s,questId?{questId}:{})
      if (discoveryScope(s) === discoveryScope(useBridgeStore.getState())) setIdea(result.offers[0] || null)
    } catch { setIdea(null) }
    finally { setBusy(false) }
  }
  return <div className="my-2 space-y-1 text-[12px] app-text-secondary">
    {idea && <div ref={ref} className="space-y-1">
      <p className="app-text-primary">{idea.steps}</p>
      {idea.stretch && <p>{idea.stretch.aim} · {idea.stretch.alternative}</p>}
      <button className="app-text-meta" onClick={()=>{acknowledge(idea.ticket,'declined'); setIdea(undefined)}}>Not for me</button>
    </div>}
    {idea===null && <p role="status">No idea available right now.</p>}
    <button className="app-accent press-scale" disabled={busy} onClick={explore}>
      ✧ {busy?'Exploring…':idea?'Another idea':questId?'Explore a way to try this':'Suggest a theme'}
    </button>
  </div>
}
