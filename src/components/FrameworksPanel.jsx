import { useBridgeStore } from '../stores/useBridgeStore'

export default function FrameworksPanel() {
  const { frameworks, profiles, participants, removeProfileObservation } = useBridgeStore()

  const people = participants.map((p) => ({
    ...p,
    lenses: Object.entries(profiles[p.id] || {})
      .map(([fwId, d]) => ({
        framework: frameworks.find((f) => f.id === fwId),
        ...d,
      }))
      .filter((l) => l.framework)
      .sort((a, b) => b.relevance - a.relevance),
  }))


  return (
    <div className="space-y-4">
      {people.filter((p) => p.lenses.length > 0).map((person) => (
        <div key={person.id} className="space-y-2">
          <div className="text-[12px] font-semibold app-text-meta uppercase tracking-wide">
            {person.name}
          </div>
          <div className="flex flex-col gap-2">
            {person.lenses.map((lens) => (
              <div
                key={lens.framework.id}
                className="rounded-xl p-3 border border-[var(--border)] app-surface-secondary"
              >
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <span className="text-[13px] font-medium app-text-primary">{lens.framework.name}</span>
                  <button className="assist-link" onClick={() => removeProfileObservation(person.id, lens.framework.id)}>Forget</button>
                </div>
                <p className="text-[12px] app-text-secondary leading-relaxed">{lens.note}</p>
              </div>
            ))}
          </div>
        </div>
      ))}

    </div>
  )
}
