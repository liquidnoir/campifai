import { BUCKETS, goodPath, preflight, reply, requireAdmin } from '../../../../lib/filesApi'
import { presignPut } from '../../../../lib/serverR2'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CACHE_CONTROL = 'public, max-age=31536000, immutable'

export const OPTIONS = (req) => preflight(req)

// Upload-link til R2 for festivalens admin. Body: { bucket: 'models'|'crowd'|'puppet', path }
export async function POST(req) {
  const a = await requireAdmin(req)
  if (a.error) return a.error
  let body
  try {
    body = await req.json()
  } catch {
    return reply(req, { error: 'bad_request' }, 400)
  }
  if (!BUCKETS.includes(body?.bucket) || !goodPath(body?.path)) return reply(req, { error: 'bad_request' }, 400)
  const key = `${body.bucket}/${body.path}`
  return reply(req, { url: presignPut(a.cfg, key, CACHE_CONTROL), cacheControl: CACHE_CONTROL })
}
