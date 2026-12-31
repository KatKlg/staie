// MARK: - Closed data vocabulary shared by the compiler and authoritative moves.
import { check, only, text, fingerprint } from '../../contracts.mjs'

export const integer=(value,min,max)=>Number.isSafeInteger(value) && value>=min && value<=max
export const list=(items,max,min=0)=>Array.isArray(items) && integer(items.length,min,max)
export const label=(s,n=250)=>text(s,n) && !/[<>\u0000-\u0008]|(?:javascript|data|vbscript):/i.test(s)
export const colour=s=>typeof s==='string' && /^#[\da-f]{6}$/i.test(s)
export const point=p=>only(p,['x','y','z']) && [p.x,p.y,p.z??0].every(n=>integer(n,-100,100))
export const bytes=(value,limit)=>check(Buffer.byteLength(JSON.stringify(value))<=limit,'context-limit')
export const pin=(entity,body)=>fingerprint([entity,1,body])
export const row=(obj,required,optional='')=>{
  const keys=required.split(' ')
  check(only(obj,[...keys,...optional.split(' ').filter(Boolean)]) && keys.every(k=>Object.hasOwn(obj,k)))
}
export const choices=['choice','multi','cards','tiles','order','match','connect']
export const media=['photo','audio']
export const spatial=['move','select','colour','draw']
export const controls=['line','text','song','number','slider',...choices,...media,...spatial]
export const numberControl=kind=>['slider','number'].includes(kind)
export const permutation=(value,count)=>list(value,count,count) && new Set(value).size===count &&
  value.every(n=>integer(n,0,count-1))

export function validValue(rule,card,value) {
  const count=card.choices?.length
  switch(rule.control) {
    case 'line': return label(value,160) && !/[\r\n]/.test(value)
    case 'text': return label(value,1200)
    case 'song': return label(value,250)
    case 'number': case 'slider': return integer(value,rule.min,rule.max)
    case 'cards': case 'choice': case 'tiles': return integer(value,0,count-1)
    case 'multi': return list(value,count,1) && new Set(value).size===value.length && value.every(n=>integer(n,0,count-1))
    case 'order': case 'match': return permutation(value,count)
    case 'connect': return list(value,2,2) && value[0]!==value[1] && value.every(n=>integer(n,0,count-1))
    case 'colour': return colour(value)
    case 'select': return integer(value,0,card.scene.nodes.length-1) && card.scene.nodes[value].interactive===true
    case 'move': return only(value,['node','position']) && integer(value.node,0,card.scene.nodes.length-1)
      && card.scene.nodes[value.node].interactive===true && point(value.position)
    case 'draw': return only(value,['ink','path']) && colour(value.ink) && list(value.path,100,2) && value.path.every(point)
    case 'photo': case 'audio': return typeof value==='string' && /^[a-f0-9]{64}$/.test(value)
    default: return false
  }
}
