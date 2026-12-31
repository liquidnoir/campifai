// KUN til brug i server-kode. Signerer forespørgsler til Cloudflare R2 (S3-kompatibel, AWS Signature V4) uden ekstra pakker.
// Miljøvariabler (sættes i Vercel, aldrig i koden): R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
// Valgfrie: R2_ACCOUNT_ID, R2_BUCKET (offentlig spand), R2_PRIVATE_BUCKET (privat spand til klassiske fulde filer).
import crypto from 'node:crypto'

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest()
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex')
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())

// which = 'public' (standard: den offentlige musikspand) eller 'private' (klassiske fulde filer, kun via signerede links)
export function r2Config(which = 'public') {
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  if (!accessKeyId || !secretAccessKey) return null
  return {
    accessKeyId,
    secretAccessKey,
    accountId: process.env.R2_ACCOUNT_ID || '6b17dd87b85de50ce0e806a34eb0e6a7',
    bucket: which === 'private' ? process.env.R2_PRIVATE_BUCKET || 'claudehoven-private' : process.env.R2_BUCKET || 'festival-music',
  }
}

// Ren funktion, så den kan afprøves mod AWS' egne testeksempler.
export function presignUrl({ method, host, path, region = 'auto', service = 's3', accessKeyId, secretAccessKey, now = new Date(), expires = 900, headers = {}, query = {} }) {
  const amz = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const date = amz.slice(0, 8)
  const scope = `${date}/${region}/${service}/aws4_request`
  const hdrs = { host }
  for (const [k, v] of Object.entries(headers)) hdrs[k.toLowerCase()] = String(v).trim()
  const names = Object.keys(hdrs).sort()
  const signedHeaders = names.join(';')
  const q = {
    ...query,
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${scope}`,
    'X-Amz-Date': amz,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': signedHeaders,
  }
  const canonicalQuery = Object.keys(q).sort().map((k) => `${enc(k)}=${enc(q[k])}`).join('&')
  const canonicalHeaders = names.map((n) => `${n}:${hdrs[n]}\n`).join('')
  const canonicalRequest = [method, path, canonicalQuery, canonicalHeaders, signedHeaders, 'UNSIGNED-PAYLOAD'].join('\n')
  const toSign = ['AWS4-HMAC-SHA256', amz, scope, sha256(canonicalRequest)].join('\n')
  const key = hmac(hmac(hmac(hmac('AWS4' + secretAccessKey, date), region), service), 'aws4_request')
  const signature = hmac(key, toSign).toString('hex')
  return `https://${host}${path}?${canonicalQuery}&X-Amz-Signature=${signature}`
}

function objectPath(cfg, key) {
  return `/${cfg.bucket}/${key.split('/').map(enc).join('/')}`
}

// Link, som browseren kan uploade til med PUT i 15 minutter. Cache-Control skal sendes med præcis denne værdi.
export function presignPut(cfg, key, cacheControl) {
  return presignUrl({
    method: 'PUT', host: `${cfg.accountId}.r2.cloudflarestorage.com`, path: objectPath(cfg, key),
    accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, headers: { 'cache-control': cacheControl },
  })
}

// Midlertidigt link til at hente en privat fil. filename er det navn, filen gemmes under.
export function presignGet(cfg, key, filename, expires = 3600) {
  return presignUrl({
    method: 'GET', host: `${cfg.accountId}.r2.cloudflarestorage.com`, path: objectPath(cfg, key),
    accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, expires,
    query: { 'response-content-disposition': `attachment; filename="${filename}"` },
  })
}

export async function deleteObject(cfg, key) {
  const url = presignUrl({
    method: 'DELETE', host: `${cfg.accountId}.r2.cloudflarestorage.com`, path: objectPath(cfg, key),
    accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, expires: 60,
  })
  const res = await fetch(url, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE ${res.status}`)
}

// Alle nøgler med et givet præfiks (højst 1000 pr. kald)
export async function listKeys(cfg, prefix) {
  const url = presignUrl({
    method: 'GET', host: `${cfg.accountId}.r2.cloudflarestorage.com`, path: `/${cfg.bucket}`,
    accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, expires: 60,
    query: { 'list-type': '2', prefix, 'max-keys': '1000' },
  })
  const res = await fetch(url)
  if (!res.ok) throw new Error(`R2 LIST ${res.status}`)
  const xml = await res.text()
  return [...xml.matchAll(/<Key>([^<]*)<\/Key>/g)].map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'"))
}

// Alle objekter med et givet præfiks, med størrelse og dato (følger sidedeling, højst `limit` stk.)
export async function listObjects(cfg, prefix, limit = 5000) {
  const out = []
  let token = ''
  while (out.length < limit) {
    const query = { 'list-type': '2', prefix, 'max-keys': '1000' }
    if (token) query['continuation-token'] = token
    const url = presignUrl({
      method: 'GET', host: `${cfg.accountId}.r2.cloudflarestorage.com`, path: `/${cfg.bucket}`,
      accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, expires: 60, query,
    })
    const res = await fetch(url)
    if (!res.ok) throw new Error(`R2 LIST ${res.status}`)
    const xml = await res.text()
    const un = (t) => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const key = /<Key>([^<]*)<\/Key>/.exec(m[1])
      const size = /<Size>(\d+)<\/Size>/.exec(m[1])
      const mod = /<LastModified>([^<]*)<\/LastModified>/.exec(m[1])
      if (key) out.push({ key: un(key[1]), size: size ? Number(size[1]) : 0, modified: mod ? mod[1] : '' })
    }
    const next = /<NextContinuationToken>([^<]*)<\/NextContinuationToken>/.exec(xml)
    if (!next || !/<IsTruncated>true<\/IsTruncated>/.test(xml)) break
    token = un(next[1])
  }
  return out
}
