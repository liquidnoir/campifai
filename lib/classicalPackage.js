// Henter købspakken (musik, partitur og ordrebekræftelse) og samler den i én zip i browseren.
import JSZip from 'jszip'
import { safeFileNamePart } from './zipDownload'
import { localTitle } from './tenth'

async function fetchWithProgress(url, onBytes) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  if (!res.body) return res.blob()
  const reader = res.body.getReader()
  const chunks = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    onBytes(value.length)
  }
  return new Blob(chunks)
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

  const zip = new JSZip()
  let bytes = 0
  for (const file of body.files) {
    const blob = await fetchWithProgress(file.url, (n) => {
      bytes += n
      onProgress?.(bytes / 1024 / 1024)
    })
    zip.file(file.name, blob)
  }
  if (body.confirmation) zip.file(lang === 'da' ? 'Ordrebekraeftelse.txt' : 'Order confirmation.txt', `\ufeff${body.confirmation}`)

  // Musik og PDF er allerede pakket, så zip'en gemmer dem uden at komprimere igen
  const out = await zip.generateAsync({ type: 'blob', compression: 'STORE' })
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
