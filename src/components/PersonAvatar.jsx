import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { fetchContactAvatar } from '../lib/accountSettings'
import { profileLinks } from '../lib/usernames'
import { useAuthStore } from '../stores/useAuthStore'

const useContactPhotos = create(() => ({}))
const pending = new Set()
const PHOTO_MAX_AGE = 5 * 60 * 1000

function usePersonPhoto(uid) {
  const viewerUid = useAuthStore((s) => s.user?.uid)
  const linked = useAuthStore((s) => Boolean(uid && uid !== s.user?.uid
    && profileLinks(s.profile).some((link) => link.uid === uid)
    && !s.profile?.blocked?.includes(uid)))
  const key = viewerUid && linked ? `${viewerUid}/${uid}` : null
  const cached = useContactPhotos((s) => key ? s[key] : undefined)

  useEffect(() => {
    if (!key || pending.has(key)) return
    const entry = useContactPhotos.getState()[key]
    if (entry && Date.now() - entry.fetchedAt < PHOTO_MAX_AGE) return

    pending.add(key)
    fetchContactAvatar(uid).then((url) => {
      useContactPhotos.setState({ [key]: { url, fetchedAt: Date.now() } })
    }).catch(() => {
      // Keep the initial available and retry the next time this avatar mounts.
    }).finally(() => pending.delete(key))
  }, [key, uid])

  return cached?.url
}

export default function PersonAvatar({ uid, name, initial, photoURL, fallback, className = '' }) {
  const personPhoto = usePersonPhoto(uid)
  const url = photoURL || personPhoto
  const [failedPhoto, setFailedPhoto] = useState(null)

  return (
    <span aria-hidden="true" className={`relative shrink-0 overflow-hidden rounded-full flex items-center justify-center ${className}`}>
      {initial || name?.charAt(0).toUpperCase() || fallback || '?'}
      {url && url !== failedPhoto && (
        <img
          key={url}
          src={url}
          alt=""
          draggable={false}
          onError={() => setFailedPhoto(url)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
    </span>
  )
}
