'use client'
import { useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useLanguage } from './LanguageProvider'
import { WORK_FORMS } from '../lib/works'

// De sider, man kan skifte mellem på den klassiske forside: Den Tiende og en side pr. værkstype.
const PAGES = [
  { href: '/', key: 'classical.pages.tenth' },
  ...WORK_FORMS.map((f) => ({ href: `/works/${f.slug}`, key: `classical.pages.${f.slug}` })),
]

// Fanerne øverst og et stryg til siden (på skærme med berøring) fører til nabosiden.
export default function FormPager({ children }) {
  const { t } = useLanguage()
  const pathname = usePathname()
  const router = useRouter()
  const start = useRef(null)
  const index = Math.max(0, PAGES.findIndex((p) => p.href === pathname))

  function onTouchStart(e) {
    const el = e.target
    // Lad skydere, felter, videoer og rullende områder passe sig selv
    if (el.closest?.('input, select, textarea, video, [role="slider"], [data-noswipe]')) {
      start.current = null
      return
    }
    const touch = e.touches[0]
    start.current = { x: touch.clientX, y: touch.clientY }
  }

  function onTouchEnd(e) {
    const from = start.current
    start.current = null
    if (!from) return
    const touch = e.changedTouches[0]
    const dx = touch.clientX - from.x
    const dy = touch.clientY - from.y
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return
    const next = PAGES[index + (dx < 0 ? 1 : -1)]
    if (next) router.push(next.href)
  }

  return (
    <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <nav className="c-pager" aria-label={t('classical.pages.label')}>
        {PAGES.map((p, i) => (
          <Link key={p.href} href={p.href} className={`c-chip${i === index ? ' on' : ''}`} aria-current={i === index ? 'page' : undefined}>
            {t(p.key)}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  )
}
