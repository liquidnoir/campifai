// Henter købspakken (musik, partitur og ordrebekræftelse) og samler den i én zip i browseren.
import { crc32, storeZip } from './storeZip'
import { safeFileNamePart } from './zipDownload'
import { localTitle } from './tenth'

// Henter en fil og regner CRC ud undervejs. Stykkerne lægges i Blobs, så browseren kan holde dem uden for arbejdshukommelsen.
async function fetchWithProgress(url, onBytes) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  if (!res.body) {
    const blob = await res.blob()
    onBytes(blob.size)
    return { blob, crc: crc32(new Uint8Array(await blob.arrayBuffer())) }
  }
  const reader = res.body.getReader()
  const blobs = []
  let chunks = []
  let buffered = 0
  let crc = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    crc = crc32(value, crc)
    chunks.push(value)
    buffered += value.length
    onBytes(value.length)
    if (buffered >= 8 * 1024 * 1024) {
      blobs.push(new Blob(chunks))
      chunks = []
      buffered = 0
    }
  }
  return { blob: new Blob([...blobs, ...chunks]), crc }
}

// onProgress(megabytes) kaldes undervejs
export async function downloadClassicalPackage(supabase, { release, format, lang, onProgress }) {
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  const res = await fetch('/api/classical/package', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ releaseId: release.id, format, lang }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || !body.files) throw new Error(body.error || `HTTP ${res.status}`)

  const entries = []
  let bytes = 0
  for (const file of body.files) {
    const got = await fetchWithProgress(file.url, (n) => {
      bytes += n
      onProgress?.(bytes / 1024 / 1024)
    })
    entries.push({ name: file.name, ...got })
  }
  if (body.confirmation) {
    const text = new TextEncoder().encode(`\ufeff${body.confirmation}`)
    entries.push({ name: lang === 'da' ? 'Ordrebekraeftelse.txt' : 'Order confirmation.txt', blob: new Blob([text]), crc: crc32(text) })
  }

  const out = storeZip(entries)
  const url = URL.createObjectURL(out)
  const a = document.createElement('a')
  a.href = url
  a.download = `${safeFileNamePart(localTitle(release.title, lang))}.zip`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return body.files.length
}
