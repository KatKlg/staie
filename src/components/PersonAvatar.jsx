import { useEffect, useState } from 'react'
import { refreshContactIdentity } from '../lib/contactIdentities'
import { usePersonName } from '../hooks/usePersonName'
import { useAuthStore } from '../stores/useAuthStore'

export default function PersonAvatar({ uid, name, initial, photoURL, fallback, className = '' }) {
  const viewerUid = useAuthStore((s) => s.user?.uid)
  const personPhoto = useAuthStore((s) => uid && (uid === s.user?.uid ? s.profile?.photoURL : s.contactIdentities[uid]?.photoURL))
  const personName = usePersonName(uid)
  const source = photoURL || personPhoto
  const url = typeof source === 'string' ? source.trim() : ''
  const [loadedPhoto, setLoadedPhoto] = useState(null)
  const [failedPhoto, setFailedPhoto] = useState(null)
  const showPhoto = Boolean(url && loadedPhoto === url && failedPhoto !== url)

  useEffect(() => {
    if (uid && viewerUid && uid !== viewerUid) void refreshContactIdentity(uid)
  }, [uid, viewerUid])

  return (
    <span aria-hidden="true" className={`relative shrink-0 overflow-hidden rounded-full flex items-center justify-center ${className}`}>
      {!showPhoto && (personName?.trim().charAt(0).toUpperCase() || initial || name?.trim().charAt(0).toUpperCase() || fallback || '?')}
      {url && url !== failedPhoto && (
        <img
          key={url}
          src={url}
          alt=""
          draggable={false}
          onLoad={() => setLoadedPhoto(url)}
          onError={() => setFailedPhoto(url)}
          className={`absolute inset-0 w-full h-full object-cover ${showPhoto ? '' : 'invisible'}`}
        />
      )}
    </span>
  )
}
