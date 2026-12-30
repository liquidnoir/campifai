// Upload af klassiske satser: vælges MP3- og WAV-filer samlet, hører en MP3 og en WAV med samme filnavn
// (uden endelse) til den samme sats. En sats skal have en MP3 (den bruges til preview og download); WAV er valgfri.
import { fileKey, naturalCompare, titleFromFileName } from './bulkUpload'

const EXT = /\.(mp3|wav)$/i
const baseName = (name) => String(name || '').replace(EXT, '').trim().toLowerCase()

// Returnerer { items: [{ key, title, mp3, wav }], rejected: [{ file, reason }] }
// reason: "duplicate" | "notAudio" | "empty" | "tooBig" | "limit"
export function planClassicalSelection({ files, slots, maxBytes, seenKeys = new Set() }) {
  const sorted = [...files].sort((a, b) => naturalCompare(a.name, b.name))
  const seen = new Set(seenKeys)
  const rejected = []
  const groups = new Map() // basisnavn -> { mp3, wav, title }
  for (const file of sorted) {
    const key = fileKey(file)
    const ext = (EXT.exec(file.name || '') || [])[1]?.toLowerCase()
    if (seen.has(key)) {
      rejected.push({ file, reason: 'duplicate' })
    } else if (!ext) {
      rejected.push({ file, reason: 'notAudio' })
    } else if (file.size === 0) {
      rejected.push({ file, reason: 'empty' })
    } else if (file.size > maxBytes) {
      rejected.push({ file, reason: 'tooBig' })
    } else {
      const base = baseName(file.name)
      const group = groups.get(base) || { title: titleFromFileName(file.name), mp3: null, wav: null }
      if (group[ext]) {
        rejected.push({ file, reason: 'duplicate' })
      } else {
        group[ext] = file
        groups.set(base, group)
        seen.add(key)
      }
    }
  }
  const items = []
  for (const group of groups.values()) {
    if (items.length >= slots) {
      for (const f of [group.mp3, group.wav]) if (f) rejected.push({ file: f, reason: 'limit' })
    } else {
      items.push({ key: fileKey(group.mp3 || group.wav), title: group.title, mp3: group.mp3, wav: group.wav })
    }
  }
  return { items, rejected }
}
