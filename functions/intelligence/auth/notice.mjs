// M1 eligibility contract only. No notification sender or public deep link.
// A private notice contains an opaque reference. Even a previously authorized
// reference cannot be opened without rechecking the recipient and source.
import { check, id, version } from '../contracts.mjs'
import { relationship, permit } from './access.mjs'

export async function authorizeNotice(db, { uid, device, reference, osAllowed }, phase, now = Date.now()) {
  check([uid,device,reference].every(id) && ['preview','open'].includes(phase))
  check(osAllowed === true,'permission-denied')
  return db.runTransaction(async tx => {
    const record = (await tx.get(db.doc('aiDeliveries/'+reference))).data()
    check(record?.version === version && record.owner === uid && record.device === device
      && record.active && record.expiresAt > now && id(record.contactUid), 'permission-denied')
    const scope = await relationship(db,tx,uid,record.contactUid)
    const view = permit(scope,'notifications',record)
    if (record.purpose === 'risk') {
      check(view.effective.risk && id(record.turnId),'permission-denied')
      const [source] = await tx.getAll(scope.room.collection('turns').doc(record.turnId),{fieldMask:['authority']})
      const auth = source.data()?.authority
      check(auth?.generation === view.generation && auth.eventId === record.eventId,'stale')
    } else {
      check(record.purpose === 'initiative' && id(record.planId),'permission-denied')
      permit(scope,'initiative',record)
      const plan = (await tx.get(db.doc('aiCommitments/'+record.planId))).data()
      check(plan?.generation === view.generation && plan.recipient === uid && plan.expiresAt > now
        && plan.status === 'active' && plan.revision === record.revision
        && scope.members.every(m => plan.assent?.[m] === plan.revision),'stale')
    }
    return phase === 'preview' ? { title:'Staie', data:{reference} } : { contactUid:record.contactUid, reference }
  })
}
