export default function NotifBadge({ count }) {
  if (!count) return null
  return (
    <span className="ml-1.5 min-w-[18px] h-[18px] px-1 rounded-full app-accent-bg text-[10px] font-bold inline-flex items-center justify-center align-middle app-shadow-sm">
      {count > 99 ? '99' : count}
    </span>
  )
}
