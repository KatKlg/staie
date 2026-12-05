// Chat media uploads: client-side compression, size limits, Firebase Storage.
//
//   users/{uid}/media/{file}   owner-write only (see storage.rules); partners
//                              view media via the token download URL saved on
//                              the turn — no cross-account Storage access needed.
//
// Limits are enforced twice: here (friendly errors) and in storage.rules
// (authoritative). Images are downscaled/re-encoded before upload — a phone
// photo drops from several MB to a few hundred KB with no visible loss in a
// chat bubble. Videos and audio are uploaded as-is (client transcode is not
// worth it); the caps keep storage and bandwidth sane.

import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { storage } from './firebase'

export const MEDIA_LIMITS = {
  image: 15 * 1024 * 1024, // input file before compression
  video: 100 * 1024 * 1024, // ~1–2 min of phone video
  audio: 10 * 1024 * 1024, // ~10 min voice note
}

const IMAGE_MAX_EDGE = 2048
const IMAGE_QUALITY = 0.85
// Below this, re-encoding costs more (quality, effort) than it saves.
const IMAGE_SKIP_BYTES = 400 * 1024

function mediaKindOf(mime) {
  if (mime?.startsWith('image/')) return 'image'
  if (mime?.startsWith('video/')) return 'video'
  if (mime?.startsWith('audio/')) return 'audio'
  return null
}

export function mediaLimitError(mime, size) {
  const kind = mediaKindOf(mime)
  if (!kind) return 'Only photos, videos, and voice notes can be sent.'
  const limit = MEDIA_LIMITS[kind]
  if (size > limit) {
    const mb = Math.round(limit / (1024 * 1024))
    return kind === 'video'
      ? `Videos up to ${mb}MB (~1–2 minutes) — trim it or send a shorter clip.`
      : kind === 'audio'
        ? `Voice notes up to ${mb}MB (~10 minutes).`
        : `Photos up to ${mb}MB.`
  }
  return null
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that image.'))
    }
    img.src = url
  })
}

// Downscale + re-encode as JPEG. GIFs (animation) pass through untouched.
export async function compressImage(file, plan = { maxEdge: IMAGE_MAX_EDGE, quality: IMAGE_QUALITY }) {
  if (file.type === 'image/gif') return file
  if (file.size <= IMAGE_SKIP_BYTES) return file

  const img = await loadImage(file)
  const scale = Math.min(1, plan.maxEdge / Math.max(img.width, img.height))
  // Small-but-huge-dimension images still benefit; tiny ones skip.
  if (scale === 1 && file.size <= IMAGE_SKIP_BYTES) return file

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', plan.quality))
  if (!blob || blob.size >= file.size) return file
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
}

function safeName(name) {
  const base = (name || 'media').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60)
  return `${crypto.randomUUID()}_${base}`
}

// Upload quality is a user setting; data saver (on mobile networks) pushes
// compression harder. 'original' skips re-encoding entirely.
async function compressionPlan() {
  const { useBridgeStore } = await import('../stores/useBridgeStore')
  const { shouldSaveData } = await import('./mediaPrefs')
  const prefs = useBridgeStore.getState().notifPrefs
  if (prefs.uploadQuality === 'original') return null
  const saver = await shouldSaveData().catch(() => false)
  return saver
    ? { maxEdge: 1280, quality: 0.72 }
    : { maxEdge: IMAGE_MAX_EDGE, quality: IMAGE_QUALITY }
}

// Uploads chat media and returns the downloadable URL.
export async function uploadChatMedia(file, uid) {
  const kind = mediaKindOf(file.type)
  const limitError = mediaLimitError(file.type, file.size)
  if (!kind) throw new Error('Only photos, videos, and voice notes can be sent.')
  if (limitError) throw new Error(limitError)

  let finalFile = file
  if (kind === 'image') {
    const plan = await compressionPlan()
    if (plan) {
      const compressed = await compressImage(file, plan)
      if (compressed.size > MEDIA_LIMITS.image) throw new Error('That photo is too large even after compression.')
      finalFile = compressed
    }
  }

  const path = `users/${uid}/media/${safeName(finalFile.name)}`
  const storageRef = ref(storage, path)
  await uploadBytes(storageRef, finalFile, { contentType: finalFile.type })
  return {
    url: await getDownloadURL(storageRef),
    storagePath: path,
    mediaType: finalFile.type,
  }
}
