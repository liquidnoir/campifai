import { getAdminClient, getUserFromRequest } from '../../../../lib/serverSupabase'
import { presignPut, r2Config } from '../../../../lib/serverR2'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CACHE_CONTROL = 'public, max-age=31536000, immutable'
const json = (body, status = 200) => Response.json(body, { status })

// Giver en indlogget udgiver et midlertidigt upload-link til R2. Samme regel som før i Supabase:
// kun i egen mappe (første del af stien er brugerens id), og kun for publishers og admins.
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
  const path = body?.path
  if (typeof path !== 'string' || path.length > 300 || path.includes('..') || path.startsWith('/')) return json({ error: 'bad_request' }, 400)
  const parts = path.split('/')
  if (parts.length !== 2 || parts[0] !== user.id || !parts[1]) return json({ error: 'forbidden' }, 403)

  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!profile || !['publisher', 'admin'].includes(profile.role)) return json({ error: 'forbidden' }, 403)

  return json({ url: presignPut(cfg, path, CACHE_CONTROL) })
}
