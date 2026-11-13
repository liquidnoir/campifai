import { getAdminClient, getUserFromRequest } from '../../../../lib/serverSupabase'
import { deleteObject, listKeys, r2Config } from '../../../../lib/serverR2'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const json = (body, status = 200) => Response.json(body, { status })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Sletter lydfiler i R2. Brugere må kun slette i egen mappe; admins må slette alle (som reglerne var i Supabase).
// Body: { paths: [...] } eller { folder: "<bruger-id>" } (alle filer i en brugers mappe).
export async function POST(req) {
  const cfg = r2Config()
  if (!cfg) return json({ error: 'not_configured' }, 500)

  let admin
  try {
    admin = getAdminClient()
  } catch {
    return json({ error: 'not_configured' }, 500)
  }
  const user = await getUserFromRequest(admin, req)
  if (!user) return json({ error: 'unauthorized' }, 401)

  let body
  try {
    body = await req.json()
  } catch {
    return json({ error: 'bad_request' }, 400)
  }

  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const isAdmin = profile?.role === 'admin'
  const mayTouch = (key) => isAdmin || key.startsWith(`${user.id}/`)

  let keys = []
  if (typeof body?.folder === 'string') {
    if (!UUID.test(body.folder)) return json({ error: 'bad_request' }, 400)
    if (!isAdmin && body.folder !== user.id) return json({ error: 'forbidden' }, 403)
    try {
      keys = await listKeys(cfg, `${body.folder}/`)
    } catch (err) {
      console.error('music remove: kunne ikke liste mappe', err)
      return json({ error: 'list_failed' }, 502)
    }
  } else if (Array.isArray(body?.paths)) {
    keys = body.paths.filter((p) => typeof p === 'string' && p && p.length <= 300 && !p.includes('..') && !p.startsWith('/'))
    if (keys.length > 500) return json({ error: 'bad_request' }, 400)
    if (keys.some((k) => !mayTouch(k))) return json({ error: 'forbidden' }, 403)
  } else {
    return json({ error: 'bad_request' }, 400)
  }

  let removed = 0
  for (const key of keys) {
    try {
      await deleteObject(cfg, key)
      removed++
    } catch (err) {
      console.error('music remove: kunne ikke slette', key, err)
      return json({ error: 'delete_failed', removed }, 502)
    }
  }
  return json({ removed, more: body?.folder && keys.length >= 1000 ? true : false })
}
