// Prisen på en vare, der er oprettet i Stripe. Kun til serveren. Siden viser og opkræver det, Stripe har registreret.
// Varens standardpris gælder for alle. Har varen også en aktiv pris i kroner, bruges den, når siden vises på dansk.
export async function stripePrice(stripe, productId, lang) {
  const product = await stripe.products.retrieve(productId, { expand: ['default_price'] })
  let price = product.default_price
  if (lang === 'da') {
    const { data } = await stripe.prices.list({ product: productId, currency: 'dkk', type: 'one_time', active: true, limit: 1 })
    if (data[0]) price = data[0]
  }
  if (!product.active || !price?.active || !price.unit_amount) throw new Error('Stripe-varen mangler en gyldig pris')
  // Er prisen i Stripe markeret "inklusive moms", er momsen med. Ellers lægges den oveni.
  return { cents: price.unit_amount, currency: price.currency, taxIncluded: price.tax_behavior === 'inclusive' }
}
