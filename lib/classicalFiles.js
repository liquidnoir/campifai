// Klassiske numre: hele filen (WAV og/eller MP3) ligger i en PRIVAT R2-spand og kan aldrig hentes uden et signeret link.
// Det offentlige er et 90 sekunders preview-klip (MP3), som laves i browseren ved upload og lægges i den offentlige spand.
// Nummerets audio_path peger på preview-klippet, så den almindelige afspiller kun spiller preview.
import { uploadMusic, removeMusic } from './music'
import { analyseMp3 } from './mp3'

export const FULL_CACHE_CONTROL = 'private, no-store'
const CONTENT_TYPES = { wav: 'audio/wav', mp3: 'audio/mpeg', pdf: 'application/pdf' }

async function authHeader(supabase) {
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  return token ? { Authorization: `Bearer ${token}` } : null
}

async function post(supabase, url, body) {
  const auth = await authHeader(supabase)
  if (!auth) return { error: new Error('Du er ikke logget ind.') }
  let res
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify(body) })
  } catch {
    return { error: new Error('Kunne ikke nå serveren.') }
  }
  let json = null
  try { json = await res.json() } catch { /* tomt svar */ }
  if (!res.ok) return { error: new Error(json?.error === 'not_configured' ? 'Musiklageret er ikke sat op endnu.' : json?.error || `Fejl ${res.status}`) }
  return { data: json }
}

// Er filen en WAV (RIFF/WAVE) eller en MP3-lignende fil? Returnerer en fejlkode eller null.
// Koder: "empty" | "tooBig" | "notWav" | "notMp3Name" | "notPdf"
export async function checkClassicalFile(kind, file, maxBytes) {
  if (!file || file.size === 0) return 'empty'
  if (file.size > maxBytes) return 'tooBig'
  const name = String(file.name || '')
  if (kind === 'wav') {
    if (!/\.wav$/i.test(name)) return 'notWav'
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const text = (a, b) => String.fromCharCode(...head.slice(a, b))
    // RIFF (almindelig), RF64 (over 4 GB) eller RIFX
    if (!/^(RIFF|RF64|RIFX)$/.test(text(0, 4)) || text(8, 12) !== 'WAVE') return 'notWav'
  } else if (kind === 'pdf') {
    const head = new Uint8Array(await file.slice(0, 5).arrayBuffer())
    if (String.fromCharCode(...head) !== '%PDF-') return 'notPdf'
  } else if (!/\.mp3$/i.test(name)) {
    return 'notMp3Name'
  }
  return null
}

// Uploader én fuld fil til den private spand med fremdrift. Returnerer { key } eller { error }.
export async function uploadFull(supabase, kind, file, onProgress) {
  const signed = await post(supabase, '/api/classical/sign', { kind, size: file.size })
  if (signed.error) return { error: signed.error }
  const { url, key, cacheControl } = signed.data
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.setRequestHeader('Cache-Control', cacheControl || FULL_CACHE_CONTROL)
    xhr.setRequestHeader('Content-Type', CONTENT_TYPES[kind])
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total)
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) onProgress(1)
        resolve({ key })
      } else {
        resolve({ error: new Error(`Upload fejlede (${xhr.status})`) })
      }
    }
    xhr.onerror = () => resolve({ error: new Error('Uploaden blev afbrudt.') })
    xhr.onabort = () => resolve({ error: new Error('Uploaden blev afbrudt.') })
    xhr.send(file)
  })
}

export async function removeFull(supabase, keys) {
  const list = (keys || []).filter(Boolean)
  if (list.length === 0) return { error: null }
  const r = await post(supabase, '/api/classical/remove', { keys: list })
  return { error: r.error || null }
}

// Sletter alle fulde filer i en brugers mappe i den private spand (ved sletning af en konto). Returnerer { error, data: { more } }
export async function removeFullFolder(supabase, folder) {
  const r = await post(supabase, '/api/classical/remove', { folder })
  return { error: r.error || null, data: r.data || null }
}

// Sletter alt, der er uploadet i et mislykket forsøg: [{ bucket: 'public' | 'private', key }]
export async function discardUploads(supabase, uploaded) {
  const pub = uploaded.filter((u) => u.bucket === 'public').map((u) => u.key)
  const priv = uploaded.filter((u) => u.bucket === 'private').map((u) => u.key)
  if (pub.length) await removeMusic(supabase, pub)
  if (priv.length) await removeFull(supabase, priv)
}

// Uploader det, der er valgt til et nummer: MP3 (laver preview og aflæser længden) og/eller WAV.
//   onStage(label, fraction): label er "preview" | "mp3" | "wav", fraction 0..1
// Returnerer { previewPath, mp3Key, wavKey, seconds, uploaded } eller { error, uploaded } (kald så discardUploads).
export async function uploadClassicalFiles(supabase, userId, { mp3, wav, onStage }) {
  const uploaded = []
  const out = { previewPath: null, mp3Key: null, wavKey: null, seconds: null, uploaded }
  const stage = (label, f) => { if (onStage) onStage(label, f) }
  try {
    if (mp3) {
      stage('preview', 0)
      let analysed
      try {
        analysed = await analyseMp3(mp3)
      } catch {
        return { error: new Error('notMp3'), uploaded }
      }
      out.seconds = Math.round(analysed.seconds * 100) / 100
      const previewPath = `${userId}/${Date.now()}-preview-${Math.random().toString(36).slice(2, 8)}.mp3`
      const previewFile = new File([analysed.previewBlob], 'preview.mp3', { type: 'audio/mpeg' })
      const p = await uploadMusic(supabase, previewPath, previewFile)
      if (p.error) return { error: p.error, uploaded }
      uploaded.push({ bucket: 'public', key: previewPath })
      out.previewPath = previewPath
      stage('preview', 1)

      const m = await uploadFull(supabase, 'mp3', mp3, (f) => stage('mp3', f))
      if (m.error) return { error: m.error, uploaded }
      uploaded.push({ bucket: 'private', key: m.key })
      out.mp3Key = m.key
    }
    if (wav) {
      const w = await uploadFull(supabase, 'wav', wav, (f) => stage('wav', f))
      if (w.error) return { error: w.error, uploaded }
      uploaded.push({ bucket: 'private', key: w.key })
      out.wavKey = w.key
    }
  } catch (err) {
    return { error: err instanceof Error ? err : new Error(String(err)), uploaded }
  }
  return out
}
