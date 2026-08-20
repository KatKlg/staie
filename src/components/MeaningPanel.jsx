import { useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

export default function MeaningPanel({ turn }) {
  const { selectedVersionId, selectVersion, setSpace, setView, setInput } = useBridgeStore()
  const [showDetails, setShowDetails] = useState(false)
  const [showVersions, setShowVersions] = useState(false)

  if (!turn || !turn.analysis) {
    return (
      <div className="grid grid-cols-1 gap-2">
        {['What they might be feeling', 'What they might need', 'What would help'].map((label) => (
          <div key={label} className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
            <div className="text-[11px] app-text-meta uppercase tracking-wide mb-1">{label}</div>
            <div className="text-[14px] font-medium app-text-primary">—</div>
          </div>
        ))}
      </div>
    )
  }

  const { emotion, need, fear, request, confidence, neutralTranslation, suggestions } = turn.analysis
  const versions = Array.isArray(turn.versions) ? turn.versions : []
  const activeVersion = versions.find((v) => v.id === selectedVersionId) || versions[versions.length - 1] || { id: 1, kind: 'original', text: turn.text, createdAt: turn.time }
  const previousVersion = versions.find((v) => v.id === activeVersion.id - 1) || versions[versions.length - 2] || null

  const lowConfidence = typeof confidence === 'number' && confidence < 70

  const insertIntoReply = (text) => {
    setInput((prev) => {
      const separator = prev.trim().length > 0 ? '\n\n' : ''
      return `${prev.trim()}${separator}${text}`.trimStart()
    })
    setView('talk')
  }

  return (
    <div className="space-y-3">
      {lowConfidence && (
        <div className="rounded-xl border border-amber-200/70 bg-amber-50/80 dark:bg-amber-900/20 dark:border-amber-700/70 p-3">
          <div className="flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-amber-600 dark:text-amber-300"><path d="M12 9v2m0 4h.01"/><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
            <span className="text-[13px] font-medium app-text-primary">Not sure what this means yet ({confidence}%)</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2">
        <MeaningCard label="Feeling" value={emotion} icon={HeartIcon} />
        <MeaningCard label="Need" value={need} icon={NeedIcon} />
        <MeaningCard label="What would help" value={request} icon={RequestIcon} />
      </div>

      {neutralTranslation && (
        <div className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
          <div className="text-[11px] app-text-meta uppercase tracking-wide mb-1.5">Possible reading</div>
          <div className="text-[13px] leading-relaxed app-text-primary italic mb-2">“{neutralTranslation}”</div>
          <button
            onClick={() => insertIntoReply(neutralTranslation)}
            className="text-[12px] font-medium app-text-ai hover:opacity-80 transition-opacity"
          >
            Use in reply →
          </button>
        </div>
      )}

      {Array.isArray(suggestions) && suggestions.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
          <div className="text-[11px] app-text-meta uppercase tracking-wide mb-2">Try this</div>
          <div className="flex flex-col gap-1.5">
            {suggestions.slice(0, 3).map((suggestion, i) => (
              <button
                key={i}
                onClick={() => insertIntoReply(suggestion)}
                className="text-left text-[13px] app-text-primary hover:app-text-ai transition-colors py-1 press-scale"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={() => setShowDetails(!showDetails)}
        className="w-full flex items-center justify-between text-[12px] font-medium app-text-secondary hover:app-text-primary py-1"
      >
        <span>{showDetails ? 'Hide details' : 'More details'}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transition-transform ${showDetails ? 'rotate-180' : ''}`}><path d="M6 9l6 6 6-6"/></svg>
      </button>

      {showDetails && (
        <div className="space-y-2 float-up">
          <MeaningCard label="Worry" value={fear} icon={FearIcon} />
          <div className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
            <div className="text-[11px] app-text-meta uppercase tracking-wide mb-1.5">Confidence</div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 app-surface-tertiary rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-500 ${lowConfidence ? 'bg-amber-500' : 'app-accent-bg'}`} style={{ width: `${confidence}%` }} />
              </div>
              <span className={`text-[12px] font-medium ${lowConfidence ? 'text-amber-500' : 'app-text-primary'}`}>{confidence}%</span>
            </div>
          </div>
        </div>
      )}

      {versions.length > 1 && (
        <div className="rounded-xl border border-[var(--border)] app-surface-secondary p-3">
          <button
            onClick={() => setShowVersions(!showVersions)}
            className="w-full flex items-center justify-between text-left press-scale"
          >
            <span className="text-[13px] font-medium app-text-primary">Edits</span>
            <span className="text-[11px] app-text-meta">{versions.length} versions</span>
          </button>

          {showVersions && (
            <div className="mt-3 space-y-2 float-up">
              {previousVersion && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-[var(--border)] app-surface-elevated p-2.5">
                    <div className="text-[10px] uppercase tracking-wide app-text-meta mb-1">Before · {previousVersion.kind || 'original'}</div>
                    <div className="text-[12px] app-text-primary leading-relaxed">{previousVersion.text}</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] app-surface-elevated p-2.5">
                    <div className="text-[10px] uppercase tracking-wide app-text-primary mb-1">After · {activeVersion.kind || 'revision'}</div>
                    <div className="text-[12px] app-text-primary leading-relaxed">{activeVersion.text}</div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                {versions.map((version) => (
                  <button
                    key={version.id}
                    onClick={() => selectVersion(version.id)}
                    className={`w-full text-left rounded-lg border px-3 py-2 transition-colors press-scale ${
                      selectedVersionId === version.id
                        ? 'app-accent-bg text-white border-transparent app-shadow-sm'
                        : 'app-surface-elevated border-[var(--border)] hover:app-surface-secondary'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className={`text-[10px] font-medium uppercase tracking-wide ${selectedVersionId === version.id ? 'text-white/80' : 'app-text-meta'}`}>{version.kind || 'original'}</span>
                      <span className={`text-[10px] ${selectedVersionId === version.id ? 'text-white/70' : 'app-text-meta'}`}>{version.createdAt || turn.time}</span>
                    </div>
                    <p className={`text-[12px] leading-relaxed mt-1 ${selectedVersionId === version.id ? 'text-white' : 'app-text-primary'}`}>{version.text}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MeaningCard({ label, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-[var(--border)] app-surface-secondary p-3 hover:app-surface-tertiary transition-colors">
      <div className="flex items-center gap-2 mb-1">
        <Icon width="13" height="13" className="app-text-meta" />
        <div className="text-[10px] app-text-meta uppercase tracking-wide">{label}</div>
      </div>
      <div className="text-[14px] font-medium app-text-primary leading-snug">{value || '—'}</div>
    </div>
  )
}

function HeartIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> }
function NeedIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20"/><path d="M2 12h20"/></svg> }
function FearIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> }
function RequestIcon(props) { return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg> }
