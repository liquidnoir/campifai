'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../lib/supabase'
import { BUY_QUERY, LANDING_RELEASE_ID } from '../lib/site'
import { TENTH_TEXT, VERSIONS } from '../lib/tenth'
import BARS_A from '../lib/tenthBars.json'
import BARS_B from '../lib/tenthBarsB.json'
import { getAppSettings } from '../lib/appSettings'
import { formatEur, getPricingRules } from '../lib/pricing'
import { hasReleaseAccess } from '../lib/purchases'
import { formatClock } from '../lib/playerQueue'
import { STRIPE_PRODUCTS } from '../lib/managedSales'
import { useLanguage } from './LanguageProvider'
import { usePlayer } from './PlayerProvider'
import PurchaseGate from './PurchaseGate'
import PaymentReturn from './PaymentReturn'
import ClassicalDownload from './ClassicalDownload'

const PLAY = <path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.4-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5z" />
const PAUSE = <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
function PlayIcon({ playing }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{playing ? PAUSE : PLAY}</svg>
}

// Versionens takter som søjler: bredden er taktens varighed, højden er andelen af Beethovens noder
function buildBars(BARS, seconds) {
  let all = ''
  let red = ''
  BARS.forEach(([start, share], i) => {
    const end = i + 1 < BARS.length ? BARS[i + 1][0] : seconds
    const w = Math.max(0.35, (end - start) * 0.72)
    all += `M${start} 96h${w.toFixed(2)}v4h-${w.toFixed(2)}z`
    if (share > 0) red += `M${start} 100h${w.toFixed(2)}v-${(8 + share * 0.86).toFixed(1)}h-${w.toFixed(2)}z`
  })
  return { all, red }
}

export default function TenthLanding() {
  const { lang } = useLanguage()
  const x = TENTH_TEXT[lang === 'da' ? 'da' : 'en']
  const player = usePlayer()
  const videoRef = useRef(null)
  const [active, setActive] = useState(null) // satsens nummer i listen, mens et uddrag er valgt
  const [playing, setPlaying] = useState(false)
  const [clipTime, setClipTime] = useState(0)
  const [videoError, setVideoError] = useState(false)
  const [version, setVersion] = useState('a')
  const { movements: MOVEMENTS, seconds: TENTH_SECONDS, label: versionLabel, poster } = VERSIONS[version]
  const bars = useMemo(() => buildBars(version === 'b' ? BARS_B : BARS_A, TENTH_SECONDS), [version, TENTH_SECONDS])

  // ---- Uddrag. Videoelementet styres direkte, så afspilningen starter i selve trykket (kræves på iPhone) ----
  function idle(key = version) {
    const v = videoRef.current
    setActive(null)
    setPlaying(false)
    setClipTime(0)
    if (!v) return
    v.muted = true
    v.loop = true
    v.src = VERSIONS[key].loop
    v.poster = VERSIONS[key].poster
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) v.play()?.catch?.(() => {})
  }

  useEffect(() => {
    idle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function choose(i) {
    const v = videoRef.current
    if (!v) return
    setVideoError(false)
    if (active === i) {
      if (v.paused) v.play()?.catch?.(() => setVideoError(true))
      else v.pause()
      return
    }
    if (player.playing) player.pause()
    setActive(i)
    setClipTime(0)
    v.loop = false
    v.muted = false
    v.src = MOVEMENTS[i].file
    v.play()?.catch?.((err) => {
      // Et nyt valg afbryder det forrige; det er ikke en fejl
      if (err?.name !== 'AbortError') setVideoError(true)
    })
  }

  function showVersion(key, scroll) {
    if (key !== version) {
      setVersion(key)
      setVideoError(false)
      idle(key)
    }
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Et link til ?version=b åbner siden med version B
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('version')?.toLowerCase() === 'b') showVersion('b')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const head = active === null ? null : MOVEMENTS[active].clip + clipTime

  // ---- Køb ----
  const [session, setSession] = useState(undefined)
  const [release, setRelease] = useState(null)
  const [tracks, setTracks] = useState([])
  const [settings, setSettings] = useState(null)
  const [hasAccess, setHasAccess] = useState(null)
  const [price, setPrice] = useState(null) // prisen, som Stripe har den

  useEffect(() => {
    if (!release || !STRIPE_PRODUCTS[release.id]) return
    let stale = false
    setPrice(null)
    fetch(`/api/price?releaseId=${release.id}&lang=${lang}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((value) => !stale && setPrice(value))
      .catch(() => {})
    return () => { stale = true }
  }, [release, lang])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    getAppSettings(supabase).then(setSettings)
    supabase
      .from('releases')
      .select('id, title, type, publisher_id, score_pdf_path, price_min_cents, price_suggested_cents, price_max_cents')
      .eq('id', LANDING_RELEASE_ID)
      .maybeSingle()
      .then(({ data }) => setRelease(data))
    supabase
      .from('tracks')
      .select('id, title, full_wav_path, score_pdf_path')
      .eq('release_id', LANDING_RELEASE_ID)
      .then(({ data }) => setTracks(data || []))
    return () => listener.subscription.unsubscribe()
  }, [])

  async function checkAccess() {
    if (!release || session === undefined) return
    if (!session) {
      setHasAccess(false)
      return
    }
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', session.user.id).single()
    setHasAccess(await hasReleaseAccess(supabase, { userId: session.user.id, isAdmin: profile?.role === 'admin', release }))
  }
  useEffect(() => {
    checkAccess()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, session === undefined, release])

  // Kom man hertil med #buy (fx efter login), findes afsnittet først, når siden er tegnet
  useEffect(() => {
    if (window.location.hash === '#buy') document.getElementById('buy')?.scrollIntoView()
  }, [])

  const ready = Boolean(release && settings) && hasAccess !== null
  // Pakken lover både musik og partitur, så den sælges kun, når begge dele er lagt op
  const onSale = ready && settings.purchasesEnabled && Boolean(release.score_pdf_path) && tracks.length > 0
  // Version B er først en del af købet, når dens nummer med eget partitur er lagt op
  const hasB = tracks.some((tr) => tr.score_pdf_path)
  const rules = release ? getPricingRules('release', release.type, release) : null

  return (
    <div className="tenth">
      <div className="tenth-switch" role="group" aria-label={x.versionsLabel}>
        {Object.entries(VERSIONS).map(([key, v]) => (
          <button key={key} type="button" aria-pressed={version === key} onClick={() => showVersion(key)}>
            <strong>{v.label}</strong>
            <span>{x.versions[key].name}</span>
          </button>
        ))}
      </div>

      <div className="tenth-film">
        <video
          ref={videoRef}
          poster={poster}
          playsInline
          muted
          preload="metadata"
          aria-label={x.filmLabel}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => active !== null && setClipTime(e.currentTarget.currentTime)}
          onEnded={() => active !== null && idle()}
          onError={() => active !== null && setVideoError(true)}
        />
      </div>

      <div className="tenth-map">
        <div className="tenth-map-bars">
          <svg viewBox={`0 0 ${TENTH_SECONDS} 100`} preserveAspectRatio="none" role="img" aria-label={`${x.mapLabel}. ${x.mapKey}.`}>
            <path d={bars.all} fill="#6b5f4d" />
            <path d={bars.red} fill="#e2543e" />
          </svg>
          {head !== null && <span className="tenth-head" style={{ left: `${(head / TENTH_SECONDS) * 100}%` }} aria-hidden="true" />}
          <div className="tenth-segs" style={{ gridTemplateColumns: MOVEMENTS.map((m) => `${m.end - m.start}fr`).join(' ') }}>
            {MOVEMENTS.map((m, i) => (
              <button
                key={m.n}
                type="button"
                className={`tenth-seg${active === i ? ' on' : ''}`}
                aria-label={active === i && playing ? x.pause : x.play(`${m.n}. ${x.names[version][i]}`)}
                onClick={() => choose(i)}
              >
                <span>{m.n}</span>
                <span className="tenth-seg-name">{x.names[version][i]}</span>
              </button>
            ))}
          </div>
        </div>
        <p className="tenth-map-note">
          <span className="tenth-dot" aria-hidden="true" />
          {x.mapKey}. {x.mapHint}.
        </p>
      </div>

      <section className="tenth-title">
        <h1>{x.title}</h1>
        <p className="tenth-sub">{x.sub} <span className="tenth-version">{versionLabel}</span></p>
        <div className="tenth-actions">
          <button type="button" className="btn tenth-play" onClick={() => choose(active ?? 0)}>
            <PlayIcon playing={active !== null && playing} />
            {active !== null && playing ? x.pause : x.listen}
          </button>
          {/* Uden login går købet over login eller oprettelse af konto og derfra tilbage hertil */}
          {ready && hasAccess ? (
            <a href="#buy" className="btn">{x.downloadCta}</a>
          ) : session === null ? (
            <Link href={`/login${BUY_QUERY}`} className="btn ghost">{x.buy}</Link>
          ) : (
            <a href="#buy" className="btn ghost">{x.buy}</a>
          )}
        </div>
        {videoError && <p className="error-msg" role="alert">{x.videoError}</p>}
      </section>

      <section className="tenth-movements">
        <ol>
          {MOVEMENTS.map((m, i) => (
            <li key={m.n} className={active === i ? 'on' : ''}>
              <button type="button" onClick={() => choose(i)}>
                <span className="tenth-mv-play"><PlayIcon playing={active === i && playing} /></span>
                <span className="tenth-mv-n">{m.n}</span>
                <span className="tenth-mv-text">
                  <strong>{x.names[version][i]}</strong>
                  <span>{x.lines[version][i]}</span>
                </span>
                <span className="tenth-mv-dur">{formatClock(m.end - m.start)}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="tenth-versions">
        <h2>{x.versionsHead}</h2>
        <p>{x.versionsIntro}</p>
        <div className="tenth-versions-grid">
          {Object.entries(VERSIONS).map(([key, v]) => (
            <article key={key}>
              <h3>{x.versions[key].name} <span className="tenth-version">{v.label}</span></h3>
              <p className="tenth-versions-facts">{x.versions[key].facts}</p>
              <p>{x.versions[key].text}</p>
              <button type="button" className="btn ghost" onClick={() => showVersion(key, true)}>{x.show(v.label)}</button>
            </article>
          ))}
        </div>
      </section>

      <section className="tenth-story">
        <h2>{x.storyHead}</h2>
        <div>
          {x.story.map((p) => (
            <p key={p.slice(0, 20)}>{p}</p>
          ))}
        </div>
      </section>

      <section id="buy" className="tenth-buy">
        <img src="/the-tenth/cover.jpg" width="1400" height="1400" alt={x.coverAlt} loading="lazy" />
        <div className="tenth-buy-text">
          <h2>{ready && hasAccess ? x.owned : x.buyHead} <span className="tenth-version">{hasB ? 'version A1 + B' : 'version A1'}</span></h2>
          <ul>
            {(hasB ? x.includesBoth : x.includes).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <PaymentReturn onConfirmed={checkAccess} />
          {ready && hasAccess && <ClassicalDownload release={release} tracks={tracks} />}
          {ready && !hasAccess && !onSale && <p className="tenth-soon">{x.soon}</p>}
          {onSale && !hasAccess && (
            <>
              {price && (
                <p className="tenth-price">{(price.cents / 100).toLocaleString(lang === 'da' ? 'da-DK' : 'en-IE', { style: 'currency', currency: price.currency.toUpperCase() })}
                  {!price.taxIncluded && ` ${x.plusVat}`}</p>
              )}
              {price && !price.taxIncluded && <p className="notice">{x.vatNote}</p>}
              {rules && !STRIPE_PRODUCTS[release.id] && <p className="tenth-price">{x.priceFrom(formatEur(rules.minCents, lang), formatEur(rules.suggestedCents, lang))}</p>}
              <p className="notice">{x.delivery}</p>
              {session ? (
                <PurchaseGate
                  scope="release"
                  releaseId={release.id}
                  releaseType={release.type}
                  priceOverrides={release}
                  hasAccess={hasAccess}
                  onGranted={checkAccess}
                  cardOnly
                />
              ) : (
                <>
                  <div className="tenth-actions">
                    <Link href={`/signup${BUY_QUERY}`} className="btn">{x.signup}</Link>
                    <Link href={`/login${BUY_QUERY}`} className="btn ghost">{x.login}</Link>
                  </div>
                  <p className="notice">{x.needAccount}</p>
                </>
              )}
            </>
          )}
        </div>
      </section>

      <section className="tenth-credits">
        <h2>{x.creditsHead}</h2>
        <dl>
          {x.credits.map(([role, who]) => (
            <div key={role}>
              <dt>{role}</dt>
              <dd>{who}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
