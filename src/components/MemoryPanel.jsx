import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

export default function MemoryPanel() {
  const { sharedNotes, learnings, memoryFacts, addSharedNote, addLearning } = useBridgeStore()
  const [newNote, setNewNote] = useState('')
  const [newLearning, setNewLearning] = useState('')
  const [showAddNote, setShowAddNote] = useState(false)
  const [showAddLearning, setShowAddLearning] = useState(false)

  const addNote = () => {
    const text = newNote.trim()
    if (!text) return
    addSharedNote(text)
    setNewNote('')
    setShowAddNote(false)
  }

  const addNewLearning = () => {
    const text = newLearning.trim()
    if (!text) return
    addLearning(text)
    setNewLearning('')
    setShowAddLearning(false)
  }

  return (
    <div className="space-y-4">
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-[11px] app-text-meta uppercase tracking-wide">Shared notes</div>
          <button
            onClick={() => setShowAddNote(!showAddNote)}
            className="text-[12px] font-medium app-text-ai hover:opacity-80 transition-opacity"
          >
            {showAddNote ? 'Cancel' : '+ Add'}
          </button>
        </div>

        {sharedNotes.length === 0 ? (
          <div className="text-[12px] app-text-secondary italic">No shared notes yet.</div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {sharedNotes.map((c, i) => (
              <div key={i} className="flex items-start gap-2 rounded-lg border border-[var(--border)] app-surface-secondary p-2.5">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-green-600 flex-shrink-0 mt-0.5">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
                <MemoryEntry record={c} field="sharedNotes" />
              </div>
            ))}
          </div>
        )}

        {showAddNote && (
          <div className="flex gap-2 float-up">
            <input
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addNote() }}
              placeholder="Something you've agreed on..."
              className="flex-1 min-h-[38px] px-3 py-2 rounded-xl border border-[var(--border)] bg-transparent focus:border-[var(--accent)] outline-none text-[13px] app-text-primary placeholder:app-text-secondary"
            />
            <button
              onClick={addNote}
              disabled={!newNote.trim()}
              className="px-4 py-2 rounded-xl app-accent-bg text-[13px] font-medium disabled:opacity-50 hover:app-accent-hover-bg transition-all app-shadow-sm press-scale"
            >
              Add
            </button>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-[11px] app-text-meta uppercase tracking-wide">What we've learned</div>
          <button
            onClick={() => setShowAddLearning(!showAddLearning)}
            className="text-[12px] font-medium app-text-ai hover:opacity-80 transition-opacity"
          >
            {showAddLearning ? 'Cancel' : '+ Add'}
          </button>
        </div>

        {learnings.length === 0 ? (
          <div className="text-[12px] app-text-secondary italic">No learnings logged yet.</div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {learnings.map((d, i) => (
              <div key={i} className="rounded-lg border border-[var(--border)] app-surface-secondary p-2.5 flex flex-col gap-0.5">
                <MemoryEntry record={d} field="learnings" />
                <span className="text-[10px] app-text-meta">{d.date}</span>
              </div>
            ))}
          </div>
        )}

        {showAddLearning && (
          <div className="flex gap-2 float-up">
            <input
              value={newLearning}
              onChange={(e) => setNewLearning(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addNewLearning() }}
              placeholder="Something you noticed together..."
              className="flex-1 min-h-[38px] px-3 py-2 rounded-xl border border-[var(--border)] bg-transparent focus:border-[var(--accent)] outline-none text-[13px] app-text-primary placeholder:app-text-secondary"
            />
            <button
              onClick={addNewLearning}
              disabled={!newLearning.trim()}
              className="px-4 py-2 rounded-xl app-accent-bg text-[13px] font-medium disabled:opacity-50 hover:app-accent-hover-bg transition-all app-shadow-sm press-scale"
            >
              Add
            </button>
          </div>
        )}
      </section>
      {memoryFacts.length > 0 && (
        <details>
          <summary>Earlier AI summaries</summary>
          <div className="assist-stack">
            {memoryFacts.map((fact, i) => <MemoryEntry key={fact.id || i} record={fact} field="memoryFacts" />)}
          </div>
        </details>
      )}
    </div>
  )
}

function MemoryEntry({ record, field }) {
  const update = useBridgeStore(s => s.editSharedMemory)
  const [text, setText] = useState(null)
  return text === null ? (
    <button className="text-left text-[13px] app-text-primary leading-snug" onClick={() => setText(record.text)}>
      {record.text} <span className="app-text-secondary"> · Edit</span>
    </button>
  ) : (
    <div className="assist-form assist-stack">
      <textarea aria-label="Shared memory" value={text} onChange={event => setText(event.target.value)} />
      <div className="assist-row">
        <button className="assist-chip" disabled={!text.trim()} onClick={() => { update(field, record, text.trim()); setText(null) }}>Save</button>
        <button className="assist-chip" onClick={() => { update(field, record, null); setText(null) }}>Remove for both</button>
        <button className="assist-link" onClick={() => setText(null)}>Cancel</button>
      </div>
    </div>
  )
}
