// Workspace selection, Messenger-style: a conversation is opened only by an
// explicit tap, and the choice is remembered per device per account. There
// is NO silent fallback to the first linked contact — without an explicit
// selection the app shows a contact picker, never someone else's room.

import { useAuthStore } from '../stores/useAuthStore'
import { profileLinks } from './usernames'

const KEY_PREFIX = 'staie-workspace-'

function keyFor(uid) {
  return `${KEY_PREFIX}${uid}`
}

export function getSelectedContactUid(uid) {
  if (!uid) return null
  try {
    const selected = localStorage.getItem(keyFor(uid))
    if (!selected) return null
    const links = profileLinks(useAuthStore.getState().profile)
    return links.some((l) => l.uid === selected) ? selected : null
  } catch {
    return null
  }
}

export function selectWorkspace(uid, contactUid) {
  if (!uid) return
  try {
    if (contactUid) localStorage.setItem(keyFor(uid), contactUid)
    else localStorage.removeItem(keyFor(uid))
  } catch { /* selection is best-effort; the picker just shows again */ }
}
