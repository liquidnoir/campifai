// MP3-hjælpere i browseren: aflæser en MP3-fils længde og klipper et preview-klip ud (de første sekunder),
// uden at afkode lyden. Et MP3-klip er bare en række frames, så et stykke fra starten er selv en gyldig MP3-fil.
// Bruges til klassiske numre: hele filen ligger privat, og det offentlige preview laves automatisk ved upload.

const BITRATES_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
const BITRATES_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }

export const PREVIEW_SECONDS = 90

// Læser en frame-header (Layer III) på position i. Returnerer null, hvis det ikke er en gyldig header.
export function parseFrameHeader(b, i) {
  if (i + 4 > b.length) return null
  if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return null
  const version = (b[i + 1] >> 3) & 3 // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5, 1 = reserveret
  const layer = (b[i + 1] >> 1) & 3 // 1 = Layer III
  if (version === 1 || layer !== 1) return null
  const bitrateIndex = (b[i + 2] >> 4) & 15
  const rateIndex = (b[i + 2] >> 2) & 3
  if (bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) return null
  const v1 = version === 3
  const bitrate = (v1 ? BITRATES_V1 : BITRATES_V2)[bitrateIndex]
  const sampleRate = RATES[version][rateIndex]
  const padding = (b[i + 2] >> 1) & 1
  const samples = v1 ? 1152 : 576
  const length = Math.floor(((v1 ? 144000 : 72000) * bitrate) / sampleRate) + padding
  const mono = ((b[i + 3] >> 6) & 3) === 3
  const crc = (b[i + 1] & 1) === 0
  return { version, v1, bitrate, sampleRate, samples, length, mono, crc }
}

// Længden af et ID3v2-mærke i starten af filen (0, hvis der ikke er noget)
export function id3v2Size(b) {
  if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return 0
  const size = ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f)
  return 10 + size + (b[5] & 0x10 ? 10 : 0)
}

// Finder første rigtige frame fra position start (kræver at næste frame også passer, så en tilfældig 0xFF ikke narrer)
export function findFirstFrame(b, start = 0) {
  for (let i = start; i + 4 <= b.length; i++) {
    if (b[i] !== 0xff) continue
    const h = parseFrameHeader(b, i)
    if (!h) continue
    const next = i + h.length
    if (next + 4 > b.length) return { offset: i, header: h } // sidste frame i bufferen
    if (parseFrameHeader(b, next)) return { offset: i, header: h }
  }
  return null
}

// Xing/Info-framen (antal frames for VBR-filer) ligger i den første frame og er ikke lyd
export function readXing(b, offset, h) {
  const side = h.v1 ? (h.mono ? 17 : 32) : h.mono ? 9 : 17
  const at = offset + 4 + (h.crc ? 2 : 0) + side
  if (at + 12 > b.length) return null
  const tag = String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3])
  if (tag !== 'Xing' && tag !== 'Info') return null
  const flags = (b[at + 4] << 24) | (b[at + 5] << 16) | (b[at + 6] << 8) | b[at + 7]
  const frames = flags & 1 ? ((b[at + 8] << 24) | (b[at + 9] << 16) | (b[at + 10] << 8) | b[at + 11]) >>> 0 : 0
  return { frames }
}

// Går frames igennem fra offset og lægger sekunder sammen, til maxSeconds er nået eller bufferen slutter.
// Returnerer { end, seconds, frames, bitrates: Set }
export function walkFrames(b, offset, maxSeconds = Infinity) {
  let pos = offset
  let seconds = 0
  let frames = 0
  const bitrates = new Set()
  while (pos + 4 <= b.length && seconds < maxSeconds) {
    const h = parseFrameHeader(b, pos)
    if (!h) break
    if (pos + h.length > b.length) break
    seconds += h.samples / h.sampleRate
    frames++
    bitrates.add(h.bitrate)
    pos += h.length
  }
  return { end: pos, seconds, frames, bitrates }
}

const HEAD_EXTRA = 6 * 1024 * 1024 // plads til 90 sekunder ved 320 kbit/s (ca. 3,6 MB) med god margen

// Læser en MP3-fil og returnerer { seconds, previewBlob, previewSeconds }.
// Kaster Error('notMp3'), hvis der ikke findes MP3-frames.
export async function analyseMp3(file, previewSeconds = PREVIEW_SECONDS) {
  const first = new Uint8Array(await file.slice(0, 16 * 1024).arrayBuffer())
  const tagSize = id3v2Size(first)
  const head = new Uint8Array(await file.slice(0, tagSize + HEAD_EXTRA).arrayBuffer())
  const found = findFirstFrame(head, tagSize)
  if (!found) throw new Error('notMp3')
  const { header: h } = found
  let audioStart = found.offset
  const xing = readXing(head, found.offset, h)
  if (xing) audioStart = found.offset + h.length

  // Samlet længde
  let seconds
  if (xing && xing.frames > 0) {
    seconds = (xing.frames * h.samples) / h.sampleRate
  } else {
    const probe = walkFrames(head, audioStart, 30)
    if (probe.bitrates.size <= 1) {
      // Fast bitrate: længden følger af filstørrelsen
      seconds = ((file.size - audioStart) * 8) / (h.bitrate * 1000)
    } else {
      // Variabel bitrate uden Xing-tal: gennemgå hele filen
      const all = new Uint8Array(await file.arrayBuffer())
      seconds = walkFrames(all, audioStart).seconds
    }
  }

  const clip = walkFrames(head, audioStart, previewSeconds)
  if (clip.frames === 0) throw new Error('notMp3')
  const previewBlob = new Blob([head.slice(audioStart, clip.end)], { type: 'audio/mpeg' })
  return { seconds, previewBlob, previewSeconds: Math.min(clip.seconds, seconds) }
}
