// Synthetic data only. Track every path read through the real context builder.
import { assistanceContext } from '../functions/assistance/context.mjs'
import { preferencesFor, linkVersion } from '../functions/assistance/contract.mjs'
import access from '../functions/contactAccess.cjs'

export function fixture(lines = [['B', "It's been a really difficult day."]]) {
  const turn = (user, text, n, threadId = 'chat') => ({
    user, text, threadId, createdAt: new Date(Date.now() - (lines.length - n) * 60000).toISOString(),
    analysis: { reception: 'CACHED_VERDICT' }, versions: [{ text: 'OLD_VERSION' }],
  })
  const records = {
    'rooms/A_B': { members: ['A', 'B'] },
    'users/A/meta/profile': { links: [{ uid: 'B', linkedAt: 'A1' }], bio: 'PRIVATE' },
    'users/B/meta/profile': { links: [{ uid: 'A', linkedAt: 'B1' }] },
    'users/A/communication/B': { reviewed: true, linkVersion: 'A1', proactive: true, voice: 'Brief, casual, no pet names.' },
    'users/B/communication/A': { reviewed: true, linkVersion: 'B1', proactive: true, voice: 'PRIVATE_PARTNER_VOICE' },
    'users/B/communicationSharing/A': { linkVersion: 'B1', allowed: true, text: 'Quiet company without questions or advice.' },
    'users/A/communicationSharing/B': { linkVersion: 'A1', allowed: true, text: 'Ask about specifics first.' },
    'users/A/meta/memory': { sharedNotes: [{ agreed: true, text: 'SOLO' }] },
    'rooms/A_B/meta/memory': { sharedNotes: [{ agreed: false, text: 'UNAGREED' }], profiles: { B: { attachment: { note: 'INFERENCE' } } } },
    'rooms/A_B/meta/play': { question: { text: 'test', answers: { B: { text: 'HIDDEN_ANSWER' } } } },
    'rooms/OTHER/turns/h': turn('B', 'OTHER_ROOM', 0),
    ...Object.fromEntries(lines.map(([user, text, changes], i) => ['rooms/A_B/turns/m' + i, { ...turn(user, text, i), ...changes }])),
  }
  const reads = []
  const snapshot = path => ({ id: path.split('/').pop(), data: () => records[path] })
  function query(path, start, max) {
    return {
      startAt: t => query(path, t, max),
      limit: n => query(path, start, n),
      get: async () => {
        reads.push(path)
        const docs = Object.keys(records).filter(p => p.startsWith(path + '/') && (!start || records[p].createdAt <= start))
          .sort((a, b) => records[b].createdAt.localeCompare(records[a].createdAt)).slice(0, max).map(snapshot)
        return { docs }
      },
    }
  }
  const db = {
    doc: path => ({
      get: async () => { reads.push(path); return snapshot(path) },
      collection: key => ({
        orderBy: () => query(path + '/' + key),
        doc: id => db.doc([path, key, id].join('/')),
      }),
    }),
    getAll: (...refs) => Promise.all(refs.map(ref => ref.get())),
  }
  const context = (overrides = {}, uid = 'A') => assistanceContext({
    db, uid, input: { contactUid: uid === 'A' ? 'B' : 'A', threadId: 'chat', headId: 'm' + (lines.length - 1),
      mode: 'incoming', revision: 1, ...overrides },
    fail: code => new Error(code),
    // M0 fixtures deliberately model a pre-authorized legacy archive. No
    // production grant or fallback path can be obtained from these records.
    authorize: async () => {
      const peer = overrides.contactUid || (uid === 'A' ? 'B' : 'A')
      const members = [uid,peer].sort()
      const room = db.doc('rooms/'+members.join('_'))
      const [pair,mine,theirs] = await db.getAll(room,...[uid,peer].map(key=>db.doc('users/'+key+'/meta/profile')))
      const ids = pair.data()?.members
      if (ids?.length !== 2 || !members.every(id=>ids.includes(id)) || !access.hasCurrentLink(mine.data(),peer)
        || !access.hasCurrentLink(theirs.data(),uid)) throw new Error('permission-denied')
      const settings = preferencesFor((await db.doc('users/'+uid+'/communication/'+peer).get()).data(),linkVersion(mine.data(),peer))
      const grant = (await db.doc('users/'+peer+'/communicationSharing/'+uid).get()).data()
      const turns = room.collection('turns')
      return {settings,query:turns,read:q=>q.get(),single:id=>turns.doc(id).get(),
        receiving:grant?.allowed && grant.linkVersion===linkVersion(theirs.data(),uid) ? grant.text : '',
        memory:records['rooms/A_B/meta/memory'],play:records['rooms/A_B/meta/play']}
    },
  })
  return { context, records, reads, db }
}
