// Værker og satser. Et værk (fx "Sonate i C-dur, Hob. XVI/48") har flere satser, som er udgivelsens numre.

// Sorterer numrene, så de står værk for værk (værkernes rækkefølge, derefter nummerrækkefølgen inden for værket).
// Numre uden værk kommer til sidst. Er der ingen værker, bevares rækkefølgen uændret.
export function orderTracksByWork(tracks, works) {
  const rank = new Map((works || []).map((w, i) => [w.id, i]))
  return tracks
    .map((track, index) => ({ track, index }))
    .sort((a, b) => {
      const ra = rank.has(a.track.work_id) ? rank.get(a.track.work_id) : Infinity
      const rb = rank.has(b.track.work_id) ? rank.get(b.track.work_id) : Infinity
      if (ra !== rb) return ra === Infinity ? 1 : rb === Infinity ? -1 : ra - rb
      return a.index - b.index
    })
    .map((x) => x.track)
}

// Inddeler de (allerede ordnede) numre i grupper: [{ work, tracks }]. Numre uden værk samles i én gruppe sidst, work = null.
export function groupTracks(tracks, works) {
  const byId = new Map((works || []).map((w) => [w.id, w]))
  const groups = []
  for (const track of tracks) {
    const work = track.work_id && byId.has(track.work_id) ? byId.get(track.work_id) : null
    const last = groups[groups.length - 1]
    if (last && last.work === work) last.tracks.push(track)
    else groups.push({ work, tracks: [track] })
  }
  return groups
}

// "Sonate i C-dur, Hob. XVI/48"
export function workLabel(work) {
  if (!work) return ''
  return work.catalogue ? `${work.title}, ${work.catalogue}` : work.title
}

// Samlet længde i sekunder for et værks satser (kun hvis alle satsers længde er kendt)
export function workSeconds(tracks, durations) {
  if (!tracks.length) return 0
  let sum = 0
  for (const tr of tracks) {
    const d = durations?.[tr.id]
    if (!(d > 0)) return 0
    sum += d
  }
  return sum
}

// Værkstyper. Hver type har sin side på den klassiske forside (slug bruges i adressen /works/<slug>).
export const WORK_FORMS = [
  { form: 'sonata', slug: 'sonatas' },
  { form: 'symphony', slug: 'symphonies' },
  { form: 'concerto', slug: 'concertos' },
]
export const FORM_OF_SLUG = Object.fromEntries(WORK_FORMS.map((f) => [f.slug, f.form]))

// Foreslår en type ud fra værkets titel ('' hvis titlen ikke afslører den)
export function guessWorkForm(title) {
  const s = String(title || '')
  if (/(klaverkoncert|piano concerto|concerto|koncert)/i.test(s)) return 'concerto'
  if (/(symfoni|symphony)/i.test(s)) return 'symphony'
  if (/(sonate|sonata)/i.test(s)) return 'sonata'
  return 'other'
}

// Ud af en mappes navn: "Beethoven - Klaversonate nr. 23 (Appassionata)" -> { composer: 'Beethoven', title: 'Klaversonate nr. 23 (Appassionata)' }
export function splitFolderName(name) {
  const clean = String(name || '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim()
  const m = clean.match(/^(.{2,60}?)\s+[-–—:]\s+(.+)$/)
  return m ? { composer: m[1].trim(), title: m[2].trim() } : { composer: '', title: clean }
}
