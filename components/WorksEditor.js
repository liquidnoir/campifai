'use client'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useLanguage } from './LanguageProvider'
import { useConfirm } from './ConfirmProvider'
import { controlStyle } from '../lib/shared'
import { guessWorkForm } from '../lib/works'

const FORM_OPTIONS = ['sonata', 'symphony', 'concerto', 'other']

// Værker på en klassisk udgivelse: komponist, værktitel og katalognummer. Satserne (numrene) hører under et værk,
// og det vælger man ved hvert nummer. Kun administratorer kan fremhæve et værk, så det dominerer forsiden.
//   release:   udgivelsen
//   works:     udgivelsens værker, sorteret
//   isAdmin:   må fremhæve
//   onChanged: kaldes, når noget er ændret, så listen hentes igen
export default function WorksEditor({ release, works, isAdmin, onChanged }) {
  const { t } = useLanguage()
  const confirm = useConfirm()
  const [composer, setComposer] = useState('')
  const [title, setTitle] = useState('')
  const [catalogue, setCatalogue] = useState('')
  const [form, setForm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [edits, setEdits] = useState({}) // { [workId]: { composer, title, catalogue } }

  const value = (w, field) => edits[w.id]?.[field] ?? w[field] ?? ''
  const setField = (w, field, v) => setEdits((prev) => ({ ...prev, [w.id]: { ...prev[w.id], [field]: v } }))
  const dirty = (w) => {
    const e = edits[w.id]
    if (!e) return false
    return ['composer', 'title', 'catalogue', 'form'].some((f) => e[f] !== undefined && e[f].trim() !== (w[f] || ''))
  }

  async function addWork(e) {
    e.preventDefault()
    setError('')
    const c = composer.trim()
    const ti = title.trim()
    if (!c || !ti) {
      setError(t('works.required'))
      return
    }
    setBusy(true)
    const position = works.reduce((max, w) => Math.max(max, w.position || 0), 0) + 1
    const { error: insertError } = await supabase
      .from('works')
      .insert({ release_id: release.id, composer: c, title: ti, catalogue: catalogue.trim() || null, form: form || guessWorkForm(ti), position })
    setBusy(false)
    if (insertError) {
      setError(insertError.message)
      return
    }
    setComposer('')
    setTitle('')
    setCatalogue('')
    setForm('')
    onChanged()
  }

  async function saveWork(w) {
    setError('')
    const c = value(w, 'composer').trim()
    const ti = value(w, 'title').trim()
    if (!c || !ti) {
      setError(t('works.required'))
      return
    }
    setBusy(true)
    const { error: updateError } = await supabase
      .from('works')
      .update({ composer: c, title: ti, catalogue: value(w, 'catalogue').trim() || null, form: value(w, 'form') || 'other' })
      .eq('id', w.id)
    setBusy(false)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setEdits((prev) => {
      const next = { ...prev }
      delete next[w.id]
      return next
    })
    onChanged()
  }

  async function move(index, delta) {
    const other = works[index + delta]
    const mine = works[index]
    if (!other || !mine) return
    setBusy(true)
    setError('')
    // Byt plads; er tallene ens (nyoprettede værker), nummereres alle forfra
    const order = works.map((w) => w.id)
    ;[order[index], order[index + delta]] = [order[index + delta], order[index]]
    const results = await Promise.all(order.map((id, i) => supabase.from('works').update({ position: i + 1 }).eq('id', id)))
    setBusy(false)
    const failed = results.find((r) => r.error)
    if (failed) {
      setError(failed.error.message)
      return
    }
    onChanged()
  }

  async function removeWork(w) {
    const ok = await confirm(t('works.deleteConfirm', { title: w.title }), { label: t('common.delete'), danger: true })
    if (!ok) return
    setBusy(true)
    setError('')
    const { error: deleteError } = await supabase.from('works').delete().eq('id', w.id)
    setBusy(false)
    if (deleteError) {
      setError(deleteError.message)
      return
    }
    onChanged()
  }

  async function toggleFeatured(w) {
    setBusy(true)
    setError('')
    const { error: rpcError } = await supabase.rpc('set_featured_work', { p_work_id: w.id, p_featured: !w.featured })
    setBusy(false)
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    onChanged()
  }

  return (
    <div className="works-editor" style={{ marginTop: 24 }}>
      <h4 style={{ fontSize: 14, margin: '0 0 6px' }}>{t('works.heading')}</h4>
      <p className="notice" style={{ marginBottom: 12 }}>{t('works.hint')}</p>

      {works.length === 0 && <p className="notice" style={{ marginBottom: 12 }}>{t('works.none')}</p>}
      {works.map((w, i) => (
        <div key={w.id} className="work-edit-row" style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <button className="btn ghost" type="button" style={{ padding: '2px 10px' }} aria-label={t('tracks.moveUp')} disabled={busy || i === 0} onClick={() => move(i, -1)}>↑</button>
            <button className="btn ghost" type="button" style={{ padding: '2px 10px' }} aria-label={t('tracks.moveDown')} disabled={busy || i === works.length - 1} onClick={() => move(i, 1)}>↓</button>
          </div>
          <div className="field" style={{ margin: 0, flex: '1 1 150px' }}>
            <label>{t('works.composer')}</label>
            <input value={value(w, 'composer')} maxLength={120} onChange={(e) => setField(w, 'composer', e.target.value)} />
          </div>
          <div className="field" style={{ margin: 0, flex: '2 1 220px' }}>
            <label>{t('works.title')}</label>
            <input value={value(w, 'title')} maxLength={200} onChange={(e) => setField(w, 'title', e.target.value)} />
          </div>
          <div className="field" style={{ margin: 0, flex: '1 1 120px' }}>
            <label>{t('works.catalogue')}</label>
            <input value={value(w, 'catalogue')} maxLength={60} onChange={(e) => setField(w, 'catalogue', e.target.value)} />
          </div>
          <div className="field" style={{ margin: 0, flex: '1 1 130px' }}>
            <label>{t('works.form')}</label>
            <select style={controlStyle} value={value(w, 'form') || 'other'} onChange={(e) => setField(w, 'form', e.target.value)}>
              {FORM_OPTIONS.map((f) => (
                <option key={f} value={f}>{t(`works.form.${f}`)}</option>
              ))}
            </select>
          </div>
          <button className="btn ghost" type="button" disabled={busy || !dirty(w)} onClick={() => saveWork(w)}>{t('common.save')}</button>
          {isAdmin && (
            <button className="btn ghost" type="button" disabled={busy} aria-pressed={w.featured} onClick={() => toggleFeatured(w)}>
              {w.featured ? t('works.unfeature') : t('works.feature')}
            </button>
          )}
          <button className="btn ghost" type="button" disabled={busy} onClick={() => removeWork(w)}>{t('common.delete')}</button>
        </div>
      ))}

      <form onSubmit={addWork} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 8 }}>
        <div className="field" style={{ margin: 0, flex: '1 1 150px' }}>
          <label htmlFor={`wk-c-${release.id}`}>{t('works.composer')}</label>
          <input id={`wk-c-${release.id}`} value={composer} maxLength={120} onChange={(e) => setComposer(e.target.value)} placeholder={t('works.composerPlaceholder')} />
        </div>
        <div className="field" style={{ margin: 0, flex: '2 1 220px' }}>
          <label htmlFor={`wk-t-${release.id}`}>{t('works.title')}</label>
          <input id={`wk-t-${release.id}`} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder={t('works.titlePlaceholder')} />
        </div>
        <div className="field" style={{ margin: 0, flex: '1 1 120px' }}>
          <label htmlFor={`wk-n-${release.id}`}>{t('works.catalogue')}</label>
          <input id={`wk-n-${release.id}`} value={catalogue} maxLength={60} onChange={(e) => setCatalogue(e.target.value)} placeholder={t('works.cataloguePlaceholder')} />
        </div>
        <div className="field" style={{ margin: 0, flex: '1 1 130px' }}>
          <label htmlFor={`wk-f-${release.id}`}>{t('works.form')}</label>
          <select id={`wk-f-${release.id}`} style={controlStyle} value={form || guessWorkForm(title)} onChange={(e) => setForm(e.target.value)}>
            {FORM_OPTIONS.map((f) => (
              <option key={f} value={f}>{t(`works.form.${f}`)}</option>
            ))}
          </select>
        </div>
        <button className="btn" type="submit" disabled={busy}>{t('works.add')}</button>
      </form>
      {error && <div className="error-msg">{error}</div>}
    </div>
  )
}
