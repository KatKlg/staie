const BAR_COUNT = 40

function normalize(peaks) {
  const maxPeak = Math.max(...peaks, 0.01)
  return peaks.map((p) => Math.max(0.12, Math.round((p / maxPeak) * 100) / 100))
}

// Decodes an audio blob/file into normalized amplitude peaks for waveform
// rendering. Returns { peaks, duration } or null when decoding fails.
export async function computePeaks(blob) {
  try {
    const arr = await blob.arrayBuffer()
    const AC = window.AudioContext || window.webkitAudioContext
    const ctx = new AC()
    try {
      const buf = await ctx.decodeAudioData(arr)
      const data = buf.getChannelData(0)
      const block = Math.max(1, Math.floor(data.length / BAR_COUNT))
      const peaks = []
      for (let i = 0; i < BAR_COUNT; i++) {
        let max = 0
        const start = i * block
        for (let j = 0; j < block; j += 64) {
          const v = Math.abs(data[start + j] || 0)
          if (v > max) max = v
        }
        peaks.push(max)
      }
      return { peaks: normalize(peaks), duration: buf.duration }
    } finally {
      ctx.close?.()
    }
  } catch {
    return null
  }
}

export function fallbackPeaks(seed) {
  let hash = 0
  const s = String(seed)
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0
  return Array.from({ length: BAR_COUNT }, (_, i) =>
    Math.max(0.15, 0.35 + 0.55 * Math.abs(Math.sin(i * 1.7 + hash)))
  )
}

export { BAR_COUNT }
