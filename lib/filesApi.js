// Fælles hjælp til /api/files/*: filer til festivalen (3D-modeller, publikumslyde, puppeteer-lyde) i R2.
// Kun admins må røre dem (samme regel som de gamle Supabase-regler for de tre spande).
import { getAdminClient, getUserFromRequest } from './serverSupabase'
import { r2Config } from './serverR2'

// Hvilke sider (festivalen) der må kalde ruterne fra en browser
const ORIGINS = [
  'https://music-festival-amber.vercel.app',
  'https://music-festival-liquidnoir.vercel.app',
  'https://fest.webuiltother.com',
  'https://webuiltother.com',
]
export const BUCKETS = ['models', 'crowd', 'puppet']

export function corsHeaders(req) {
  const origin = req.headers.get('origin')
  const h = { Vary: 'Origin' }
  if (origin && ORIGINS.includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
    h['Access-Control-Allow-Headers'] = 'Authorization, Content-Type'
    h['Access-Control-Max-Age'] = '86400'
  }
  return h
}

export const preflight = (req) => new Response(null, { status: 204, headers: corsHeaders(req) })

export const reply = (req, body, status = 200) => Response.json(body, { status, headers: corsHeaders(req) })

// Returnerer { cfg, admin } eller { error: Response }
export async function requireAdmin(req) {
  const cfg = r2Config()
  if (!cfg) return { error: reply(req, { error: 'not_configured' }, 500) }
  let admin
  try {
    admin = getAdminClient()
  } catch {
    return { error: reply(req, { error: 'not_configured' }, 500) }
  }
  const user = await getUserFromRequest(admin, req)
  if (!user) return { error: reply(req, { error: 'unauthorized' }, 401) }
  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'admin') return { error: reply(req, { error: 'forbidden' }, 403) }
  return { cfg, admin, user }
}

export const goodPath = (p) => typeof p === 'string' && p.length > 0 && p.length <= 300 && !p.includes('..') && !p.startsWith('/') && !p.includes('\\')
