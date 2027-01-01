import Stripe from 'stripe'
import { getAdminClient, getUserFromRequest } from '../../../../lib/serverSupabase'
import { presignGet, r2Config } from '../../../../lib/serverR2'
import { userCanDownload } from '../../../../lib/serverAccess'
import { musicUrl } from '../../../../lib/music'
import { orderConfirmation } from '../../../../lib/orderConfirmation'
import { localTitle } from '../../../../lib/tenth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// Filnavne uden tegn, som styresystemer eller HTTP-headere ikke kan lide
const clean = (s) => String(s || '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80) || 'file'

// Købspakken: musikken, partituret (PDF) og ordrebekræftelsen. Kun for dem, der har købt (eller ejer) udgivelsen.
// Body: { releaseId, format: 'mp3' | 'wav', lang }. Svar: { files: [{ name, url }], confirmation }
// Linkene til de private filer virker i én time.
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
  const { releaseId, format } = body || {}
  if (!UUID.test(releaseId || '') || !['mp3', 'wav'].includes(format)) return json({ error: 'bad_request' }, 400)
  const lang = body.lang === 'da' ? 'da' : 'en'

  const { data: release } = await admin
    .from('releases').select('id, title, publisher_id, is_classical, score_pdf_path').eq('id', releaseId).maybeSingle()
  if (!release?.is_classical) return json({ error: 'not_found' }, 404)
  if (!(await userCanDownload(admin, user.id, release))) return json({ error: 'forbidden' }, 403)

  const { data: tracks } = await admin
    .from('tracks').select('title, audio_path, full_mp3_path, full_wav_path, score_pdf_path')
    .eq('release_id', releaseId).order('position', { ascending: true }).order('created_at', { ascending: true })

  const files = []
  for (const [i, tr] of (tracks || []).entries()) {
    const base = `${String(i + 1).padStart(2, '0')} - ${clean(localTitle(tr.title, lang))}`
    const full = (format === 'wav' && tr.full_wav_path) || tr.full_mp3_path || tr.full_wav_path
    if (full) {
      const name = `${base}.${full.split('.').pop()}`
      files.push({ name, url: presignGet(cfg, full, name) })
    } else if (tr.audio_path) {
      // Numre fra før de private filer: den offentlige fil er hele nummeret
      files.push({ name: `${base}.${tr.audio_path.split('.').pop()}`, url: musicUrl(tr.audio_path) })
    }
  }
  if (files.length === 0) return json({ error: 'no_files' }, 409)
  // Udgivelsens partitur hører til det første nummer uden eget partitur; andre versioner har deres eget
  const main = tracks.find((tr) => !tr.score_pdf_path)
  const scores = [
    ...(release.score_pdf_path ? [[main?.title || release.title, release.score_pdf_path]] : []),
    ...tracks.filter((tr) => tr.score_pdf_path).map((tr) => [tr.title, tr.score_pdf_path]),
  ]
  for (const [title, path] of scores) {
    const name = `${clean(localTitle(title, lang))} - score.pdf`
    files.push({ name, url: presignGet(cfg, path, name) })
  }

  // Bekræftelsen af købet og af, at fortrydelsesretten er bortfaldet, følger med, så køberen har den hos sig selv
  let confirmation = null
  const { data: payment } = await admin
    .from('payments').select('id, amount_cents, currency, stripe_session_id, created_at')
    .eq('user_id', user.id).eq('release_id', releaseId).order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (payment) {
    let consentAt = null
    try {
      const session = await new Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(payment.stripe_session_id)
      consentAt = session.metadata?.withdrawal_waiver_at || null
    } catch (err) {
      console.error('package: kunne ikke hente samtykket hos Stripe', err)
    }
    confirmation = orderConfirmation({ payment, consentAt, release: { ...release, title: localTitle(release.title, lang) }, files, email: user.email, lang })
  }
  return json({ files, confirmation })
}
