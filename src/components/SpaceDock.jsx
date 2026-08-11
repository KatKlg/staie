import { useBridgeStore } from '../stores/useBridgeStore'

export default function SpaceDock() {
  const { activeSpace, goHome, setSpace, spaces } = useBridgeStore()

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40">
      <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 rounded-full app-surface-glass-strong border border-[var(--border)] app-shadow-xl">
        <DockButton
          active={activeSpace === 'home'}
          onClick={goHome}
          emoji="🌐"
          label="Home"
          color="#4f46e5"
        />

        <div className="w-px h-5 bg-[var(--border)] mx-0.5" />

        {spaces.map((space) => (
          <DockButton
            key={space.id}
            active={activeSpace === space.id}
            onClick={() => setSpace(space.id)}
            emoji={space.emoji}
            label={space.name}
            color={space.color}
          />
        ))}
      </div>
    </div>
  )
}

function DockButton({ active, onClick, emoji, label, color }) {
  return (
    <button
      onClick={onClick}
      className={`group relative flex items-center rounded-full transition-all duration-300 ease-[var(--ease-spring)] press-scale ${
        active
          ? 'pl-1 pr-3.5 py-1'
          : 'p-1.5'
      }`}
      style={active ? { backgroundColor: `${color}18`, boxShadow: `0 0 0 1px ${color}33` } : {}}
      title={label}
    >
      <span
        className={`flex items-center justify-center rounded-full transition-all duration-300 ${
          active ? 'w-9 h-9 text-xl' : 'w-8 h-8 text-lg'
        }`}
        style={active ? { backgroundColor: color, color: '#fff' } : { backgroundColor: 'var(--surface-tertiary)' }}
      >
        {emoji}
      </span>
      <span
        className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
          active ? 'max-w-[120px] opacity-100 ml-2' : 'max-w-0 opacity-0 ml-0'
        }`}
      >
        <span className="text-[12px] font-semibold" style={{ color: active ? color : 'var(--text-primary)' }}>
          {label}
        </span>
      </span>
      {active && (
        <span
          className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
          style={{ backgroundColor: color }}
        />
      )}
    </button>
  )
}
