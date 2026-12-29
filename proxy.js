import { NextResponse } from 'next/server'
import { IS_CLASSICAL, isPathOnClassical } from './lib/site'

// På den klassiske side findes kun de sider, der hører til den (se lib/site.js). Radio, kollektioner og alt andet
// fra hovedsiden er lukket: man sendes til forsiden, og der er ingen vej over på den anden side.
export function proxy(request) {
  if (!IS_CLASSICAL) return NextResponse.next()
  const { pathname } = request.nextUrl
  if (isPathOnClassical(pathname)) return NextResponse.next()
  const url = request.nextUrl.clone()
  url.pathname = '/'
  url.search = ''
  return NextResponse.redirect(url)
}

// Kør ikke på interne filer, billeder og API-kald
export const config = {
  matcher: ['/((?!api|_next|.*\\..*).*)'],
}
