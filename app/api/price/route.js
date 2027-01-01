import Stripe from 'stripe'
import { STRIPE_PRODUCTS } from '../../../lib/managedSales'
import { stripePrice } from '../../../lib/stripePrice'

export const dynamic = 'force-dynamic'

export async function GET(req) {
  const params = new URL(req.url).searchParams
  const productId = STRIPE_PRODUCTS[params.get('releaseId')]
  if (!productId || !process.env.STRIPE_SECRET_KEY) return Response.json({ error: 'not_found' }, { status: 404 })
  try {
    const price = await stripePrice(new Stripe(process.env.STRIPE_SECRET_KEY), productId, params.get('lang'))
    return Response.json(price, { headers: { 'Cache-Control': 'public, s-maxage=60' } })
  } catch (err) {
    console.error('price: kunne ikke hente prisen fra Stripe', err)
    return Response.json({ error: 'unavailable' }, { status: 502 })
  }
}
