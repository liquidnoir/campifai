// Lille zip-bygger uden komprimering. Filerne bliver liggende som Blob-dele og kopieres ikke rundt i hukommelsen,
// så store WAV-filer også kan pakkes på en telefon. (Zip uden ZIP64: højst 4 GB.)
const TABLE = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

// Løbende CRC-32: start med 0 og giv forrige resultat med til næste stykke
export function crc32(bytes, crc = 0) {
  let c = ~crc
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return ~c >>> 0
}

// Samler little-endian felter: [bytes, værdi]
function record(fields) {
  const out = new Uint8Array(fields.reduce((n, [size]) => n + size, 0))
  const view = new DataView(out.buffer)
  let at = 0
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(at, value, true)
    else view.setUint32(at, value, true)
    at += size
  }
  return out
}

// entries: [{ name, blob, crc }]. Returnerer zip-filen som en Blob.
export function storeZip(entries, now = new Date()) {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  const parts = []
  const central = []
  let offset = 0
  for (const { name, blob, crc } of entries) {
    const n = new TextEncoder().encode(name)
    // Fælles for de to hoveder: UTF-8-navne (0x800), ingen komprimering
    const common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, crc], [4, blob.size], [4, blob.size], [2, n.length], [2, 0]]
    parts.push(record([[4, 0x04034b50], ...common]), n, blob)
    central.push(record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), n)
    offset += 30 + n.length + blob.size
  }
  const size = central.reduce((s, p) => s + p.length, 0)
  const end = record([[4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, size], [4, offset], [2, 0]])
  return new Blob([...parts, ...central, end], { type: 'application/zip' })
}
