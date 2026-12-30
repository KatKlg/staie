import test from 'node:test'
import assert from 'node:assert/strict'
import { calendar } from '../../../functions/intelligence/experiences/engine/calendar.mjs'

test('Month follows the viewer across boundaries and DST folds retain both event instants',()=>{
  const ny=calendar('2026-11','America/New_York')
  const athens=calendar('2026-11','Europe/Athens')
  const instant=Date.parse('2026-11-01T01:00Z')
  assert.equal(athens.locate(instant).month,'2026-11')
  assert.ok(instant<ny.start && instant>=athens.start)
  const first=ny.locate(Date.parse('2026-11-01T05:30Z'))
  const second=ny.locate(Date.parse('2026-11-01T06:30Z'))
  assert.equal(first.minute,second.minute)
  assert.notEqual(first.offset,second.offset)
  assert.equal(ny.end,calendar('2026-12','America/New_York').start)
  assert.throws(()=>calendar('2026-12','Mars/Mons'))
  assert.throws(()=>calendar('2026-13','UTC'))
})
