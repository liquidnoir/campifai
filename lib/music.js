// Musikfiler ligger i Cloudflare R2 (ingen afgift for udgående trafik). Databasen, login og billeder ligger stadig i Supabase.
// Klient-side: faste afspilningsadresser, upload og sletning via serverruterne /api/music/sign og /api/music/remove.

export const MUSIC_BASE = (process.env.NEXT_PUBLIC_MUSIC_BASE || 'https://pub-47135dbab5214038a23da16c4921f2d5.r2.dev').replace(/\/+$/, '')

export const MUSIC_CACHE_CONTROL = 'public, max-age=31536000, immutable'

// Fast adresse til en lydfil. Stien er den samme som i kolonnen tracks.audio_path.
export function musicUrl(path) {
  if (!path) return null
  return `${MUSIC_BASE}/${String(path).split('/').map(encodeURIComponent).join('/')}`
}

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

// Samme form som supabase.storage.from('tracks').upload(path, file): returnerer { error }
export async function uploadMusic(supabase, path, file) {
  const signed = await post(supabase, '/api/music/sign', { path })
  if (signed.error) return { error: signed.error }
  let res
  try {
    res = await fetch(signed.data.url, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream', 'Cache-Control': MUSIC_CACHE_CONTROL },
      body: file,
    })
  } catch {
    return { error: new Error('Uploaden blev afbrudt.') }
  }
  if (!res.ok) return { error: new Error(res.status === 413 ? 'The object exceeded the maximum allowed size' : `Upload fejlede (${res.status})`) }
  return { error: null }
}

// Samme form som supabase.storage.from('tracks').remove(paths): returnerer { error }
export async function removeMusic(supabase, paths) {
  const list = (paths || []).filter(Boolean)
  if (list.length === 0) return { error: null }
  const r = await post(supabase, '/api/music/remove', { paths: list })
  return { error: r.error || null }
}

// Sletter alle lydfiler i en brugers mappe (bruges ved sletning af en konto)
export async function removeMusicFolder(supabase, folder) {
  const r = await post(supabase, '/api/music/remove', { folder })
  return { error: r.error || null, data: r.data || null }
}
