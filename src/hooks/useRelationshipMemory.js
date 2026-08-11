import { useBridgeStore } from '../stores/useBridgeStore'

export function useRelationshipMemory() {
  const constitution = useBridgeStore((s) => s.constitution)
  const discoveries = useBridgeStore((s) => s.discoveries)

  const getContextForPrompt = () => {
    return {
      constitution: constitution.filter((c) => c.agreed).map((c) => c.text),
      discoveries: discoveries.map((d) => d.text),
    }
  }

  return { constitution, discoveries, getContextForPrompt }
}
