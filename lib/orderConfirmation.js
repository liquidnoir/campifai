// Ordrebekræftelsen, der lægges i købspakken. Den indeholder det, forbrugeraftaleloven kræver bekræftet
// på et varigt medium: hvad der er købt, prisen, hvem sælgeren er, og at fortrydelsesretten er bortfaldet.
import { SITE, operatorBlock } from './siteInfo'
import { formatAmount, formatDateTime } from './purchasesFormat'

const TEXT = {
  da: {
    title: 'ORDREBEKRÆFTELSE', ref: 'Ordrenummer', date: 'Købt', item: 'Vare', price: 'Betalt', incl: 'inkl. eventuel moms',
    buyer: 'Køber', seller: 'Sælger', contact: 'Kontakt', files: 'Leveret som download',
    waiver: 'FORTRYDELSESRET',
    waiverText: (at) => `Du gav ${at ? `den ${at} ` : ''}udtrykkeligt samtykke til, at leveringen af det digitale indhold begyndte med det samme, og anerkendte, at du dermed mistede din lovbestemte fortrydelsesret. Leveringen begyndte, da betalingen var gennemført.`,
    noWaiver: 'Vi kunne ikke hente tidspunktet for dit samtykke, da denne fil blev lavet. Skriv til os, hvis du vil have det bekræftet.',
    link: 'Købet er sket gennem Link fra Stripe, som står for betaling, moms og kvittering. Link giver købere i EU og Storbritannien 14 dages returret. Kontakt Link, og skriv "cooling off period": https://support.link.com/topics/sold-through-link',
    defects: 'FEJL OG KLAGER',
    defectsText: 'Er der fejl ved filerne, har du rettigheder efter købelovens regler i to år fra leveringen. Skriv til os først. Klagemuligheder og alle vilkår står her:',
  },
  en: {
    title: 'ORDER CONFIRMATION', ref: 'Order number', date: 'Bought', item: 'Item', price: 'Paid', incl: 'including any VAT',
    buyer: 'Buyer', seller: 'Seller', contact: 'Contact', files: 'Delivered as a download',
    waiver: 'RIGHT OF WITHDRAWAL',
    waiverText: (at) => `${at ? `On ${at} you` : 'You'} gave your express consent to delivery of the digital content starting immediately and acknowledged that you thereby lost your statutory right of withdrawal. Delivery began when the payment was completed.`,
    noWaiver: 'We could not fetch the time of your consent when this file was made. Write to us if you want it confirmed.',
    link: 'You bought through Link by Stripe, which handles payment, tax and the receipt. Link gives buyers in the EU and the UK 14 days to return the purchase. Contact Link and write "cooling off period": https://support.link.com/topics/sold-through-link',
    defects: 'FAULTS AND COMPLAINTS',
    defectsText: 'If there is a fault in the files, you have rights under the Danish Sale of Goods Act for two years from delivery. Write to us first. How to complain, and all terms:',
  },
}

export function orderConfirmation({ payment, consentAt, release, files, email, lang }) {
  const x = TEXT[lang]
  const lines = [
    x.title, '',
    `${x.ref}: ${payment.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`,
    `${x.date}: ${formatDateTime(payment.created_at, lang)}`,
    `${x.item}: ${release.title}`,
    `${x.price}: ${formatAmount(payment.amount_cents, lang)} ${String(payment.currency).toUpperCase()} (${x.incl})`,
    `${x.buyer}: ${email || ''}`,
    `${x.seller}: ${operatorBlock()}`,
    `${x.contact}: ${SITE.email}`, '',
    `${x.files}:`, ...files.map((f) => `- ${f.name}`), '',
    x.waiver, consentAt ? x.waiverText(formatDateTime(consentAt, lang)) : x.noWaiver, x.link, '',
    x.defects, `${x.defectsText} ${SITE.siteUrl}/terms`, '',
  ]
  return lines.join('\r\n')
}
