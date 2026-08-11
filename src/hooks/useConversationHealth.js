import { useBridgeStore } from '../stores/useBridgeStore'

export function useConversationHealth() {
  const health = useBridgeStore((s) => s.health)
  return { health }
}
