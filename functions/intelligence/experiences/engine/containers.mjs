// MARK: - Bound encoded containers before storage. No pixel or speech analysis.
import { check } from '../../contracts.mjs'

const tag=(b,value,offset=0)=>b.subarray(offset,offset+value.length).equals(Buffer.from(value,'latin1'))
const has=(b,name)=>b.includes(Buffer.from(name,'latin1'))
const fits=(w,h)=>w>0 && h>0 && w<=8192 && h<=8192 && w*h<=16000000

function png(b) {
  if (!tag(b,'\x89PNG\r\n\x1a\n') || b.readUInt32BE(8)!==13 || !tag(b,'IHDR',12) ||
      !fits(b.readUInt32BE(16),b.readUInt32BE(20))) return false
  let pixels=0
  for (let i=8,n=0;i+12<=b.length && n++<4096;) {
    const length=b.readUInt32BE(i),end=i+length+12
    if (end>b.length || tag(b,'acTL',i+4)) return false
    if (tag(b,'IEND',i+4)) return pixels>0 && length===0 && end===b.length
    if (tag(b,'IDAT',i+4)) pixels+=length
    i=end
  }
  return false
}

function jpeg(b) {
  if (!tag(b,'\xff\xd8\xff') || !tag(b,'\xff\xd9',b.length-2)) return false
  let frame=false
  for (let i=2,n=0;i+4<b.length && b[i]===255 && n++<2048;) {
    while (i<b.length && b[i]===255) i++
    if (i+3>b.length) return false
    const code=b[i++],length=b.readUInt16BE(i)
    if (length<2 || i+length>=b.length) return false
    if (code===218) return frame && i+length<b.length-2
    if ([192,193,194].includes(code)) {
      if (length<8 || !fits(b.readUInt16BE(i+5),b.readUInt16BE(i+3))) return false
      frame=true
    }
    i+=length
  }
  return false
}
function riff(b,kind) {
  return tag(b,'RIFF') && tag(b,kind,8) && b.readUInt32LE(4)===b.length-8
}
function webp(b) {
  if (!riff(b,'WEBP')) return false
  for (let i=12,n=0;i+8<b.length && n++<128;) {
    const len=b.readUInt32LE(i+4),start=i+8
    if (start+len>b.length) return false
    if (tag(b,'VP8X',i) && (len!==10 || b[start]&2 ||
      !fits(b.readUIntLE(start+4,3)+1,b.readUIntLE(start+7,3)+1))) return false
    if (tag(b,'VP8 ',i)) return len>10 && tag(b,'\x9d\x01\x2a',start+3) &&
      fits(b.readUInt16LE(start+6)&16383,b.readUInt16LE(start+8)&16383)
    if (tag(b,'VP8L',i)) {
      if (len<=5 || b[start]!==47) return false
      const bits=b.readUInt32LE(start+1)
      return fits((bits&16383)+1,((bits>>>14)&16383)+1)
    }
    i=start+len+(len%2)
  }
  return false
}

function wave(b) {
  if (!riff(b,'WAVE')) return false
  let rate=0
  for(let i=12,n=0;i+8<b.length && n++<128;) {
    const size=b.readUInt32LE(i+4)
    if (i+size+8>b.length) return false
    if (tag(b,'fmt ',i)) {
      if (size<16 || ![1,3,65534].includes(b.readUInt16LE(i+8))) return false
      rate=b.readUInt32LE(i+16)
    }
    if (tag(b,'data',i)) return size>0 && rate>0
    i+=8+size+size%2
  }
  return false
}

function mp3(b) {
  let i=0
  if (tag(b,'ID3')) {
    if (b.subarray(6,10).some(n=>n>127)) return false
    i=10+b.subarray(6,10).reduce((sum,n)=>128*sum+n,0)
  }
  return i+4<b.length && b[i]===255 && (b[i+1]&224)===224 && (b[i+1]&6)!==0 &&
    (b[i+2]&12)!==12 && (b[i+2]&240)!==240
}

export function container(b,mime) {
  check(Buffer.isBuffer(b) && b.length>=32 && b.length<=4194304)
  switch (mime) {
    case 'image/png': check(png(b)); return 'photo'
    case 'image/jpeg': check(jpeg(b)); return 'photo'
    case 'image/webp': check(webp(b)); return 'photo'
    case 'audio/wav': check(wave(b)); break
    case 'audio/webm': check(tag(b,'\x1aE\xdf\xa3') && b.subarray(0,128).includes('webm') &&
      (has(b,'A_OPUS') || has(b,'A_VORBIS')) && !has(b,'V_VP')); break
    case 'audio/ogg': check(tag(b,'OggS') && (has(b,'OpusHead') || has(b,'vorbis')) && !has(b,'theora')); break
    case 'audio/mp4': check(tag(b,'ftyp',4) && has(b,'mdat') && has(b,'soun') && !has(b,'vide')); break
    case 'audio/mpeg': check(mp3(b)); break
    default: check(false)
  }
  return 'audio'
}
