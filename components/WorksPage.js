'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../lib/supabase'
import { imagePublicUrl } from '../lib/shared'
import { workLabel } from '../lib/works'
import { useLanguage } from './LanguageProvider'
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

// En side for én værkstype (klaversonater, symfonier, klaverkoncerter): det fremhævede værk fylder øverst
// (er intet fremhævet, er det det nyeste), og de øvrige værker af typen står nedenunder.
export default function WorksPage({ form }) {
  const { t } = useLanguage()
  const [works, setWorks] = useState([])
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [worksRes, tracksRes] = await Promise.all([
        supabase
          .from('works')
          .select('id, composer, title, catalogue, featured, release_id, created_at, releases!inner ( id, title, color, cover_path, is_classical, artists ( name ) )')
          .eq('form', form)
          .eq('releases.is_classical', true)
          .order('created_at', { ascending: false })
          .limit(200),
        supabase.from('tracks').select('id, title, work_id, position').eq('is_classical', true).not('work_id', 'is', null).order('position', { ascending: true }),
      ])
      if (cancelled) return
      if (!worksRes.error && worksRes.data) setWorks(worksRes.data)
      if (!tracksRes.error && tracksRes.data) setMovements(tracksRes.data)
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [form])

  const movementsByWork = useMemo(() => {
    const map = {}
    for (const m of movements) (map[m.work_id] ||= []).push(m)
    return map
  }, [movements])

  const hero = works.find((w) => w.featured) || works[0] || null
  const others = works.filter((w) => w !== hero)
  const heroMovements = hero ? movementsByWork[hero.id] || [] : []

  return (
    <div>
      {!loading && !hero && (
        <section>
          <EmptyState text={t('classical.pages.empty')} />
        </section>
      )}

      {hero && (
        <section className="c-hero" aria-label={t('classical.pages.featured')}>
          <Link href={`/release/${hero.release_id}`} className="c-hero-cover" aria-label={workLabel(hero)}>
            <Cover imageUrl={imagePublicUrl(supabase, hero.releases?.cover_path)} color={hero.releases?.color} label={hero.releases?.title} className="cover c-hero-art" />
          </Link>
          <div className="c-hero-text">
            <div className="notice c-hero-kicker">{t('classical.pages.featured')}</div>
            <div className="c-hero-composer">{hero.composer}</div>
            <h1 className="c-hero-title">{workLabel(hero)}</h1>
            <div className="notice">{hero.releases?.artists?.name}</div>
            {heroMovements.length > 0 && (
              <>
                <div className="notice">{heroMovements.length === 1 ? t('classical.pages.movement') : t('classical.pages.movements', { count: heroMovements.length })}</div>
                <ol className="c-hero-movements">
                  {heroMovements.map((m) => (
                    <li key={m.id}>{m.title}</li>
                  ))}
                </ol>
              </>
            )}
            <Link href={`/release/${hero.release_id}`} className="btn" style={{ alignSelf: 'flex-start' }}>
              {t('classical.pages.open')}
            </Link>
          </div>
        </section>
      )}

      {loading && (
        <section>
          <GridSkeleton count={4} />
        </section>
      )}

      {others.length > 0 && (
        <section>
          <div className="section-head">
            <h2>{t('classical.pages.more')}</h2>
          </div>
          <div className="grid">
            {others.map((w) => (
              <Link key={w.id} href={`/release/${w.release_id}`} className="sleeve">
                <Cover imageUrl={imagePublicUrl(supabase, w.releases?.cover_path)} color={w.releases?.color} label={w.releases?.title} />
                <div className="meta">
                  <div className="artist">{w.composer}</div>
                  <div className="sub">{workLabel(w)}</div>
                  <div className="sub">{w.releases?.artists?.name}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
