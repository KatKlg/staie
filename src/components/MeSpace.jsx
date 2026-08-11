import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

export default function MeSpace() {
  const {
    participants,
    currentUserId,
    setCurrentUserId,
    addParticipant,
    removeParticipant,
    setSpace,
  } = useBridgeStore()
  const [newName, setNewName] = useState('')
  const currentUser = participants.find((p) => p.id === currentUserId) || participants[0]
  const partners = participants.filter((p) => p.id !== currentUser?.id)

  const handleAdd = () => {
    const name = newName.trim()
    if (!name) return
    addParticipant(name)
    setNewName('')
  }

  return (
    <div className="h-full overflow-y-auto app-scrollbar px-4 sm:px-6 py-6 pb-6">
      <div className="max-w-3xl mx-auto">
        <button
          onClick={() => setSpace('home')}
          className="mb-6 inline-flex items-center gap-1 text-[13px] app-text-secondary hover:app-text-primary transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
          Back to Bridge
        </button>

        <div className="rounded-3xl app-gradient-radial app-surface-glass border app-border p-6 sm:p-8 app-shadow text-center mb-8">
          <div className="w-24 h-24 rounded-full app-surface-secondary border app-border flex items-center justify-center text-4xl font-semibold app-text-primary mx-auto app-shadow">
            {currentUser?.initial}
          </div>
          <h1 className="text-xl font-semibold app-text-primary mt-4">{currentUser?.name}</h1>
          <p className="text-[13px] app-text-secondary mt-1">This is how you appear in conversations.</p>
        </div>

        <section className="mb-8">
          <h2 className="text-[15px] font-semibold app-text-primary mb-3">People in this relationship</h2>
          <div className="flex flex-col gap-3">
            {participants.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border p-4 app-shadow ${currentUserId === p.id ? 'app-surface-secondary border-[var(--accent)]' : 'app-surface app-border'}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full app-surface-secondary border app-border flex items-center justify-center text-lg font-semibold app-text-primary">
                    {p.initial}
                  </div>
                  <div>
                    <div className="text-[15px] font-semibold app-text-primary">{p.name}</div>
                    <div className="text-[12px] app-text-secondary">{p.id === currentUserId ? 'Writing as you' : 'Partner'}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {currentUserId !== p.id && (
                    <button
                      onClick={() => setCurrentUserId(p.id)}
                      className="px-3 py-1.5 rounded-full text-[12px] font-medium app-surface-secondary app-text-primary border app-border hover:app-accent-bg hover:text-white transition-colors"
                    >
                      Be {p.name}
                    </button>
                  )}
                  {participants.length > 2 && (
                    <button
                      onClick={() => removeParticipant(p.id)}
                      className="p-2 rounded-full app-text-secondary hover:text-rose-600 transition-colors"
                      title="Remove"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd() }}
              placeholder="Add a partner..."
              className="flex-1 min-h-[44px] px-4 py-2 rounded-full border app-border bg-transparent app-text-primary text-[14px] outline-none focus:border-[var(--accent)]"
            />
            <button
              onClick={handleAdd}
              disabled={!newName.trim()}
              className="px-4 py-2 rounded-full app-accent-bg text-white text-[14px] font-medium disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </section>

        <section className="rounded-2xl app-surface border app-border p-4 app-shadow">
          <h2 className="text-[15px] font-semibold app-text-primary mb-2">Demo mode note</h2>
          <p className="text-[13px] app-text-secondary leading-relaxed">
            Participants are local for now. In the final version, real Firebase Authentication users will replace this list.
          </p>
        </section>
      </div>
    </div>
  )
}
