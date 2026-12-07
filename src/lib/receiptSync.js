import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore'
import { useBridgeStore } from '../stores/useBridgeStore'
import { db } from './firebase'

let publishSeen = null

export function publishSeenTurns(turnIds) {
  publishSeen?.(turnIds)
}

export function startReceiptSync(collection, uid, partnerUid, apply) {
  const receipts = new Map()
  const pending = new Map()
  let live = true
  let ready = false
  let running = false
  let timer = null
  let retry = 1000

  const mayShareSeen = () => useBridgeStore.getState().notifPrefs.readReceipts === true
  const incomingIds = () => new Set(useBridgeStore.getState().turns
    .filter((turn) => turn.user === partnerUid)
    .map((turn) => String(turn.id)))

  function schedule(delay = 120) {
    if (!live || !ready || timer || running || !pending.size) return
    timer = setTimeout(flush, delay)
  }

  function queue(id, seen) {
    const key = String(id)
    const receipt = receipts.get(key)
    if (receipt?.deliveredAt && (!seen || receipt.seenAt)) return
    pending.set(key, seen || pending.get(key) || false)
    schedule()
  }

  async function flush() {
    timer = null
    if (!live || !pending.size) return
    // A turn deleted after it was queued can no longer accept a receipt.
    // Remove it so it cannot block the other acknowledgments in this batch.
    const incoming = incomingIds()
    for (const id of pending.keys()) if (!incoming.has(id)) pending.delete(id)
    const entries = [...pending].slice(0, 10)
    if (!entries.length) return
    running = true
    let delay = 120
    try {
      await runTransaction(db, async (transaction) => {
        const refs = entries.map(([id]) => doc(collection, id))
        const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)))
        if (!live) return
        for (let i = 0; i < entries.length; i++) {
          const seen = entries[i][1] && mayShareSeen()
          const saved = snapshots[i].data()
          if (!saved) {
            transaction.set(refs[i], {
              recipientUid: uid,
              deliveredAt: serverTimestamp(),
              ...(seen ? { seenAt: serverTimestamp() } : {}),
            })
          } else if (seen && saved.recipientUid === uid && !saved.seenAt) {
            transaction.update(refs[i], { seenAt: serverTimestamp() })
          }
        }
      })
      for (const [id, seen] of entries) {
        if (pending.get(id) === seen) pending.delete(id)
      }
      retry = 1000
    } catch (error) {
      if (live) console.warn('[firestoreSync] receipt write failed', error)
      delay = retry
      retry = Math.min(retry * 2, 30_000)
    } finally {
      running = false
      schedule(delay)
    }
  }

  const unsubscribe = onSnapshot(collection, { includeMetadataChanges: true }, (snapshot) => {
    if (!live) return
    const changes = snapshot.docChanges()
    for (const change of changes) {
      const { id } = change.doc
      if (change.type === 'removed') {
        receipts.delete(id)
      } else {
        const receipt = change.doc.data()
        receipts.set(id, {
          recipientUid: receipt.recipientUid,
          deliveredAt: receipt.deliveredAt?.toDate?.().toISOString() || null,
          seenAt: receipt.seenAt?.toDate?.().toISOString() || null,
        })
      }
    }
    if (changes.length) apply(Object.fromEntries(receipts))
    if (!snapshot.metadata.fromCache) {
      ready = true
      for (const [id, seen] of pending) {
        const receipt = receipts.get(id)
        if (receipt?.deliveredAt && (!seen || receipt.seenAt)) pending.delete(id)
      }
      schedule()
    }
  }, (error) => console.warn('[firestoreSync] receipt listener failed', error))

  const markSeen = (turnIds) => {
    if (!mayShareSeen()) return
    const incoming = incomingIds()
    for (const id of turnIds) {
      if (incoming.has(String(id))) queue(id, true)
    }
  }
  publishSeen = markSeen

  return {
    confirmDelivered(turns, initial) {
      for (const turn of turns) {
        // Historical messages predate delivery tracking. A first connection
        // shouldn't restamp the whole archive as newly delivered.
        if (initial && !Number.isFinite(turn.senderUtcOffsetMinutes)) continue
        if (turn.id != null && turn.user === partnerUid) queue(turn.id, false)
      }
    },
    stop() {
      live = false
      clearTimeout(timer)
      unsubscribe()
      if (publishSeen === markSeen) publishSeen = null
    },
  }
}
