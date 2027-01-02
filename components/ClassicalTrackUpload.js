'use client'
import { useRef, useState } from 'react'
import { useLanguage } from './LanguageProvider'
import { controlStyle } from '../lib/shared'
import { formatMb } from '../lib/bulkUpload'
import { mergeIntoQueue, planClassicalSelection } from '../lib/classicalPlan'
import { guessWorkForm, splitFolderName, workLabel } from '../lib/works'

// Upload af klassiske satser: MP3- og WAV-filer vælges samlet. En MP3 og en WAV med samme filnavn hører til samme sats.
// MP3 er påkrævet (den bruges til det automatiske 90 sekunders preview og som download), WAV er valgfri.
//
//   release, artists, works:  udgivelsen, kunstnerne og udgivelsens værker
//   existingCount, limit:     antal satser nu, og hvor mange udgivelsens type højst må have
//   maxMb:                    største filstørrelse i MB
//   uploadOne:                async (item, onStage) => ({ ok: true }) | ({ ok: false, message })
//   createWork:               async ({ composer, title, catalogue, form }) => ({ id }) | ({ error })
// Hele mapper: mappens navn bliver et nyt værk, og filerne bliver dets satser (i filnavnenes rækkefølge).
//   onFinished:               kaldes, når en omgang er færdig
export default function ClassicalTrackUpload({ release, artists, works, existingCount, limit, maxMb, uploadOne, createWork, onFinished }) {
  const { t, lang } = useLanguage()
  const [queue, setQueue] = useState([]) // { key, title, mp3, wav, artistId, workId, status, error, stage }
  const [notes, setNotes] = useState([])
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [defaultWorkId, setDefaultWorkId] = useState('')
  const [newWork, setNewWork] = useState(null) // { composer, title, catalogue, form, id? } når filerne skal blive et nyt værk
  const inputRef = useRef(null)

  const slotsLeft = Math.max(0, limit - existingCount - queue.length)
  const atLimit = existingCount >= limit

  function describe({ file, reason }) {
    if (reason === 'tooBig') return t('dashboard.bulk.skipped.tooBig', { name: file.name, mb: formatMb(file.size, lang), max: maxMb })
    if (reason === 'notAudio') return t('classical.upload.skipped.notAudio', { name: file.name })
    if (reason === 'empty') return t('dashboard.bulk.skipped.empty', { name: file.name })
    return null
  }

  function handleFiles(event) {
    const chosen = [...event.target.files]
    event.target.value = ''
    if (chosen.length === 0) return
    setMessage(null)
    const seen = new Set()
    for (const item of queue) for (const f of [item.mp3, item.wav]) if (f) seen.add(`${f.name}|${f.size}|${f.lastModified}`)
    // En enkelt fil, der mangler til et nummer i køen, optager ikke en ny plads
    const slots = chosen.length === 1 && queue.some((it) => !it.mp3 || !it.wav) ? Math.max(1, slotsLeft) : slotsLeft
    const { items, rejected } = planClassicalSelection({ files: chosen, slots, maxBytes: maxMb * 1024 * 1024, seenKeys: seen })
    const lines = rejected.map(describe).filter(Boolean)
    const overLimit = rejected.filter((r) => r.reason === 'limit').length
    if (overLimit > 0) lines.push(t('dashboard.bulk.skipped.limit', { count: overLimit, type: t(`type.${release.type}`), limit }))
    setNotes(lines)
    setQueue((prev) =>
      mergeIntoQueue(prev, items.map((it) => ({ ...it, artistId: release.artist_id, workId: defaultWorkId, status: 'ready', error: '', stage: '' })))
    )
  }

  // En hel mappe: mappens navn giver værkets titel (og gerne komponisten), filerne bliver satserne
  function handleFolder(event) {
    const all = [...event.target.files]
    event.target.value = ''
    const chosen = all.filter((f) => /\.(mp3|wav)$/i.test(f.name) && !f.name.startsWith('.'))
    if (chosen.length === 0) {
      setNotes([t('classical.folder.noAudio')])
      return
    }
    setMessage(null)
    const folderName = String(all[0]?.webkitRelativePath || '').split('/')[0]
    const { items, rejected } = planClassicalSelection({ files: chosen, slots: slotsLeft, maxBytes: maxMb * 1024 * 1024, seenKeys: new Set() })
    const lines = rejected.map(describe).filter(Boolean)
    const overLimit = rejected.filter((r) => r.reason === 'limit').length
    if (overLimit > 0) lines.push(t('dashboard.bulk.skipped.limit', { count: overLimit, type: t(`type.${release.type}`), limit }))
    setNotes(lines)
    setQueue(items.map((it) => ({ ...it, artistId: release.artist_id, workId: '', status: 'ready', error: '', stage: '' })))
    const { composer, title } = splitFolderName(folderName)
    setNewWork({ composer, title, catalogue: '', form: guessWorkForm(title), id: null })
  }

  function toggleNewWork(on) {
    if (!on) return setNewWork(null)
    const title = queue[0]?.title || ''
    setNewWork({ composer: '', title, catalogue: '', form: guessWorkForm(title), id: null })
  }
  const setWorkField = (field, value) => setNewWork((prev) => ({ ...prev, [field]: value }))

  // Vælg eller skift den ene fil på et nummer i køen
  function pickFile(key, kind, event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const problem = !new RegExp(`\\.${kind}$`, 'i').test(file.name)
      ? t(kind === 'mp3' ? 'classical.upload.notMp3' : 'classical.upload.notWav', { name: file.name })
      : file.size > maxMb * 1024 * 1024
        ? describe({ file, reason: 'tooBig' })
        : ''
    update(key, problem ? { status: 'error', error: problem } : { [kind]: file, status: 'ready', error: '' })
  }

  const update = (key, patch) => setQueue((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)))
  const remove = (key) => setQueue((prev) => prev.filter((it) => it.key !== key))

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy || queue.length === 0) return
    setMessage(null)
    if (queue.some((it) => !it.title.trim())) {
      setMessage({ type: 'error', text: t('dashboard.bulk.needTitles') })
      return
    }
    const missing = queue.find((it) => !it.mp3)
    if (missing) {
      setMessage({ type: 'error', text: t('classical.upload.needMp3', { title: missing.title }) })
      return
    }
    let workId = null
    if (newWork) {
      if (!newWork.composer.trim()) return setMessage({ type: 'error', text: t('classical.folder.needComposer') })
      if (!newWork.title.trim()) return setMessage({ type: 'error', text: t('classical.folder.needTitle') })
    }
    setBusy(true)
    if (newWork) {
      workId = newWork.id
      if (!workId) {
        const created = await createWork({ composer: newWork.composer.trim(), title: newWork.title.trim(), catalogue: newWork.catalogue.trim(), form: newWork.form })
        if (!created?.id) {
          setBusy(false)
          setMessage({ type: 'error', text: created?.error || t('common.somethingWrong') })
          return
        }
        workId = created.id
        setNewWork((prev) => ({ ...prev, id: workId })) // gentager man upload efter en fejl, lægges satserne i samme værk
      }
    }
    const todo = [...queue]
    let added = 0
    let failed = 0
    for (let i = 0; i < todo.length; i++) {
      const item = todo[i]
      setProgress({ current: i + 1, total: todo.length })
      update(item.key, { status: 'uploading', error: '', stage: '' })
      let result
      try {
        result = await uploadOne(
          { mp3: item.mp3, wav: item.wav, title: item.title.trim(), artistId: item.artistId, workId: workId || item.workId || null, slot: existingCount + added },
          (label, fraction) => update(item.key, { stage: stageText(label, fraction) })
        )
      } catch (err) {
        result = { ok: false, message: err?.message || t('common.somethingWrong') }
      }
      if (result?.ok) {
        added++
        remove(item.key)
      } else {
        failed++
        update(item.key, { status: 'error', error: result?.message || t('common.somethingWrong'), stage: '' })
      }
    }
    setProgress(null)
    setBusy(false)
    if (failed === 0) setNewWork(null)
    setMessage(
      failed === 0
        ? { type: 'ok', text: t(added === 1 ? 'dashboard.bulk.result.ok_one' : 'dashboard.bulk.result.ok_other', { count: added }) }
        : { type: 'error', text: t('dashboard.bulk.result.partial', { ok: added, failed }) }
    )
    await onFinished?.()
  }

  function stageText(label, fraction) {
    if (label === 'preview') return t('classical.upload.stage.preview')
    const pct = Math.round((fraction || 0) * 100)
    return t(label === 'wav' ? 'classical.upload.stage.wav' : 'classical.upload.stage.mp3', { pct })
  }

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
      <h4 style={{ fontSize: 14, marginBottom: 12 }}>{t('classical.upload.heading')}</h4>

      {works.length > 0 && !newWork && (
        <div className="field">
          <label>{t('classical.upload.defaultWork')}</label>
          <select style={controlStyle} value={defaultWorkId} disabled={busy} onChange={(e) => setDefaultWorkId(e.target.value)}>
            <option value="">{t('works.noWork')}</option>
            {works.map((w) => (
              <option key={w.id} value={w.id}>{w.composer}: {workLabel(w)}</option>
            ))}
          </select>
        </div>
      )}

      <div className="field">
        <label>{t('classical.folder.choose')}</label>
        <input type="file" webkitdirectory="" directory="" multiple disabled={busy || slotsLeft === 0} onChange={handleFolder} />
        <div className="notice" style={{ marginTop: 6 }}>{t('classical.folder.hint')}</div>
      </div>

      <div className="field">
        <label>{t('classical.upload.fileLabel')}</label>
        <input ref={inputRef} type="file" multiple accept=".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav" disabled={busy || slotsLeft === 0} onChange={handleFiles} />
        <div className="notice" style={{ marginTop: 6 }}>{t('classical.upload.hint', { max: maxMb })}</div>
        {!atLimit && slotsLeft > 0 && (
          <div className="notice" style={{ marginTop: 4 }}>
            {t('dashboard.bulk.slotsLeft', { count: slotsLeft, type: t(`type.${release.type}`) })}
          </div>
        )}
      </div>

      {atLimit && <div className="error-msg">{t('dashboard.releases.atLimit', { type: t(`type.${release.type}`), limit })}</div>}
      {notes.map((line, i) => (
        <div className="error-msg" key={i}>{line}</div>
      ))}

      {queue.length > 0 && createWork && (
        <div className="panel" style={{ padding: 12, marginBottom: 8 }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={!!newWork} disabled={busy} onChange={(e) => toggleNewWork(e.target.checked)} />
            {t('classical.folder.newWork')}
          </label>
          {newWork && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 10 }}>
              <div className="field" style={{ margin: 0, flex: '1 1 150px' }}>
                <label>{t('works.composer')}</label>
                <input value={newWork.composer} maxLength={120} disabled={busy || !!newWork.id} placeholder={t('works.composerPlaceholder')} onChange={(e) => setWorkField('composer', e.target.value)} />
              </div>
              <div className="field" style={{ margin: 0, flex: '2 1 220px' }}>
                <label>{t('works.title')}</label>
                <input value={newWork.title} maxLength={200} disabled={busy || !!newWork.id} onChange={(e) => setNewWork((prev) => ({ ...prev, title: e.target.value, form: prev.formTouched ? prev.form : guessWorkForm(e.target.value) }))} />
              </div>
              <div className="field" style={{ margin: 0, flex: '1 1 120px' }}>
                <label>{t('works.catalogue')}</label>
                <input value={newWork.catalogue} maxLength={60} disabled={busy || !!newWork.id} placeholder={t('works.cataloguePlaceholder')} onChange={(e) => setWorkField('catalogue', e.target.value)} />
              </div>
              <div className="field" style={{ margin: 0, flex: '1 1 130px' }}>
                <label>{t('works.form')}</label>
                <select style={controlStyle} value={newWork.form} disabled={busy || !!newWork.id} onChange={(e) => setNewWork((prev) => ({ ...prev, form: e.target.value, formTouched: true }))}>
                  {['sonata', 'symphony', 'concerto', 'other'].map((f) => (
                    <option key={f} value={f}>{t(`works.form.${f}`)}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {queue.map((item, index) => (
        <div className="panel" key={item.key} style={{ padding: 12, marginBottom: 8 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="field" style={{ margin: 0, flex: '1 1 220px' }}>
              <label>{existingCount + index + 1}. {t('common.title')}</label>
              <input value={item.title} disabled={busy} onChange={(e) => update(item.key, { title: e.target.value })} />
            </div>
            {works.length > 0 && !newWork && (
              <div className="field" style={{ margin: 0, flex: '1 1 200px' }}>
                <label>{t('works.trackWork')}</label>
                <select style={controlStyle} disabled={busy} value={item.workId} onChange={(e) => update(item.key, { workId: e.target.value })}>
                  <option value="">{t('works.noWork')}</option>
                  {works.map((w) => (
                    <option key={w.id} value={w.id}>{w.composer}: {workLabel(w)}</option>
                  ))}
                </select>
              </div>
            )}
            {artists.length > 1 && (
              <div className="field" style={{ margin: 0, flex: '1 1 160px' }}>
                <label>{t('dashboard.releases.trackArtist')}</label>
                <select style={controlStyle} disabled={busy} value={item.artistId} onChange={(e) => update(item.key, { artistId: e.target.value })}>
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            )}
            <button className="btn ghost" type="button" disabled={busy} aria-label={t('dashboard.bulk.remove')} onClick={() => remove(item.key)}>
              ✕
            </button>
          </div>
          {['mp3', 'wav'].map((kind) => (
            <div key={kind} style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
              <span className="notice" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {item[kind] ? (
                  `✓ ${kind.toUpperCase()}: ${item[kind].name} · ${formatMb(item[kind].size, lang)} MB`
                ) : kind === 'mp3' ? (
                  <span style={{ color: 'var(--danger, #b8452b)' }}>{t('classical.upload.noMp3')}</span>
                ) : (
                  t('classical.upload.noWav')
                )}
              </span>
              <label className="btn ghost" style={{ cursor: 'pointer', flexShrink: 0 }}>
                {t(`classical.upload.${item[kind] ? 'change' : 'choose'}`, { kind: kind.toUpperCase() })}
                <input type="file" accept={kind === 'mp3' ? '.mp3,audio/mpeg' : '.wav,audio/wav,audio/x-wav'} disabled={busy} style={{ display: 'none' }} onChange={(e) => pickFile(item.key, kind, e)} />
              </label>
            </div>
          ))}
          {item.status === 'uploading' && <div className="notice" style={{ marginTop: 6 }}>{item.stage || t('dashboard.bulk.statusUploading')}</div>}
          {item.status === 'error' && <div className="error-msg" style={{ marginTop: 6 }}>{item.error}</div>}
        </div>
      ))}

      {message && (message.type === 'error' ? (
        <div className="error-msg">{message.text}</div>
      ) : (
        <div className="notice" role="status">{message.text}</div>
      ))}

      {queue.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <button className="btn" type="submit" disabled={busy}>
            {busy && progress
              ? t('dashboard.bulk.uploading', { current: progress.current, total: progress.total })
              : t(queue.length === 1 ? 'dashboard.bulk.upload_one' : 'dashboard.bulk.upload_other', { count: queue.length })}
          </button>
          <button className="btn ghost" type="button" disabled={busy} onClick={() => { setQueue([]); setNotes([]); setMessage(null); setNewWork(null) }}>
            {t('dashboard.bulk.clear')}
          </button>
        </div>
      )}
    </form>
  )
}
