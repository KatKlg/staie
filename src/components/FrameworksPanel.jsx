import { useBridgeStore } from '../stores/useBridgeStore'

export default function FrameworksPanel() {
  const { frameworks, profiles, participants, toggleFramework } = useBridgeStore()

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

  const hasProfiles = people.some((p) => p.lenses.length > 0)

  return (
    <div className="space-y-4">
      <div className="text-[12px] app-text-secondary leading-relaxed">
        Over time staie learns how each of you tends to communicate and what helps a message land. These are working hypotheses about the interaction — never diagnoses or labels.
      </div>

      {!hasProfiles && (
        <div className="rounded-xl border border-dashed border-[var(--border)] app-surface-secondary px-4 py-6 text-center text-[13px] app-text-secondary">
          No profiles yet. As your conversations grow, staie will start noticing how each of you best gives and receives.
        </div>
      )}

      {people.filter((p) => p.lenses.length > 0).map((person) => (
        <div key={person.id} className="space-y-2">
          <div className="text-[12px] font-semibold app-text-meta uppercase tracking-wide">
            How to reach {person.name}
          </div>
          <div className="flex flex-col gap-2">
            {person.lenses.map((lens) => (
              <div
                key={lens.framework.id}
                className="rounded-xl p-3 border border-[var(--border)] app-surface-secondary"
              >
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <span className="text-[13px] font-medium app-text-primary">{lens.framework.name}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-12 h-1 app-surface-tertiary rounded-full overflow-hidden">
                      <div className="h-full app-accent-bg rounded-full" style={{ width: `${lens.relevance}%` }} />
                    </div>
                    <span className="text-[10px] app-text-meta">{lens.relevance}%</span>
                  </div>
                </div>
                <p className="text-[12px] app-text-secondary leading-relaxed">{lens.note}</p>
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
        <div className="text-[11px] app-text-meta uppercase tracking-wide mb-2">Lenses staie may use</div>
        <div className="flex flex-wrap gap-1.5">
          {frameworks.map((f) => (
            <button
              key={f.id}
              onClick={() => toggleFramework(f.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors press-scale ${
                f.enabled
                  ? 'app-surface-ai app-text-ai border-[var(--border-ai)]'
                  : 'app-surface-tertiary app-text-secondary border-[var(--border)] hover:app-surface-secondary'
              }`}
            >
              {f.enabled ? '✓ ' : ''}{f.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
