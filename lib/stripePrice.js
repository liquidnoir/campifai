// Prisen på en vare, der er oprettet i Stripe. Kun til serveren. Siden viser og opkræver det, Stripe har registreret.
export async function stripePrice(stripe, productId) {
  const product = await stripe.products.retrieve(productId, { expand: ['default_price'] })
  const price = product.default_price
  if (!product.active || !price?.active || price.currency !== 'eur' || !price.unit_amount) throw new Error('Stripe-varen mangler en gyldig pris')
  // Er prisen i Stripe markeret "inklusive moms", er momsen med. Ellers lægges den oveni.
  return { cents: price.unit_amount, taxIncluded: price.tax_behavior === 'inclusive' }
}
