// Send only after review. Stage every upload before adding any chat
// messages, so a failed second upload doesn't duplicate the first on retry.
import { useAuthStore } from '../../stores/useAuthStore'
import { useBridgeStore } from '../../stores/useBridgeStore'
import { getSelectedContactUid } from '../workspaceSelection'
import { isSyncedWorkspace } from '../firestoreSync'
import { uploadChatMedia } from '../mediaUpload'
import { readSharedFile } from './incoming'

function checkDestination(owner, destination) {
  const state = useBridgeStore.getState()
  const auth = useAuthStore.getState()
  const { uid, contactUid, demo } = owner
  const valid = demo ? auth.status === 'demo'
    : auth.status === 'signed-in' && auth.dataStatus === 'ready' && auth.user?.uid === uid
      && !auth.profile?.deletionAt && !auth.profile?.blocked?.includes(contactUid)
      && getSelectedContactUid(uid) === contactUid && isSyncedWorkspace(uid, contactUid)
  if (!valid || state.currentUserId !== uid || !state.spaces.some(s => s.id === destination.spaceId)
    || (destination.threadId && !state.threads.some(t => t.id === destination.threadId && t.spaceId === destination.spaceId))) {
    throw new Error('Destination changed')
  }
  return state
}

export async function sendShare({ owner, destination, text, files, prepared }) {
  const messages = []
  let caption = text.trim()
  for (const item of files) {
    checkDestination(owner, destination)
    if (!prepared.has(item.uri)) {
      const file = await readSharedFile(item)
      checkDestination(owner, destination)
      const upload = owner.demo ? { url:URL.createObjectURL(file), mediaType:file.type, storagePath:null }
        : await uploadChatMedia(file, owner.uid)
      prepared.set(item.uri, upload)
    }
    const {url, mediaType, storagePath} = prepared.get(item.uri)
    const media = {mediaUrl:url, mediaType, storagePath, filename:item.name}
    if (mediaType.startsWith('audio/')) {
      // The voice player reserves text for its transcript. Preserve any
      // shared caption as its own message, without inferring a transcript.
      if (caption) messages.push({ kind:'text', text:caption })
      messages.push({ ...media, kind:'voice', text:'[Voice note]', transcript:'[Voice note]' })
    } else {
      messages.push({ ...media, kind:mediaType.startsWith('video/') ? 'video' : 'image', text:caption })
    }
    caption = ''
  }
  if (caption) messages.push({ kind:'text', text:caption })
  if (!messages.length) throw new Error('Nothing to send')

  const state = checkDestination(owner, destination)
  state.exitSelectionMode()
  state.closeSettings()
  state.closePeople()
  state.setSpace(destination.spaceId)
  if (destination.threadId) state.selectThread(destination.threadId)
  else state.createThread(destination.name, destination.name)
  const threadId = useBridgeStore.getState().selectedThreadId
  let last
  for (const message of messages) {
    last = state.addTurn({
      ...message, threadId, spaceId:destination.spaceId, user:owner.uid, dateLabel:'Today',
    })
  }
  state.jumpToTurn(last.id)
}
