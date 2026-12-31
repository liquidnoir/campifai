import crypto from 'node:crypto'
import { getAdminClient, getUserFromRequest } from '../../../../lib/serverSupabase'
import { presignPut, r2Config } from '../../../../lib/serverR2'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BYTES = 500 * 1024 * 1024
const PRIVATE_CACHE_CONTROL = 'private, no-store'
const json = (body, status = 200) => Response.json(body, { status })

// Giver en indlogget udgiver et midlertidigt upload-link til den PRIVATE R2-spand (klassiske fulde filer: WAV, MP3 og partitur som PDF).
// Filerne ligger i udgiverens egen mappe (<bruger-id>/<tilfældigt id>.wav|mp3|pdf) og kan aldrig hentes uden et signeret link.
// Kun på den klassiske side, og kun for publishers og admins.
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
  const kind = body?.kind
  if (kind !== 'wav' && kind !== 'mp3' && kind !== 'pdf') return json({ error: 'bad_request' }, 400)
  const size = Number(body?.size)
  if (!Number.isFinite(size) || size <= 0) return json({ error: 'bad_request' }, 400)
  if (size > MAX_BYTES) return json({ error: 'too_big' }, 413)

  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!profile || !['publisher', 'admin'].includes(profile.role)) return json({ error: 'forbidden' }, 403)

  const key = `${user.id}/${crypto.randomUUID()}.${kind}`
  return json({ url: presignPut(cfg, key, PRIVATE_CACHE_CONTROL), key, cacheControl: PRIVATE_CACHE_CONTROL })
}
