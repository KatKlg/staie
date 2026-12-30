import { useMemo, useState } from 'react'
import { useBridgeStore } from '../stores/useBridgeStore'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

// Calendar of duo questions the couple already answered. Days with entries
// get a dot; tapping one shows the question and what each of you said.
export default function AnswersCalendar() {
  const archive = useBridgeStore((s) => s.play.archive) || []
  const participants = useBridgeStore((s) => s.participants)
  const [monthOffset, setMonthOffset] = useState(0)
  const [selectedDay, setSelectedDay] = useState(null)

  const byDay = useMemo(() => {
    const map = {}
    for (const e of archive) {
      const key = (e.closedAt || '').slice(0, 10)
      if (!key) continue
      if (!map[key]) map[key] = []
      map[key].push(e)
    }
    return map
  }, [archive])

  const now = new Date()
  const view = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
  const year = view.getFullYear()
  const month = view.getMonth()
  const firstWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const keyOf = (d) => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const nameOf = (id) => participants.find((p) => p.id === id)?.name || 'Partner'
  const selected = selectedDay ? byDay[selectedDay] || [] : []

  const cells = []
  for (let i = 0; i < firstWeekday; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)

  if (archive.length === 0) {
    return (
      <div className="rounded-[var(--radius-lg)] glass-card p-5 sm:p-6 text-center text-[13px] app-text-meta">
        Your answered questions collect here, day by day.
      </div>
    )
  }

  return (
    <div className="rounded-[var(--radius-lg)] glass-card p-4 sm:p-5 float-up">
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => setMonthOffset((o) => o - 1)}
          className="w-8 h-8 rounded-full app-text-secondary hover:app-text-primary app-surface-secondary press-scale"
        >
          ‹
        </button>
        <span className="text-[13px] font-semibold app-text-primary">
          {MONTH_NAMES[month]} {year}
        </span>
        <button
          onClick={() => setMonthOffset((o) => Math.min(0, o + 1))}
          disabled={monthOffset >= 0}
          className="w-8 h-8 rounded-full app-text-secondary hover:app-text-primary app-surface-secondary press-scale disabled:opacity-30"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="text-[10px] font-semibold app-text-meta py-1">{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (d === null) return <span key={i} />
          const key = keyOf(d)
          const has = !!byDay[key]
          const isSelected = selectedDay === key
          return (
            <button
              key={i}
              onClick={() => has && setSelectedDay(isSelected ? null : key)}
              disabled={!has}
              className={`aspect-square rounded-full text-[12px] flex flex-col items-center justify-center transition-all press-scale ${
                isSelected
                  ? 'app-accent-bg'
                  : has
                    ? 'app-text-primary app-surface-secondary hover:ring-1 hover:ring-[var(--accent)]'
                    : 'app-text-meta opacity-50'
              }`}
            >
              {d}
              {has && !isSelected && <span className="w-1 h-1 rounded-full app-accent-bg -mt-0.5" />}
            </button>
          )
        })}
      </div>

      {selectedDay && selected.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[var(--border)] space-y-3">
          {selected.map((e) => (
            <div key={e.id}>
              <div className="text-[13px] font-medium app-text-primary mb-1.5">{e.text}</div>
              <div className="space-y-1.5">
                {Object.entries(e.answers).map(([uid, a]) => (
                  <div key={uid} className="rounded-[var(--radius-sm)] app-surface-secondary px-3 py-2 flex items-baseline gap-2.5">
                    <span className="text-[11px] app-text-meta flex-shrink-0">{nameOf(uid)}</span>
                    <span className="text-[13px] app-text-primary min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{a.text}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
