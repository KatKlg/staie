// MARK: - Month selection and axes share the same IANA time zone, including DST folds.
import { check } from '../../contracts.mjs'

export function calendar(month,zone) {
  check(typeof month==='string' && /^(19|20|21)\d\d-(0[1-9]|1[0-2])$/.test(month) &&
    typeof zone==='string' && zone.length<=90)
  let format
  try {
    format=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',
      day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'})
  } catch {check(false)}
  function locate(at) {
    const p=Object.fromEntries(format.formatToParts(at).map(row=>[row.type,row.value]))
    return {month:p.year+'-'+p.month,day:Number(p.day),minute:Number(p.hour)*60+Number(p.minute),offset:p.timeZoneName}
  }
  const [year,index]=month.split('-').map(Number)
  function start(m) {
    const anchor=Date.UTC(year,m,1)
    const target=new Date(anchor).toISOString().slice(0,7)
    let low=anchor-36*3600000,high=anchor+36*3600000
    while(low<high) {
      const mid=Math.floor((high+low)/2)
      if (locate(mid).month<target) low=mid+1
      else high=mid
    }
    return low
  }
  return {start:start(index-1),end:start(index),locate}
}
