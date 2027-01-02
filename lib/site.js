// Samme kode, to sider: hovedsiden og den klassiske side. Hvilken af dem, et build er, afgøres af miljøvariablen
// NEXT_PUBLIC_SITE_MODE (sættes i Vercel). "classical" giver den klassiske side; alt andet er hovedsiden.
// Værdien indbygges ved build, så den klassiske side ikke indeholder hovedsidens sider og omvendt.
export const IS_CLASSICAL = process.env.NEXT_PUBLIC_SITE_MODE === 'classical'

// Den ene udgivelse, som den klassiske forside er en landingsside for (se components/TenthLanding.js).
// Sæt den til '' for at få den almindelige forside med søgning og alle værker tilbage.
export const LANDING_RELEASE_ID = IS_CLASSICAL ? '3fad5ccd-7aa5-486c-9f41-bda43d2097c6' : ''

// Trykker man på køb uden at være logget ind, kommer man til login med ?buy=1 og bagefter tilbage til købet
export const BUY_QUERY = '?buy=1'

// Nøgle til data, der holdes adskilt pr. side (fx playlister)
export const SITE_KEY = IS_CLASSICAL ? 'classical' : 'main'

// Sidens navn i toppen og i fanens titel. Kan ændres i Vercel med NEXT_PUBLIC_SITE_NAME.
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || (IS_CLASSICAL ? 'We Built Other Classical' : 'We Built Other')

// Genren, der gør en udgivelse klassisk (uden forskel på store og små bogstaver)
export const CLASSICAL_GENRE = 'Classical'

// Største fil ved upload af klassiske numre (ukomprimeret WAV af hele symfonier). Liggende i en privat R2-spand.
export const CLASSICAL_MAX_UPLOAD_MB = 500

// Adressen på den klassiske side (bruges kun på hovedsiden, til linket til administrationen dér)
export const CLASSICAL_SITE_URL = 'https://claudehoven.webuiltother.com'

export function isClassicalGenre(genre) {
  return String(genre || '').trim().toLowerCase() === CLASSICAL_GENRE.toLowerCase()
}

// Sider, der findes på den klassiske side. Alt andet (radio, kollektioner, festivalen) lukkes dér.
const CLASSICAL_PATHS = [
  '/', '/release', '/artist', '/work', '/works', '/account', '/dashboard', '/admin',
  '/login', '/signup', '/forgot-password', '/reset-password', '/terms', '/privacy', '/cookies', '/contact', '/about',
]

export function isPathOnClassical(pathname) {
  const path = pathname || '/'
  return CLASSICAL_PATHS.some((p) => (p === '/' ? path === '/' : path === p || path.startsWith(`${p}/`)))
}
