'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../lib/supabase'
import { controlStyle, imagePublicUrl } from '../lib/shared'
import { workLabel } from '../lib/works'
import { useLanguage } from './LanguageProvider'
import RecentlyPlayed from './RecentlyPlayed'
import FavoritesRow from './FavoritesRow'
import EmptyState from './EmptyState'
import { GridSkeleton } from './Skeletons'

function Cover({ imageUrl, color, label, className = 'cover' }) {
  if (imageUrl) {
    return <div className={className} style={{ backgroundImage: `url(${imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
  }
  return (
    <div className={className} style={{ background: color || '#4B5A3E' }}>
      <span className="title">{label}</span>
    </div>
  )
}

// Den klassiske forside: ét fremhævet værk, der dominerer, derefter nye værker, komponister og udgivelser.
export default function ClassicalHome() {
  const { t } = useLanguage()
  const [session, setSession] = useState(undefined)
  const [works, setWorks] = useState([])
  const [movements, setMovements] = useState([]) // { id, title, work_id, position }
  const [releases, setReleases] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [composer, setComposer] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    load()
  }, [])

  async function load() {
    const [worksRes, tracksRes, releasesRes] = await Promise.all([
      supabase
        .from('works')
        .select('id, composer, title, catalogue, featured, release_id, created_at, releases!inner ( id, title, color, cover_path, artist_id, is_classical, artists ( name ) )')
        .eq('releases.is_classical', true)
        .order('created_at', { ascending: false })
        .limit(200),
      supabase.from('tracks').select('id, title, work_id, position').eq('is_classical', true).not('work_id', 'is', null).order('position', { ascending: true }),
      supabase
        .from('releases')
        .select('id, title, type, color, cover_path, artist_id, artists ( name )')
        .eq('is_classical', true)
        .order('created_at', { ascending: false }),
    ])
    if (!worksRes.error && worksRes.data) setWorks(worksRes.data)
    if (!tracksRes.error && tracksRes.data) setMovements(tracksRes.data)
    if (!releasesRes.error && releasesRes.data) setReleases(releasesRes.data)
    setLoading(false)
  }

  const movementsByWork = useMemo(() => {
    const map = {}
    for (const m of movements) (map[m.work_id] ||= []).push(m)
    return map
  }, [movements])

  const featured = useMemo(() => works.find((w) => w.featured) || null, [works])

  const composers = useMemo(() => {
    const counts = new Map()
    for (const w of works) counts.set(w.composer, (counts.get(w.composer) || 0) + 1)
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [works])

  const q = query.trim().toLowerCase()
  const filtering = q.length > 0 || composer !== ''
  const matches = (w) => {
    if (composer && w.composer !== composer) return false
    if (!q) return true
    const hay = `${w.composer} ${w.title} ${w.catalogue || ''} ${w.releases?.title || ''} ${w.releases?.artists?.name || ''}`.toLowerCase()
    return hay.includes(q)
  }
  const shownWorks = works.filter(matches)
  const shownReleases = useMemo(
    () => (q ? releases.filter((r) => `${r.title} ${r.artists?.name || ''}`.toLowerCase().includes(q)) : releases),
    [releases, q]
  )

  function WorkCard({ work }) {
    const r = work.releases
    return (
      <Link href={`/release/${work.release_id}`} className="sleeve">
        <Cover imageUrl={imagePublicUrl(supabase, r?.cover_path)} color={r?.color} label={r?.title} />
        <div className="meta">
          <div className="artist">{work.composer}</div>
          <div className="sub">{workLabel(work)}</div>
          <div className="sub">{r?.artists?.name}</div>
        </div>
      </Link>
    )
  }

  const hero = featured
  const heroMovements = hero ? movementsByWork[hero.id] || [] : []

  return (
    <div>
      {!filtering && hero && (
        <section className="c-hero" aria-label={t('classical.featured')}>
          <Link href={`/release/${hero.release_id}`} className="c-hero-cover" aria-label={workLabel(hero)}>
            <Cover imageUrl={imagePublicUrl(supabase, hero.releases?.cover_path)} color={hero.releases?.color} label={hero.releases?.title} className="cover c-hero-art" />
          </Link>
          <div className="c-hero-text">
            <div className="notice c-hero-kicker">{t('classical.featured')}</div>
            <div className="c-hero-composer">{hero.composer}</div>
            <h1 className="c-hero-title">{workLabel(hero)}</h1>
            <div className="notice">{hero.releases?.artists?.name}</div>
            {heroMovements.length > 0 && (
              <ol className="c-hero-movements">
                {heroMovements.map((m) => (
                  <li key={m.id}>{m.title}</li>
                ))}
              </ol>
            )}
            <Link href={`/release/${hero.release_id}`} className="btn" style={{ alignSelf: 'flex-start' }}>
              {t('classical.openWork')}
            </Link>
          </div>
        </section>
      )}

      <section style={{ paddingBottom: 0 }}>
        <div className="field" style={{ maxWidth: 420, margin: 0 }}>
          <label htmlFor="c-search">{t('classical.search.label')}</label>
          <input id="c-search" style={controlStyle} placeholder={t('classical.search.placeholder')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {composers.length > 0 && (
          <div className="c-chips" role="group" aria-label={t('classical.composers')}>
            <button type="button" className={`c-chip${composer === '' ? ' on' : ''}`} aria-pressed={composer === ''} onClick={() => setComposer('')}>
              {t('classical.allComposers')}
            </button>
            {composers.map(([name, count]) => (
              <button key={name} type="button" className={`c-chip${composer === name ? ' on' : ''}`} aria-pressed={composer === name} onClick={() => setComposer(composer === name ? '' : name)}>
                {name} <span className="c-chip-n">{count}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {!filtering && session && <RecentlyPlayed userId={session.user.id} />}
      {!filtering && session && <FavoritesRow />}

      <section>
        <div className="section-head">
          <h2>{filtering ? t('classical.worksFound') : t('classical.newWorks')}</h2>
        </div>
        {loading && <GridSkeleton count={4} />}
        {!loading && shownWorks.length === 0 && (
          <EmptyState text={filtering ? t('classical.noMatch') : t('classical.empty')} />
        )}
        <div className="grid">
          {shownWorks.slice(0, filtering ? 200 : 12).map((w) => (
            <WorkCard key={w.id} work={w} />
          ))}
        </div>
      </section>

      {!composer && shownReleases.length > 0 && (
        <section>
          <div className="section-head">
            <h2>{t('classical.releases')}</h2>
          </div>
          <div className="grid">
            {shownReleases.map((r) => (
              <Link href={`/release/${r.id}`} key={r.id} className="sleeve">
                <Cover imageUrl={imagePublicUrl(supabase, r.cover_path)} color={r.color} label={r.title} />
                <div className="meta">
                  <div className="artist">{r.title}</div>
                  <div className="sub">{r.artists?.name || t('home.unknownArtist')}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
