import { getAdminClient, getUserFromRequest } from '../../../../lib/serverSupabase'
import { deleteObject, listKeys, r2Config } from '../../../../lib/serverR2'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const json = (body, status = 200) => Response.json(body, { status })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Sletter fulde klassiske filer i den private spand. Brugere må kun slette i egen mappe; admins må slette alle.
// Body: { keys: [...] } eller { folder: "<bruger-id>" } (alle fulde filer i en brugers mappe, højst 1000 pr. kald).
export async function POST(req) {
  if (process.env.NEXT_PUBLIC_SITE_MODE !== 'classical') return json({ error: 'not_found' }, 404)
  const cfg = r2Config('private')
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

  let keys
  if (typeof body?.folder === 'string') {
    if (!UUID.test(body.folder)) return json({ error: 'bad_request' }, 400)
    if (!isAdmin && body.folder !== user.id) return json({ error: 'forbidden' }, 403)
    try {
      keys = await listKeys(cfg, `${body.folder}/`)
    } catch (err) {
      console.error('classical remove: kunne ikke liste mappe', err)
      return json({ error: 'list_failed' }, 502)
    }
  } else if (Array.isArray(body?.keys)) {
    keys = body.keys.filter((k) => typeof k === 'string' && k && k.length <= 300 && !k.includes('..') && !k.startsWith('/'))
    if (keys.length > 100) return json({ error: 'bad_request' }, 400)
    if (keys.some((k) => !isAdmin && !k.startsWith(`${user.id}/`))) return json({ error: 'forbidden' }, 403)
  } else {
    return json({ error: 'bad_request' }, 400)
  }

  let removed = 0
  for (const key of keys) {
    try {
      await deleteObject(cfg, key)
      removed++
    } catch (err) {
      console.error('classical remove: kunne ikke slette', key, err)
      return json({ error: 'delete_failed', removed }, 502)
    }
  }
  return json({ removed, more: typeof body?.folder === 'string' && keys.length >= 1000 })
}
