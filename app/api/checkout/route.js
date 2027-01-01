import Stripe from 'stripe'
import { stripePrice } from '../../../lib/stripePrice'
import { SITE_NAME } from '../../../lib/site'
import { getAdminClient, getUserFromRequest } from '../../../lib/serverSupabase'
import { CURRENCY, parseAmountToCents } from '../../../lib/pricing'
import { translations } from '../../../lib/translations'
import { SITE } from '../../../lib/siteInfo'
import { MUSIC_TAX_CODE, SALES_OPEN, STRIPE_PRODUCTS, canSellTo } from '../../../lib/managedSales'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function json(body, status = 200) {
  return Response.json(body, { status })
}

function getOrigin(req) {
  const origin = req.headers.get('origin')
  if (origin) return origin
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
  const proto = req.headers.get('x-forwarded-proto') || 'https'
  return `${proto}://${host}`
}

function capitalize(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : ''
}

export async function POST(req) {
  if (!process.env.STRIPE_SECRET_KEY) return json({ error: 'not_configured' }, 500)

  let admin
  try {
    admin = getAdminClient()
  } catch (err) {
    console.error('checkout: admin-klient kunne ikke oprettes', err)
    return json({ error: 'not_configured' }, 500)
  }

  const user = await getUserFromRequest(admin, req)
  if (!user) return json({ error: 'unauthorized' }, 401)

  const { data: settings } = await admin
    .from('app_settings')
    .select('purchases_enabled')
    .eq('id', 1)
    .maybeSingle()
  if (!SALES_OPEN || (settings && settings.purchases_enabled === false)) return json({ error: 'purchases_disabled' }, 403)

  let body
  try {
    body = await req.json()
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  const { scope, releaseId, collectionId, amount, consent, lang } = body || {}
  if (scope !== 'release' && scope !== 'collection') return json({ error: 'bad_request' }, 400)

  // Find varen i databasen først, så navn, eksistens og — for en udgivelse — typen
  // (single/ep/album) og publisherens egne priser altid kommer fra os selv, aldrig fra klienten.
  let title
  let path
  let releaseType
  let releaseRow
  if (scope === 'release') {
    const { data } = await admin
      .from('releases')
      .select('id, title, type, price_min_cents, price_suggested_cents, price_max_cents')
      .eq('id', releaseId)
      .maybeSingle()
    if (!data) return json({ error: 'not_found' }, 404)
    title = data.title
    path = `/release/${data.id}`
    releaseType = data.type
    releaseRow = data
  } else {
    const { data } = await admin
      .from('collections')
      .select('id, season, year, title, enabled')
      .eq('id', collectionId)
      .maybeSingle()
    if (!data || !data.enabled) return json({ error: 'not_found' }, 404)
    title = data.title && data.title.trim() ? data.title.trim() : `${capitalize(data.season)} ${data.year}`
    path = `/collections/${data.id}`
  }

  // Beløbet valideres altid på serveren, ud fra udgivelsens egne priser (eller standarden for
  // den ægte type) — klientens tal stoles der ikke på.
  const parsed = parseAmountToCents(amount, scope, releaseType, releaseRow)
  if (!parsed.ok) return json({ error: 'amount_invalid' }, 400)

  // Fortrydelsesret: digitalt indhold leveres straks, og retten bortfalder kun, hvis køberen
  // forud har givet udtrykkeligt samtykke og anerkendt det. Uden samtykke kan der ikke betales.
  // (Gratis oplåsning, 0 EUR, er ikke et køb og kræver intet samtykke.)
  const isPaid = parsed.cents > 0
  if (isPaid && consent !== true) return json({ error: 'consent_required' }, 400)
  // Vi sælger kun, hvor Stripe overtager momsen
  if (isPaid && !canSellTo(req.headers.get('x-vercel-ip-country'))) return json({ error: 'country_unsupported' }, 403)
  const locale = lang === 'da' ? 'da' : 'en'

  const metadata = { user_id: user.id, scope }
  if (isPaid) {
    metadata.withdrawal_waiver_at = new Date().toISOString()
    metadata.terms_version = SITE.legalUpdated
  }
  if (scope === 'release') metadata.release_id = releaseId
  else metadata.collection_id = collectionId

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
    const origin = getOrigin(req)
    // Er varen oprettet i Stripe, kommer beløbet derfra og ikke fra siden. Momsen lægger Stripe oveni.
    const productId = scope === 'release' ? STRIPE_PRODUCTS[releaseId] : null
    const listed = productId ? await stripePrice(stripe, productId, locale) : null
    const unitAmount = listed ? listed.cents : parsed.cents
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: listed ? listed.currency : CURRENCY,
            unit_amount: unitAmount,
            // Varer fra Stripe får momsen lagt oveni, med mindre prisen dér er markeret inklusive moms. Ellers er prisen med moms, og Stripe trækker den ud af beløbet.
            tax_behavior: listed && !listed.taxIncluded ? 'exclusive' : 'inclusive',
            ...(productId ? { product: productId } : { product_data: { name: `${SITE_NAME} — ${title}`, tax_code: MUSIC_TAX_CODE } }),
          },
        },
      ],
      // Tilbage til købsafsnittet, hvor download og kvittering for betalingen står
      success_url: `${origin}${path}?session_id={CHECKOUT_SESSION_ID}${productId ? '#buy' : ''}`,
      cancel_url: `${origin}${path}?canceled=1${productId ? '#buy' : ''}`,
      client_reference_id: user.id,
      customer_email: user.email || undefined,
      locale,
      ...(isPaid
        ? {
            // Stripe er sælger over for skattemyndighederne og sender selv kvittering og faktura. Er Managed Payments ikke
            // slået til på kontoen, afviser Stripe købet, så der kan aldrig sælges uden moms ved en fejl.
            managed_payments: { enabled: true },
            payment_intent_data: {
              description: translations[locale]['purchase.receiptConfirmation']
                .replace('{title}', title)
                .replace('{terms}', `${origin}/terms`),
            },
          }
        : {}),
      metadata,
    })
    return json({ url: session.url })
  } catch (err) {
    console.error('checkout: Stripe afviste oprettelsen af sessionen', err)
    return json({ error: 'stripe_error' }, 502)
  }
}
