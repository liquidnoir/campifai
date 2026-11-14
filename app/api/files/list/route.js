import { BUCKETS, preflight, reply, requireAdmin } from '../../../../lib/filesApi'
import { listObjects } from '../../../../lib/serverR2'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const OPTIONS = (req) => preflight(req)

// Liste over filer til festivalens oprydningsværktøj. Body: { bucket: 'models'|'crowd'|'puppet'|'tracks' }
// Svar: { files: [{ name, size, created }] } hvor name er stien uden spand-præfiks.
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
  if (![...BUCKETS, 'tracks'].includes(bucket)) return reply(req, { error: 'bad_request' }, 400)
  try {
    const rows = await listObjects(a.cfg, bucket === 'tracks' ? '' : `${bucket}/`)
    const files = rows
      .filter((r) => (bucket === 'tracks' ? !BUCKETS.some((b) => r.key.startsWith(`${b}/`)) : true))
      .map((r) => ({ name: bucket === 'tracks' ? r.key : r.key.slice(bucket.length + 1), size: r.size, created: r.modified.slice(0, 10) }))
    return reply(req, { files })
  } catch (err) {
    console.error('files list', err)
    return reply(req, { error: 'list_failed' }, 502)
  }
}
