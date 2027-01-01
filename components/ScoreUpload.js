'use client'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { checkClassicalFile, removeFull, uploadFull } from '../lib/classicalFiles'
import { useLanguage } from './LanguageProvider'

const MAX_SCORE_MB = 50

// Partitur (PDF) på en klassisk udgivelse. Filen gemmes privat og følger med musikken, når man køber.
// Med "track" gælder partituret kun det nummer (en anden version med sine egne noder).
export default function ScoreUpload({ release, track, onChanged }) {
  const row = track || release
  const table = track ? 'tracks' : 'releases'
  const { t } = useLanguage()
  const [progress, setProgress] = useState(null) // 0..1, mens der uploades
  const [error, setError] = useState('')

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    const problem = await checkClassicalFile('pdf', file, MAX_SCORE_MB * 1024 * 1024)
    if (problem) {
      setError(t(problem === 'tooBig' ? 'score.tooBig' : 'score.notPdf', { max: MAX_SCORE_MB }))
      return
    }
    setProgress(0)
    const up = await uploadFull(supabase, 'pdf', file, setProgress)
    if (up.error) {
      setError(up.error.message)
      setProgress(null)
      return
    }
    const { error: saveError } = await supabase.from(table).update({ score_pdf_path: up.key }).eq('id', row.id)
    if (saveError) {
      await removeFull(supabase, [up.key])
      setError(saveError.message)
      setProgress(null)
      return
    }
    if (row.score_pdf_path) await removeFull(supabase, [row.score_pdf_path])
    setProgress(null)
    onChanged()
  }

  return (
    <div style={{ marginTop: track ? 0 : 24, flexBasis: track ? '100%' : undefined, marginBottom: track ? 12 : 0 }}>
      <h4 style={{ fontSize: 14, margin: '0 0 8px' }}>{track ? `${t('score.heading')}: ${track.title}` : t('score.heading')}</h4>
      <p className="notice" style={{ marginBottom: 10 }}>{t(row.score_pdf_path ? 'score.present' : track ? 'score.trackMissing' : 'score.missing')}</p>
      <input
        type="file"
        accept="application/pdf,.pdf"
        aria-label={t('score.heading')}
        disabled={progress !== null}
        onChange={handleFile}
      />
      {progress !== null && <p className="notice">{t('score.uploading', { pct: Math.round(progress * 100) })}</p>}
      {error && <div className="error-msg">{error}</div>}
    </div>
  )
}
