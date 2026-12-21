// Older analyses remain available as history, separate from confirmed preferences.
import { useBridgeStore } from '../../stores/useBridgeStore'
import MemoryPanel from '../MemoryPanel'
import PatternsPanel from '../PatternsPanel'
import FrameworksPanel from '../FrameworksPanel'

export default function ConversationMemory() {
  const thread = useBridgeStore(s => s.threads.find(item => item.id === s.selectedThreadId))
  return (
    <>
      <p className="assist-secondary">Both people can see and update these shared notes and memories.</p>
      <MemoryPanel />
      <details>
        <summary>Earlier patterns and lenses</summary>
        <div className="assist-stack">
          <p className="assist-secondary">These are past observations. They may no longer fit.</p>
          {thread?.analysis?.summary && <p>{thread.analysis.summary}</p>}
          {thread?.openQuestion && <p>{thread.openQuestion}</p>}
          <PatternsPanel />
          <FrameworksPanel />
        </div>
      </details>
    </>
  )
}
