import { profileDisplayName } from '../lib/usernames'
import { useAuthStore } from '../stores/useAuthStore'

export function usePersonName(uid, fallback) {
  return useAuthStore((s) => {
    if (uid == null) return fallback
    if (uid === s.user?.uid) return profileDisplayName(s.profile, fallback)
    return s.contactIdentities[uid]?.name || fallback
  })
}
