import { useEffect, useState } from 'react'
import { refreshContactIdentity } from '../lib/contactIdentities'
import { usePersonName } from '../hooks/usePersonName'
import { useAuthStore } from '../stores/useAuthStore'

export default function PersonAvatar({ uid, name, initial, photoURL, fallback, className = '' }) {
  const viewerUid = useAuthStore((s) => s.user?.uid)
  const personPhoto = useAuthStore((s) => uid && (uid === s.user?.uid ? s.profile?.photoURL : s.contactIdentities[uid]?.photoURL))
  const personName = usePersonName(uid)
  const url = photoURL || personPhoto
  const [failedPhoto, setFailedPhoto] = useState(null)

  useEffect(() => {
    if (uid && viewerUid && uid !== viewerUid) void refreshContactIdentity(uid)
  }, [uid, viewerUid])

  return (
    <span aria-hidden="true" className={`relative shrink-0 overflow-hidden rounded-full flex items-center justify-center ${className}`}>
      {personName?.charAt(0).toUpperCase() || initial || name?.charAt(0).toUpperCase() || fallback || '?'}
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
