import { BUCKETS, goodPath, preflight, reply, requireAdmin } from '../../../../lib/filesApi'
import { deleteObject } from '../../../../lib/serverR2'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const OPTIONS = (req) => preflight(req)

// Sletter filer i R2. Body: { bucket: 'models'|'crowd'|'puppet'|'tracks', paths: [...] }
// 'tracks' er musikken (nøgler uden præfiks); de andre ligger under "<bucket>/".
export async function POST(req) {
  const a = await requireAdmin(req)
  if (a.error) return a.error
  let body
  try {
    body = await req.json()
  } catch {
    return reply(req, { error: 'bad_request' }, 400)
  }
  const bucket = body?.bucket
  if (![...BUCKETS, 'tracks'].includes(bucket) || !Array.isArray(body?.paths) || body.paths.length > 200 || !body.paths.every(goodPath)) {
    return reply(req, { error: 'bad_request' }, 400)
  }
  const keys = body.paths.map((p) => (bucket === 'tracks' ? p : `${bucket}/${p}`))
  if (bucket === 'tracks' && keys.some((k) => BUCKETS.some((b) => k.startsWith(`${b}/`)))) return reply(req, { error: 'bad_request' }, 400)
  const removed = []
  for (const [i, key] of keys.entries()) {
    try {
      await deleteObject(a.cfg, key)
      removed.push(body.paths[i])
    } catch (err) {
      console.error('files remove: kunne ikke slette', key, err)
      return reply(req, { error: 'delete_failed', removed }, 502)
    }
  }
  return reply(req, { removed })
}
