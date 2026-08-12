import { useBridgeStore } from '../stores/useBridgeStore'

export default function SpaceDock() {
  const { activeSpace, goHome, setSpace, spaces } = useBridgeStore()

  return (
    <nav className="flex-shrink-0 z-30 px-4 sm:px-6 py-2">
      <div className="glass-card rounded-[var(--radius-lg)] px-2 sm:px-3 py-2 flex items-center gap-1 overflow-x-auto app-scrollbar">
        <DockNode
          active={activeSpace === 'home'}
          onClick={goHome}
          emoji="🌐"
          label="Home"
          color="#4f46e5"
        />

        <div className="w-px h-5 bg-[var(--border)] mx-1 flex-shrink-0" />

        {spaces.map((space) => (
          <DockNode
            key={space.id}
            active={activeSpace === space.id}
            onClick={() => setSpace(space.id)}
            emoji={space.emoji}
            label={space.name}
            color={space.color}
          />
        ))}
      </div>
    </nav>
  )
}

function DockNode({ active, onClick, emoji, label, color }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`group relative flex items-center flex-shrink-0 rounded-full transition-all duration-300 ease-[var(--ease-spring)] press-scale ${
        active
          ? 'pl-1 pr-3.5 py-1'
          : 'p-1.5'
      }`}
      style={active ? { backgroundColor: `${color}18`, boxShadow: `0 0 0 1px ${color}33, 0 6px 18px ${color}22` } : {}}
    >
      <span
        className={`flex items-center justify-center rounded-full transition-all duration-300 ${
          active ? 'w-9 h-9 text-xl shadow-md' : 'w-8 h-8 text-lg hover:scale-110'
        }`}
        style={active ? { backgroundColor: color, color: '#fff' } : { backgroundColor: 'var(--surface-tertiary)', color: 'var(--text-primary)' }}
      >
        {emoji}
      </span>
      <span
        className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
          active ? 'max-w-[120px] opacity-100 ml-2' : 'max-w-0 opacity-0 ml-0'
        }`}
      >
        <span className="text-[13px] font-semibold" style={{ color: active ? color : 'var(--text-primary)' }}>
          {label}
        </span>
      </span>
      {active && (
        <span
          className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full animate-ping"
          style={{ backgroundColor: color, opacity: 0.5 }}
        />
      )}
    </button>
  )
}
