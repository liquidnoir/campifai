'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { removeMusic, uploadMusic } from '../../lib/music'
import {
  MAX_ARTISTS,
  MAX_IMAGE_MB,
  RELEASE_TYPE_LIMITS,
  canPublish,
  controlStyle,
  imagePublicUrl,
  removeImage,
  safeFileName,
  uploadImage,
} from '../../lib/shared'
import { useLanguage } from '../../components/LanguageProvider'
import { useConfirm } from '../../components/ConfirmProvider'
import PriceFields from '../../components/PriceFields'
import BulkTrackUpload from '../../components/BulkTrackUpload'
import ClassicalTrackUpload from '../../components/ClassicalTrackUpload'
import WorksEditor from '../../components/WorksEditor'
import ScoreUpload from '../../components/ScoreUpload'
import { CLASSICAL_GENRE, CLASSICAL_MAX_UPLOAD_MB, CLASSICAL_SITE_URL, IS_CLASSICAL } from '../../lib/site'
import { checkClassicalFile, discardUploads, removeFull, uploadClassicalFiles } from '../../lib/classicalFiles'
import { formatLabelFromPath, isVideoPath } from '../../lib/mediaFiles'
import { isAudioFile } from '../../lib/bulkUpload'
import { priceColumns, priceFormFromRelease, validatePriceSettings } from '../../lib/pricing'

const COLORS = ['#4B5A3E', '#B8452B', '#D89A2E', '#221F19']
const RELEASE_TYPES = Object.keys(RELEASE_TYPE_LIMITS)

// Supabase gratis-plan tillader højst 50 MB pr. fil.
// Opgraderer du planen (og hæver grænsen under Storage → Settings), kan du ændre tallet her.
const MAX_UPLOAD_MB = 50
const REPLACE_ACCEPT = '.mp3,.wav,.m4a,.aac,.ogg,.flac,.aiff,.aif,.mp4,.m4v,.webm,audio/*,video/mp4,video/webm'

function tooBigMessage(bytes, t) {
  const mb = (bytes / 1024 / 1024).toFixed(1)
  return t('dashboard.fileTooBig', { mb, max: MAX_UPLOAD_MB })
}

// De private fulde filer (klassisk) hørende til nogle numre
function fullKeys(tracks) {
  return tracks.flatMap((x) => [x.full_mp3_path, x.full_wav_path, x.score_pdf_path]).filter(Boolean)
}

function Msg({ msg }) {
  if (!msg) return null
  return <div className="error-msg">{msg}</div>
}

function ImagePicker({ label, currentUrl, onChange, disabled, hint }) {
  return (
    <div className="field">
      <label>{label}</label>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        {currentUrl && (
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 8,
              backgroundImage: `url(${currentUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              flexShrink: 0,
            }}
          />
        )}
        <input type="file" accept="image/*" disabled={disabled} onChange={onChange} />
      </div>
      <div className="notice" style={{ marginTop: 4 }}>{hint}</div>
    </div>
  )
}

function Thumb({ url, color, radius = 8 }) {
  return (
    <div
      style={{
        width: 44,
        height: 44,
        borderRadius: radius,
        flexShrink: 0,
        background: url ? undefined : color || '#B8452B',
        backgroundImage: url ? `url(${url})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    />
  )
}

export default function Dashboard() {
  const { t, lang } = useLanguage()
  const confirm = useConfirm()
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [artists, setArtists] = useState([])
  const [releases, setReleases] = useState([])
  const [tracks, setTracks] = useState([])
  const [works, setWorks] = useState([]) // kun på den klassiske side
  const router = useRouter()

  // Kunstnere
  const [newArtistName, setNewArtistName] = useState('')
  const [newArtistBio, setNewArtistBio] = useState('')
  const [newArtistImage, setNewArtistImage] = useState(null)
  const [artistError, setArtistError] = useState('')
  const [creatingArtist, setCreatingArtist] = useState(false)
  const [editingArtistId, setEditingArtistId] = useState(null)
  const [editArtistName, setEditArtistName] = useState('')
  const [editArtistBio, setEditArtistBio] = useState('')
  const [editArtistImage, setEditArtistImage] = useState(null)
  const [savingArtist, setSavingArtist] = useState(false)

  // Ny udgivelse
  const [newReleaseArtistId, setNewReleaseArtistId] = useState('')
  const [newReleaseTitle, setNewReleaseTitle] = useState('')
  const [newReleaseType, setNewReleaseType] = useState('single')
  const [newReleaseGenre, setNewReleaseGenre] = useState('')
  const [newReleaseImage, setNewReleaseImage] = useState(null)
  const [newPrice, setNewPrice] = useState({ custom: false, min: '', suggested: '', max: '' })
  const [creatingRelease, setCreatingRelease] = useState(false)
  const [releaseError, setReleaseError] = useState('')

  // Redigering af en udgivelse (titel/type/cover + numre)
  const [editingReleaseId, setEditingReleaseId] = useState(null)
  const [editReleaseTitle, setEditReleaseTitle] = useState('')
  const [editReleaseType, setEditReleaseType] = useState('single')
  const [editReleaseGenre, setEditReleaseGenre] = useState('')
  const [editReleaseImage, setEditReleaseImage] = useState(null)
  const [editPrice, setEditPrice] = useState({ custom: false, min: '', suggested: '', max: '' })
  const [savingRelease, setSavingRelease] = useState(false)

  // Redigering af numre inde i en udgivelse
  const [trackEdits, setTrackEdits] = useState({}) // { [trackId]: { title } }
  const [savingTrackId, setSavingTrackId] = useState(null)
  const [reorderBusy, setReorderBusy] = useState(false)
  const [trackUploadError, setTrackUploadError] = useState('')
  const [replacingTrackId, setReplacingTrackId] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
  }, [])

  useEffect(() => {
    if (session === undefined) return
    if (session === null) {
      router.push('/login')
      return
    }
    loadProfile()
  }, [session])

  async function loadProfile() {
    const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
    setProfile(data)
    if (data && canPublish(data.role)) {
      await loadAll(session.user.id)
    }
  }

  async function loadAll(uid) {
    const [artistsRes, releasesRes, tracksRes, worksRes] = await Promise.all([
      supabase.from('artists').select('*').eq('publisher_id', uid).order('name', { ascending: true }),
      supabase
        .from('releases')
        .select('*, artists ( name )')
        .eq('publisher_id', uid)
        .eq('is_classical', IS_CLASSICAL)
        .order('created_at', { ascending: false }),
      supabase
        .from('tracks')
        .select('*, artists ( name )')
        .eq('publisher_id', uid)
        .eq('is_classical', IS_CLASSICAL)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
      IS_CLASSICAL
        ? supabase.from('works').select('*').eq('publisher_id', uid).order('position', { ascending: true }).order('created_at', { ascending: true })
        : Promise.resolve({ data: [] }),
    ])
    const artistList = artistsRes.data || []
    setArtists(artistList)
    setReleases(releasesRes.data || [])
    setTracks(tracksRes.data || [])
    setWorks(worksRes.data || [])
    setNewReleaseArtistId((current) =>
      current && artistList.some((a) => a.id === current) ? current : artistList[0]?.id || ''
    )
  }

  function worksFor(releaseId) {
    return works.filter((w) => w.release_id === releaseId)
  }

  function tracksFor(releaseId) {
    return tracks.filter((t) => t.release_id === releaseId)
  }

  function pickImage(setter) {
    return (e) => {
      const chosen = e.target.files[0] || null
      if (chosen && !chosen.type.startsWith('image/')) {
        e.target.value = ''
        setter(null)
        return
      }
      setter(chosen)
    }
  }

  // ----- Kunstnere -----
  async function createArtist(e) {
    e.preventDefault()
    setArtistError('')
    const name = newArtistName.trim()
    if (!name) {
      setArtistError(t('dashboard.artists.nameRequired'))
      return
    }
    if (artists.length >= MAX_ARTISTS) {
      setArtistError(t('dashboard.artists.limitError', { max: MAX_ARTISTS }))
      return
    }
    setCreatingArtist(true)
    try {
      const { data: created, error } = await supabase
        .from('artists')
        .insert({ publisher_id: session.user.id, name, bio: newArtistBio.trim() || null })
        .select()
        .single()
      if (error) throw error

      if (newArtistImage) {
        const path = await uploadImage(supabase, session.user.id, 'artist', newArtistImage, t)
        const { error: updateError } = await supabase.from('artists').update({ image_path: path }).eq('id', created.id)
        if (updateError) throw updateError
      }

      setNewArtistName('')
      setNewArtistBio('')
      setNewArtistImage(null)
      loadAll(session.user.id)
    } catch (err) {
      setArtistError(err.message || t('common.somethingWrong'))
    }
    setCreatingArtist(false)
  }

  function startEditArtist(a) {
    setArtistError('')
    setEditingArtistId(a.id)
    setEditArtistName(a.name)
    setEditArtistBio(a.bio || '')
    setEditArtistImage(null)
  }

  async function saveArtist(a) {
    setArtistError('')
    const name = editArtistName.trim()
    if (!name) {
      setArtistError(t('account.nameEmpty'))
      return
    }
    setSavingArtist(true)
    try {
      const changes = { name, bio: editArtistBio.trim() || null }
      if (editArtistImage) {
        const path = await uploadImage(supabase, session.user.id, 'artist', editArtistImage, t)
        changes.image_path = path
      }
      const { error } = await supabase.from('artists').update(changes).eq('id', a.id)
      if (error) throw error
      if (editArtistImage && a.image_path) {
        await removeImage(supabase, a.image_path)
      }
      setEditingArtistId(null)
      loadAll(session.user.id)
    } catch (err) {
      setArtistError(err.message || t('common.somethingWrong'))
    }
    setSavingArtist(false)
  }

  async function deleteArtist(a) {
    const ownTracks = tracks.filter((t) => t.artist_id === a.id)
    const ownReleases = releases.filter((r) => r.artist_id === a.id)
    const question =
      ownReleases.length > 0
        ? t('dashboard.artists.deleteConfirmWithContent', {
            name: a.name,
            releases: ownReleases.length,
            tracks: ownTracks.length,
          })
        : t('dashboard.deleteConfirmNamed', { name: a.name })
    if (!(await confirm(question, { label: t('common.delete'), danger: true }))) return
    setArtistError('')
    try {
      if (ownTracks.length > 0) {
        const { error: removeError } = await removeMusic(supabase, ownTracks.map((t) => t.audio_path))
        if (removeError) throw removeError
        if (IS_CLASSICAL) {
          const { error: fullError } = await removeFull(supabase, fullKeys(ownTracks))
          if (fullError) throw fullError
        }
      }
      const coverPaths = ownReleases.map((r) => r.cover_path).filter(Boolean)
      const imagePaths = [a.image_path, ...coverPaths].filter(Boolean)
      if (imagePaths.length > 0) {
        await supabase.storage.from('images').remove(imagePaths)
      }
      const { error } = await supabase.from('artists').delete().eq('id', a.id)
      if (error) throw error
      loadAll(session.user.id)
    } catch (err) {
      setArtistError(err.message || t('common.somethingWrong'))
    }
  }

  // ----- Udgivelser -----
  async function createRelease(e) {
    e.preventDefault()
    setReleaseError('')
    const titleValue = newReleaseTitle.trim()
    if (!newReleaseArtistId) {
      setReleaseError(t('dashboard.releases.selectArtist'))
      return
    }
    if (!titleValue) {
      setReleaseError(t('dashboard.releases.titleRequired'))
      return
    }
    // Egne priser (hvis valgt) kontrolleres, før noget gemmes
    let priceCents = null
    if (newPrice.custom) {
      const checked = validatePriceSettings(newPrice)
      if (!checked.ok) {
        setReleaseError(t(`price.error.${checked.error}`))
        return
      }
      priceCents = checked.cents
    }
    setCreatingRelease(true)
    try {
      const { data: created, error } = await supabase
        .from('releases')
        .insert({
          publisher_id: session.user.id,
          artist_id: newReleaseArtistId,
          title: titleValue,
          type: newReleaseType,
          genre: IS_CLASSICAL ? CLASSICAL_GENRE : newReleaseGenre.trim() || null,
          ...priceColumns(priceCents),
        })
        .select()
        .single()
      if (error) throw error

      if (newReleaseImage) {
        const path = await uploadImage(supabase, session.user.id, 'release', newReleaseImage, t)
        const { error: updateError } = await supabase.from('releases').update({ cover_path: path }).eq('id', created.id)
        if (updateError) throw updateError
      }

      setNewReleaseTitle('')
      setNewReleaseType('single')
      setNewReleaseGenre('')
      setNewReleaseImage(null)
      setNewPrice({ custom: false, min: '', suggested: '', max: '' })
      loadAll(session.user.id)
    } catch (err) {
      setReleaseError(err.message || t('common.somethingWrong'))
    }
    setCreatingRelease(false)
  }

  function startEditRelease(r) {
    setReleaseError('')
    setEditingReleaseId(r.id)
    setEditReleaseTitle(r.title)
    setEditReleaseType(r.type)
    setEditReleaseGenre(r.genre || '')
    setEditReleaseImage(null)
    setEditPrice(priceFormFromRelease(r, lang))
    setTrackEdits({})
    setTrackUploadError('')
  }

  function closeEditRelease() {
    setEditingReleaseId(null)
  }

  async function saveRelease(r) {
    setReleaseError('')
    const titleValue = editReleaseTitle.trim()
    if (!titleValue) {
      setReleaseError(t('dashboard.releases.titleEmpty'))
      return
    }
    const currentCount = tracksFor(r.id).length
    if (editReleaseType !== r.type && currentCount > RELEASE_TYPE_LIMITS[editReleaseType]) {
      setReleaseError(
        t('dashboard.releases.tooManyForType', { count: currentCount, type: t(`type.${editReleaseType}`) })
      )
      return
    }
    let priceCents = null
    if (editPrice.custom) {
      const checked = validatePriceSettings(editPrice)
      if (!checked.ok) {
        setReleaseError(t(`price.error.${checked.error}`))
        return
      }
      priceCents = checked.cents
    }
    setSavingRelease(true)
    try {
      const changes = {
        title: titleValue,
        type: editReleaseType,
        genre: IS_CLASSICAL ? CLASSICAL_GENRE : editReleaseGenre.trim() || null,
        ...priceColumns(priceCents),
      }
      if (editReleaseImage) {
        const path = await uploadImage(supabase, session.user.id, 'release', editReleaseImage, t)
        changes.cover_path = path
      }
      const { error } = await supabase.from('releases').update(changes).eq('id', r.id)
      if (error) throw error
      if (editReleaseImage && r.cover_path) {
        await removeImage(supabase, r.cover_path)
      }
      setEditReleaseImage(null)
      loadAll(session.user.id)
    } catch (err) {
      setReleaseError(err.message || t('common.somethingWrong'))
    }
    setSavingRelease(false)
  }

  async function deleteRelease(r) {
    const own = tracksFor(r.id)
    const question =
      own.length > 0
        ? t('dashboard.releases.deleteConfirmWithTracks', { title: r.title, count: own.length })
        : t('dashboard.deleteConfirmTitled', { title: r.title })
    if (!(await confirm(question, { label: t('common.delete'), danger: true }))) return
    setReleaseError('')
    try {
      if (own.length > 0) {
        const { error: removeError } = await removeMusic(supabase, own.map((t) => t.audio_path))
        if (removeError) throw removeError
        if (IS_CLASSICAL) {
          const { error: fullError } = await removeFull(supabase, fullKeys(own))
          if (fullError) throw fullError
        }
      }
      if (IS_CLASSICAL && r.score_pdf_path) {
        const { error: scoreError } = await removeFull(supabase, [r.score_pdf_path])
        if (scoreError) throw scoreError
      }
      if (r.cover_path && !r.cover_path.startsWith('/')) {
        await supabase.storage.from('images').remove([r.cover_path])
      }
      const { error } = await supabase.from('releases').delete().eq('id', r.id)
      if (error) throw error
      if (editingReleaseId === r.id) setEditingReleaseId(null)
      loadAll(session.user.id)
    } catch (err) {
      setReleaseError(err.message || t('common.somethingWrong'))
    }
  }

  // ----- Numre (kun synlige/redigerbare inde i en åben udgivelse) -----
  function trackValue(t, field) {
    return trackEdits[t.id]?.[field] ?? t[field] ?? ''
  }
  function setTrackField(t, field, value) {
    setTrackEdits((prev) => ({ ...prev, [t.id]: { ...prev[t.id], [field]: value } }))
  }
  function trackDirty(t) {
    const e = trackEdits[t.id]
    if (!e) return false
    const titleChanged = e.title !== undefined && e.title.trim() !== t.title
    const artistChanged = e.artist_id !== undefined && e.artist_id !== t.artist_id
    const workChanged = e.work_id !== undefined && (e.work_id || null) !== (t.work_id || null)
    return titleChanged || artistChanged || workChanged
  }

  async function saveTrack(tr) {
    const title = trackValue(tr, 'title').trim()
    if (!title) {
      setTrackUploadError(t('dashboard.releases.titleEmpty'))
      return
    }
    setSavingTrackId(tr.id)
    const changes = { title }
    const chosenArtist = trackValue(tr, 'artist_id')
    if (chosenArtist && chosenArtist !== tr.artist_id) changes.artist_id = chosenArtist
    if (IS_CLASSICAL) {
      const chosenWork = trackValue(tr, 'work_id') || null
      if (chosenWork !== (tr.work_id || null)) changes.work_id = chosenWork
    }
    const { error } = await supabase.from('tracks').update(changes).eq('id', tr.id)
    setSavingTrackId(null)
    if (error) {
      setTrackUploadError(error.message)
      return
    }
    setTrackEdits((prev) => {
      const next = { ...prev }
      delete next[tr.id]
      return next
    })
    loadAll(session.user.id)
  }

  async function moveTrack(release, index, delta) {
    const list = tracksFor(release.id)
    const target = index + delta
    if (target < 0 || target >= list.length) return
    const ids = list.map((tr) => tr.id)
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    setReorderBusy(true)
    setTrackUploadError('')
    const { error } = await supabase.rpc('set_release_track_order', {
      p_release_id: release.id,
      p_track_ids: ids,
    })
    setReorderBusy(false)
    if (error) {
      setTrackUploadError(error.message)
      return
    }
    loadAll(session.user.id)
  }

  async function deleteTrack(tr) {
    if (!(await confirm(t('dashboard.deleteConfirmTitled', { title: tr.title }), { label: t('common.delete'), danger: true }))) return
    await removeMusic(supabase, [tr.audio_path])
    if (IS_CLASSICAL) await removeFull(supabase, fullKeys([tr]))
    await supabase.from('tracks').delete().eq('id', tr.id)
    loadAll(session.user.id)
  }

  // Skifter lydfilen (eller videoen) ud på et eksisterende nummer. Rækkefølgen er: upload den nye fil, peg nummeret på den,
  // og først derefter slettes den gamle. Fejler et trin, ryddes den nye fil op, og nummeret er uændret.
  // Nummeret beholder sit id, så afspilninger, favoritter, playlister og køb følger med.
  async function replaceTrackFile(tr, file) {
    if (!file) return
    setTrackUploadError('')
    if (!isAudioFile(file)) {
      setTrackUploadError(t('dashboard.bulk.skipped.notAudio', { name: file.name }))
      return
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setTrackUploadError(tooBigMessage(file.size, t))
      return
    }
    const oldPath = tr.audio_path
    const oldFormat = formatLabelFromPath(oldPath) || '?'
    const newFormat = formatLabelFromPath(file.name) || '?'
    const ok = await confirm(t('dashboard.releases.replaceConfirm', { title: tr.title, from: oldFormat, to: newFormat, name: file.name }), {
      label: t('dashboard.releases.replaceFile'),
    })
    if (!ok) return
    setReplacingTrackId(tr.id)
    const newPath = `${session.user.id}/${Date.now()}-replace-${safeFileName(file.name)}`
    const { error: uploadErr } = await uploadMusic(supabase, newPath, file)
    if (uploadErr) {
      setReplacingTrackId(null)
      setTrackUploadError(/maximum allowed size|too large|exceeded/i.test(uploadErr.message) ? tooBigMessage(file.size, t) : uploadErr.message)
      return
    }
    const { data: updated, error: updateErr } = await supabase
      .from('tracks')
      .update({ audio_path: newPath })
      .eq('id', tr.id)
      .select('id')
    if (updateErr || !updated || updated.length === 0) {
      await removeMusic(supabase, [newPath])
      setReplacingTrackId(null)
      setTrackUploadError(updateErr?.message || t('common.somethingWrong'))
      return
    }
    // Den gamle fil er nu ikke i brug. Kan den ikke slettes, er det kun en overskydende fil og ikke en fejl for brugeren.
    await removeMusic(supabase, [oldPath])
    setReplacingTrackId(null)
    loadAll(session.user.id)
  }

  // Klassisk: oversætter en fejl fra upload af en sats til en besked
  function classicalUploadMessage(err, mp3) {
    if (err?.message === 'notMp3') return t('classical.upload.notMp3', { name: mp3?.name || '' })
    return err?.message || t('common.somethingWrong')
  }

  // Klassisk: tjekker de valgte filer. Returnerer en besked eller null.
  async function checkClassicalFiles({ mp3, wav }) {
    const maxBytes = CLASSICAL_MAX_UPLOAD_MB * 1024 * 1024
    const problems = {
      empty: 'dashboard.bulk.skipped.empty',
      tooBig: 'dashboard.bulk.skipped.tooBig',
      notWav: 'classical.upload.notWav',
      notMp3Name: 'classical.upload.skipped.notAudio',
    }
    for (const [kind, file] of [['mp3', mp3], ['wav', wav]]) {
      if (!file) continue
      const code = await checkClassicalFile(kind, file, maxBytes)
      if (code) return t(problems[code], { name: file.name, mb: (file.size / 1024 / 1024).toFixed(1), max: CLASSICAL_MAX_UPLOAD_MB })
    }
    return null
  }

  // Klassisk: uploader en hel sats (MP3 og evt. WAV i den private spand, preview i den offentlige) og opretter nummeret.
  // Klassisk: opretter et nyt værk på udgivelsen (bruges, når en hel mappe eller nogle filer bliver til et værk)
  async function createClassicalWork(release, { composer, title, catalogue, form }) {
    const position = worksFor(release.id).reduce((max, w) => Math.max(max, w.position || 0), 0) + 1
    const { data, error } = await supabase
      .from('works')
      .insert({ release_id: release.id, composer, title, catalogue: catalogue || null, form, position })
      .select('id')
      .single()
    if (error) return { error: error.message }
    return { id: data.id }
  }

  async function uploadOneClassicalTrack(release, { mp3, wav, title, artistId, workId, slot }, onStage) {
    const problem = await checkClassicalFiles({ mp3, wav })
    if (problem) return { ok: false, message: problem }
    const up = await uploadClassicalFiles(supabase, session.user.id, { mp3, wav, onStage })
    if (up.error) {
      await discardUploads(supabase, up.uploaded)
      return { ok: false, message: classicalUploadMessage(up.error, mp3) }
    }
    const { error: insertError } = await supabase.from('tracks').insert({
      release_id: release.id,
      title,
      audio_path: up.previewPath,
      full_mp3_path: up.mp3Key,
      full_wav_path: up.wavKey,
      duration_sec: up.seconds,
      work_id: workId,
      color: COLORS[slot % COLORS.length],
      artist_id: artistId || release.artist_id,
    })
    if (insertError) {
      await discardUploads(supabase, up.uploaded)
      return { ok: false, message: insertError.message }
    }
    return { ok: true }
  }

  // Klassisk: skifter MP3 (laver nyt preview og ny længde) eller WAV (kan også tilføjes, hvis der ingen er) på et nummer.
  // Samme rækkefølge som ved almindelig filudskiftning: upload det nye, peg nummeret på det, slet først derefter det gamle.
  async function replaceClassicalFile(tr, kind, file) {
    if (!file) return
    setTrackUploadError('')
    const problem = await checkClassicalFiles(kind === 'mp3' ? { mp3: file } : { wav: file })
    if (problem) {
      setTrackUploadError(problem)
      return
    }
    const ok = await confirm(t('classical.upload.replaceConfirm', { title: tr.title, kind: kind.toUpperCase(), name: file.name }), {
      label: t('dashboard.releases.replaceFile'),
    })
    if (!ok) return
    setReplacingTrackId(`${tr.id}:${kind}`)
    const up = await uploadClassicalFiles(supabase, session.user.id, kind === 'mp3' ? { mp3: file } : { wav: file })
    if (up.error) {
      await discardUploads(supabase, up.uploaded)
      setReplacingTrackId(null)
      setTrackUploadError(classicalUploadMessage(up.error, file))
      return
    }
    const changes = kind === 'mp3'
      ? { audio_path: up.previewPath, full_mp3_path: up.mp3Key, duration_sec: up.seconds }
      : { full_wav_path: up.wavKey }
    const { data: updated, error: updateErr } = await supabase.from('tracks').update(changes).eq('id', tr.id).select('id')
    if (updateErr || !updated || updated.length === 0) {
      await discardUploads(supabase, up.uploaded)
      setReplacingTrackId(null)
      setTrackUploadError(updateErr?.message || t('common.somethingWrong'))
      return
    }
    if (kind === 'mp3') {
      await removeMusic(supabase, [tr.audio_path])
      await removeFull(supabase, [tr.full_mp3_path])
    } else {
      await removeFull(supabase, [tr.full_wav_path])
    }
    setReplacingTrackId(null)
    loadAll(session.user.id)
  }

  // Uploader ét nummer til en udgivelse: først filen, så rækken i databasen. Fejler det andet,
  // fjernes den uploadede fil igen. Bruges af upload af flere numre på én gang.
  async function uploadOneTrack(release, { file, title, artistId, slot }) {
    const path = `${session.user.id}/${Date.now()}-${slot}-${safeFileName(file.name)}`
    const { error: uploadErr } = await uploadMusic(supabase, path, file)
    if (uploadErr) {
      const message = /maximum allowed size|too large|exceeded/i.test(uploadErr.message)
        ? tooBigMessage(file.size, t)
        : uploadErr.message
      return { ok: false, message }
    }
    const { error: insertError } = await supabase.from('tracks').insert({
      release_id: release.id,
      title,
      audio_path: path,
      color: COLORS[slot % COLORS.length],
      artist_id: artistId || release.artist_id,
    })
    if (insertError) {
      await removeMusic(supabase, [path])
      return { ok: false, message: insertError.message }
    }
    return { ok: true }
  }

  if (session === undefined || (session && !profile)) return <p className="notice">{t('common.loading')}</p>
  if (!profile) return null

  if (!canPublish(profile.role)) {
    return (
      <section>
        <h2>{t('nav.releases')}</h2>
        <p className="notice" style={{ marginTop: 12 }}>
          {t('dashboard.listenerBlocked')}
        </p>
        <p style={{ marginTop: 12 }}>
          <Link href="/account">{t('nav.account')}</Link>
        </p>
      </section>
    )
  }

  const artistLimitReached = artists.length >= MAX_ARTISTS

  return (
    <section>
      <h2>{t('nav.releases')} — {profile.display_name}</h2>

      {/* ----- Mine kunstnere ----- */}
      <div className="panel" style={{ marginTop: 20, marginBottom: 32 }}>
        <h3 style={{ fontSize: 16, marginBottom: 4 }}>
          {t('dashboard.artists.title', { count: artists.length, max: MAX_ARTISTS })}
        </h3>
        <p className="notice" style={{ marginBottom: 16 }}>{t('dashboard.artists.subtitle')}</p>

        {artists.length === 0 && (
          <p className="notice" style={{ marginBottom: 16 }}>{t('dashboard.artists.empty')}</p>
        )}

        {artists.map((a) =>
          editingArtistId === a.id ? (
            <div key={a.id} style={{ marginBottom: 16 }}>
              <div className="field">
                <label>{t('signup.name')}</label>
                <input maxLength={80} value={editArtistName} onChange={(e) => setEditArtistName(e.target.value)} />
              </div>
              <div className="field">
                <label>{t('dashboard.artists.bio')}</label>
                <textarea
                  maxLength={500}
                  value={editArtistBio}
                  onChange={(e) => setEditArtistBio(e.target.value)}
                  style={{ ...controlStyle, minHeight: 72, resize: 'vertical' }}
                />
              </div>
              <ImagePicker
                label={t('dashboard.imageLabel')}
                currentUrl={imagePublicUrl(supabase, a.image_path)}
                onChange={pickImage(setEditArtistImage)}
                disabled={savingArtist}
                hint={t('dashboard.imagePicker.hint', { max: MAX_IMAGE_MB })}
              />
              <Msg msg={artistError} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn" type="button" disabled={savingArtist} onClick={() => saveArtist(a)}>
                  {savingArtist ? t('common.saving') : t('common.save')}
                </button>
                <button className="btn ghost" type="button" onClick={() => setEditingArtistId(null)}>
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          ) : (
            <div className="track-row" key={a.id}>
              <div className="ttitle" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                {a.image_path && <Thumb url={imagePublicUrl(supabase, a.image_path)} radius={999} />}
                <div>
                  <Link href={`/artist/${a.id}`}>{a.name}</Link>
                  {a.bio && <div className="notice">{a.bio}</div>}
                  <div className="notice">
                    {t('dashboard.artists.releaseCount', {
                      count: releases.filter((r) => r.artist_id === a.id).length,
                    })}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn ghost" type="button" onClick={() => startEditArtist(a)}>
                  {t('common.edit')}
                </button>
                <button className="btn ghost" type="button" onClick={() => deleteArtist(a)}>
                  {t('common.delete')}
                </button>
              </div>
            </div>
          )
        )}

        <form onSubmit={createArtist} style={{ marginTop: 20 }}>
          <h4 style={{ fontSize: 15, marginBottom: 12 }}>{t('dashboard.artists.createTitle')}</h4>
          <div className="field">
            <label>{t('signup.name')}</label>
            <input
              maxLength={80}
              value={newArtistName}
              onChange={(e) => setNewArtistName(e.target.value)}
              disabled={artistLimitReached}
            />
          </div>
          <div className="field">
            <label>{t('dashboard.artists.bioOptional')}</label>
            <textarea
              maxLength={500}
              value={newArtistBio}
              onChange={(e) => setNewArtistBio(e.target.value)}
              disabled={artistLimitReached}
              style={{ ...controlStyle, minHeight: 72, resize: 'vertical' }}
            />
          </div>
          <ImagePicker
            label={t('dashboard.imageLabel')}
            currentUrl={null}
            onChange={pickImage(setNewArtistImage)}
            disabled={artistLimitReached}
            hint={t('dashboard.imagePicker.hint', { max: MAX_IMAGE_MB })}
          />
          {artistLimitReached && (
            <div className="error-msg">{t('dashboard.artists.limitReached', { max: MAX_ARTISTS })}</div>
          )}
          <Msg msg={artistError} />
          <button className="btn" type="submit" disabled={creatingArtist || artistLimitReached}>
            {creatingArtist ? t('common.saving') : t('dashboard.artists.createButton')}
          </button>
        </form>
      </div>

      {/* ----- Mine udgivelser ----- */}
      <div className="panel" style={{ marginBottom: 32 }}>
        <h3 style={{ fontSize: 16, marginBottom: 4 }}>
          {t('dashboard.releases.title', { count: releases.length })}
        </h3>
        <p className="notice" style={{ marginBottom: 16 }}>
          {t('dashboard.releases.limitsHint', {
            album: RELEASE_TYPE_LIMITS.album,
            ep: RELEASE_TYPE_LIMITS.ep,
            single: RELEASE_TYPE_LIMITS.single,
          })}
        </p>

        {releases.length === 0 && (
          <div className="empty-state" style={{ marginBottom: 16 }}>
            <p>{t('dashboard.releases.empty')}</p>
            {artists.length > 0 && (
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  const form = document.getElementById('create-release')
                  form?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  form?.querySelector('input')?.focus({ preventScroll: true })
                }}
              >
                {t('dashboard.releases.emptyAction')}
              </button>
            )}
          </div>
        )}

        {releases.map((r) => {
          const releaseTracks = tracksFor(r.id)
          const limit = RELEASE_TYPE_LIMITS[r.type]
          const isEditing = editingReleaseId === r.id

          return (
            <div key={r.id} style={{ marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid rgba(0,0,0,0.1)' }}>
              <div className="track-row" style={{ borderBottom: 'none', padding: '4px' }}>
                <div className="ttitle" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <Thumb url={imagePublicUrl(supabase, r.cover_path)} color={r.color} />
                  <div>
                    <Link href={`/release/${r.id}`}>{r.title}</Link>
                    <div className="notice">
                      {r.artists?.name || t('home.unknownArtist')} · {t(`type.${r.type}`)}
                      {r.genre ? ` · ${r.genre}` : ''} ·{' '}
                      {t('dashboard.releases.progress', { count: releaseTracks.length, limit })}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="btn ghost"
                    type="button"
                    onClick={() => (isEditing ? closeEditRelease() : startEditRelease(r))}
                  >
                    {isEditing ? t('common.close') : t('common.edit')}
                  </button>
                  <button className="btn ghost" type="button" onClick={() => deleteRelease(r)}>
                    {t('common.delete')}
                  </button>
                </div>
              </div>

              {isEditing && (
                <div style={{ marginTop: 12, paddingLeft: 4 }}>
                  <div className="field">
                    <label>{t('common.title')}</label>
                    <input maxLength={120} value={editReleaseTitle} onChange={(e) => setEditReleaseTitle(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>{t('common.type')}</label>
                    <select
                      style={controlStyle}
                      value={editReleaseType}
                      onChange={(e) => setEditReleaseType(e.target.value)}
                    >
                      {RELEASE_TYPES.map((value) => (
                        <option key={value} value={value}>{t(`type.${value}`)}</option>
                      ))}
                    </select>
                  </div>
                  {IS_CLASSICAL ? (
                    <div className="field">
                      <label>{t('dashboard.releases.genreLabel')}</label>
                      <input value={CLASSICAL_GENRE} disabled readOnly />
                    </div>
                  ) : (
                    <div className="field">
                      <label>{t('dashboard.releases.genreLabel')}</label>
                      <input
                        value={editReleaseGenre}
                        onChange={(e) => setEditReleaseGenre(e.target.value)}
                        placeholder={t('dashboard.releases.genrePlaceholder')}
                      />
                      <p className="notice" style={{ marginTop: 4 }}>{t('dashboard.releases.genreClassicalHint')}</p>
                    </div>
                  )}
                  <PriceFields type={editReleaseType} value={editPrice} onChange={setEditPrice} disabled={savingRelease} />
                  <ImagePicker
                    label={t('dashboard.coverArtLabel')}
                    currentUrl={imagePublicUrl(supabase, r.cover_path)}
                    onChange={pickImage(setEditReleaseImage)}
                    disabled={savingRelease}
                    hint={t('dashboard.imagePicker.hint', { max: MAX_IMAGE_MB })}
                  />
                  <Msg msg={releaseError} />
                  <button className="btn" type="button" disabled={savingRelease} onClick={() => saveRelease(r)}>
                    {savingRelease ? t('common.saving') : t('common.save')}
                  </button>

                  {IS_CLASSICAL && (
                    <WorksEditor
                      release={r}
                      works={worksFor(r.id)}
                      isAdmin={profile.role === 'admin'}
                      onChanged={() => loadAll(session.user.id)}
                    />
                  )}
                  {IS_CLASSICAL && (
                    <ScoreUpload
                      release={r}
                      title={releaseTracks.length > 1 ? (releaseTracks.find((x) => !x.score_pdf_path)?.title || '') : ''}
                      onChanged={() => loadAll(session.user.id)}
                    />
                  )}
                  <h4 style={{ fontSize: 14, margin: '24px 0 12px' }}>{t('dashboard.releases.tracksHeading')}</h4>
                  {releaseTracks.length === 0 && (
                    <p className="notice" style={{ marginBottom: 12 }}>{t('dashboard.releases.noTracksYet')}</p>
                  )}
                  {releaseTracks.map((tr, idx) => (
                    <div key={tr.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginBottom: 10, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <button
                          className="btn ghost"
                          type="button"
                          style={{ padding: '2px 10px' }}
                          aria-label={t('tracks.moveUp')}
                          disabled={reorderBusy || idx === 0}
                          onClick={() => moveTrack(r, idx, -1)}
                        >
                          ↑
                        </button>
                        <button
                          className="btn ghost"
                          type="button"
                          style={{ padding: '2px 10px' }}
                          aria-label={t('tracks.moveDown')}
                          disabled={reorderBusy || idx === releaseTracks.length - 1}
                          onClick={() => moveTrack(r, idx, 1)}
                        >
                          ↓
                        </button>
                      </div>
                      <div className="field" style={{ margin: 0, flex: '1 1 200px' }}>
                        <label>{idx + 1}. {t('common.title')}</label>
                        <input value={trackValue(tr, 'title')} onChange={(e) => setTrackField(tr, 'title', e.target.value)} />
                      </div>
                      <div className="field" style={{ margin: 0, flex: '1 1 160px' }}>
                        <label>{t('dashboard.releases.trackArtist')}</label>
                        <select
                          style={controlStyle}
                          value={trackValue(tr, 'artist_id')}
                          onChange={(e) => setTrackField(tr, 'artist_id', e.target.value)}
                        >
                          {!artists.some((a) => a.id === trackValue(tr, 'artist_id')) && (
                            <option value={trackValue(tr, 'artist_id')}>{tr.artists?.name || '?'}</option>
                          )}
                          {artists.map((a) => (
                            <option key={a.id} value={a.id}>{a.name}</option>
                          ))}
                        </select>
                      </div>
                      {IS_CLASSICAL && (
                        <div className="field" style={{ margin: 0, flex: '1 1 200px' }}>
                          <label>{t('works.trackWork')}</label>
                          <select
                            style={controlStyle}
                            value={trackValue(tr, 'work_id') || ''}
                            onChange={(e) => setTrackField(tr, 'work_id', e.target.value)}
                          >
                            <option value="">{t('works.noWork')}</option>
                            {worksFor(r.id).map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.composer}: {w.title}{w.catalogue ? `, ${w.catalogue}` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <button
                        className="btn ghost"
                        type="button"
                        disabled={!trackDirty(tr) || savingTrackId === tr.id}
                        onClick={() => saveTrack(tr)}
                      >
                        {savingTrackId === tr.id ? t('common.saving') : t('common.save')}
                      </button>
                      {IS_CLASSICAL ? (
                        <div className="track-file" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                            {t('dashboard.releases.fileFormat')}:{' '}
                            <strong>{[tr.full_mp3_path && 'MP3', tr.full_wav_path && 'WAV'].filter(Boolean).join(' + ') || t('classical.upload.previewOnly')}</strong>
                            {tr.duration_sec > 0 ? ` · ${Math.floor(tr.duration_sec / 60)}:${String(Math.round(tr.duration_sec % 60)).padStart(2, '0')}` : ''}
                          </span>
                          {[['mp3', 'classical.upload.replaceMp3'], ['wav', tr.full_wav_path ? 'classical.upload.replaceWav' : 'classical.upload.addWav']].map(([kind, label]) => (
                            <label key={kind} className={`btn ghost${replacingTrackId !== null ? ' disabled' : ''}`} style={{ cursor: 'pointer', textAlign: 'center' }}>
                              {replacingTrackId === `${tr.id}:${kind}` ? t('dashboard.releases.replacing') : t(label)}
                              <input
                                type="file"
                                accept={kind === 'mp3' ? '.mp3,audio/mpeg' : '.wav,audio/wav,audio/x-wav'}
                                disabled={replacingTrackId !== null}
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                  const f = e.target.files?.[0]
                                  e.target.value = ''
                                  replaceClassicalFile(tr, kind, f)
                                }}
                              />
                            </label>
                          ))}
                        </div>
                      ) : (
                      <div className="track-file" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                            {t('dashboard.releases.fileFormat')}:{' '}
                            <strong>{formatLabelFromPath(tr.audio_path) || '?'}</strong>
                            {isVideoPath(tr.audio_path) ? ` (${t('track.video').toLowerCase()})` : ''}
                          </span>
                          <label className={`btn ghost${replacingTrackId === tr.id ? ' disabled' : ''}`} style={{ cursor: 'pointer', textAlign: 'center' }}>
                            {replacingTrackId === tr.id ? t('dashboard.releases.replacing') : t('dashboard.releases.replaceFile')}
                            <input
                              type="file"
                              accept={REPLACE_ACCEPT}
                              disabled={replacingTrackId !== null}
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const f = e.target.files?.[0]
                                e.target.value = ''
                                replaceTrackFile(tr, f)
                              }}
                            />
                          </label>
                        </div>
                      )}
                      <button className="btn ghost" type="button" onClick={() => deleteTrack(tr)}>
                        {t('common.delete')}
                      </button>
                      {IS_CLASSICAL && (idx > 0 || tr.score_pdf_path) && (
                        <ScoreUpload release={r} track={tr} title={tr.title} onChanged={() => loadAll(session.user.id)} />
                      )}
                    </div>
                  ))}

                  <Msg msg={trackUploadError} />
                  {IS_CLASSICAL ? (
                    <ClassicalTrackUpload
                      key={r.id}
                      release={r}
                      artists={artists}
                      works={worksFor(r.id)}
                      existingCount={releaseTracks.length}
                      limit={limit}
                      maxMb={CLASSICAL_MAX_UPLOAD_MB}
                      uploadOne={(item, onStage) => uploadOneClassicalTrack(r, item, onStage)}
                      createWork={(fields) => createClassicalWork(r, fields)}
                      onFinished={() => loadAll(session.user.id)}
                    />
                  ) : (
                    <BulkTrackUpload
                      key={r.id}
                      release={r}
                      typeLabel={t(`type.${r.type}`)}
                      artists={artists}
                      existingCount={releaseTracks.length}
                      limit={limit}
                      maxMb={MAX_UPLOAD_MB}
                      uploadOne={(item) => uploadOneTrack(r, item)}
                      onFinished={() => loadAll(session.user.id)}
                    />
                  )}
                </div>
              )}
            </div>
          )
        })}

        {artists.length === 0 ? (
          <p className="notice" style={{ marginTop: 8 }}>{t('dashboard.releases.needArtistFirst')}</p>
        ) : (
          <form id="create-release" onSubmit={createRelease} style={{ marginTop: 20 }}>
            <h4 style={{ fontSize: 15, marginBottom: 12 }}>{t('dashboard.releases.createHeading')}</h4>
            <div className="field">
              <label>{t('dashboard.releases.artistLabel')}</label>
              <select style={controlStyle} value={newReleaseArtistId} onChange={(e) => setNewReleaseArtistId(e.target.value)}>
                {artists.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>{t('common.title')}</label>
              <input maxLength={120} value={newReleaseTitle} onChange={(e) => setNewReleaseTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>{t('common.type')}</label>
              <select style={controlStyle} value={newReleaseType} onChange={(e) => setNewReleaseType(e.target.value)}>
                {RELEASE_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {t('dashboard.releases.typeOption', { label: t(`type.${value}`), limit: RELEASE_TYPE_LIMITS[value] })}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>{t('dashboard.releases.genreLabel')}</label>
              {IS_CLASSICAL ? (
                <input value={CLASSICAL_GENRE} disabled readOnly />
              ) : (
                <>
                  <input
                    value={newReleaseGenre}
                    onChange={(e) => setNewReleaseGenre(e.target.value)}
                    placeholder={t('dashboard.releases.genrePlaceholder')}
                  />
                  <p className="notice" style={{ marginTop: 4 }}>{t('dashboard.releases.genreClassicalHint')}</p>
                  <p className="notice" style={{ marginTop: 4 }}>
                    <a href={`${CLASSICAL_SITE_URL}/dashboard`}>{t('dashboard.classicalLink')}</a>
                  </p>
                </>
              )}
            </div>
            <PriceFields type={newReleaseType} value={newPrice} onChange={setNewPrice} disabled={creatingRelease} />
            <ImagePicker
              label={t('dashboard.coverArtLabel')}
              currentUrl={null}
              onChange={pickImage(setNewReleaseImage)}
              hint={t('dashboard.imagePicker.hint', { max: MAX_IMAGE_MB })}
            />
            <Msg msg={releaseError} />
            <button className="btn" type="submit" disabled={creatingRelease}>
              {creatingRelease ? t('common.saving') : t('dashboard.releases.createButton')}
            </button>
          </form>
        )}
      </div>
    </section>
  )
}
