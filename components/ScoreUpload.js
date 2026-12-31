'use client'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { checkClassicalFile, removeFull, uploadFull } from '../lib/classicalFiles'
import { useLanguage } from './LanguageProvider'

const MAX_SCORE_MB = 50

// Partitur (PDF) på en klassisk udgivelse. Filen gemmes privat og følger med musikken, når man køber.
export default function ScoreUpload({ release, onChanged }) {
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
    const { error: saveError } = await supabase.from('releases').update({ score_pdf_path: up.key }).eq('id', release.id)
    if (saveError) {
      await removeFull(supabase, [up.key])
      setError(saveError.message)
      setProgress(null)
      return
    }
    if (release.score_pdf_path) await removeFull(supabase, [release.score_pdf_path])
    setProgress(null)
    onChanged()
  }

  return (
    <div style={{ marginTop: 24 }}>
      <h4 style={{ fontSize: 14, margin: '0 0 8px' }}>{t('score.heading')}</h4>
      <p className="notice" style={{ marginBottom: 10 }}>{t(release.score_pdf_path ? 'score.present' : 'score.missing')}</p>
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
