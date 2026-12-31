// Salg med Stripe Managed Payments: Stripe (over for køberen "Link") er "merchant of record" og beregner, opkræver og
// afregner moms/salgsskat i købers land. Det gælder kun direkte salg, ikke en markedsplads, og derfor kun Claudehoven.
// Hovedsiden har andre publishers, så dér er betalt salg lukket i koden, uanset kontakten i admin,
// indtil momsen er løst for dem.
import { IS_CLASSICAL } from './site'

export const SALES_OPEN = IS_CLASSICAL

// Stripes varekategori: musik, der downloades og beholdes. Skal være en kategori, Managed Payments godkender.
export const MUSIC_TAX_CODE = 'txcd_10401100'

// Lande, hvor Managed Payments overtager momspligten ved salg fra Danmark. Andre steder ville den være vores egen,
// så dér sælger vi ikke. Kilde: docs.stripe.com/payments/managed-payments/tax-compliance (hentet 31-12-2026).
const COUNTRIES = new Set((
  'AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK ' + // EU
  'AL BY CH GB GI IS LI MD NO RS UA ' +
  'CA US BB BM KY MX VG ' +
  'AM AU AZ BN GE HK ID IL IN JP KG KR KW KZ LA MO MY NP NZ PH QA SA SG TH TJ TR TW VN ' +
  'CM EG GH KE NG UG ZA ZM ZW'
).split(' '))

// country er landekoden, Vercel sætter ud fra købers IP-adresse. Mangler den (fx lokalt), afviser vi ikke.
export function canSellTo(country) {
  return !country || COUNTRIES.has(String(country).toUpperCase())
}

// Varer, der er oprettet i Stripe (udgivelse → produkt-id). Andre udgivelser oprettes som vare ved købet.
export const STRIPE_PRODUCTS = { '3fad5ccd-7aa5-486c-9f41-bda43d2097c6': 'prod_VuY7xQx0aMKBZ3' }
