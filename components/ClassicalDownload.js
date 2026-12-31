'use client'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { downloadClassicalPackage } from '../lib/classicalPackage'
import { logDownload } from '../lib/logDownload'
import { useLanguage } from './LanguageProvider'

// Download af en købt klassisk udgivelse: musik og partitur i én pakke
export default function ClassicalDownload({ release, tracks }) {
  const { t, lang } = useLanguage()
  const [busy, setBusy] = useState('')
  const [mb, setMb] = useState(0)
  const [error, setError] = useState('')
  const formats = tracks.some((tr) => tr.full_wav_path) ? ['mp3', 'wav'] : ['mp3']

  async function start(format) {
    setBusy(format)
    setMb(0)
    setError('')
    try {
      await downloadClassicalPackage(supabase, { release, format, lang, onProgress: setMb })
      logDownload(supabase, { scope: 'release', releaseId: release.id, format, trackCount: tracks.length })
    } catch (err) {
      console.error('download', err)
      setError(t('package.failed'))
    }
    setBusy('')
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {formats.map((format) => (
          <button key={format} className="btn" type="button" disabled={Boolean(busy)} onClick={() => start(format)}>
            {busy === format
              ? t('package.fetching', { mb: Math.round(mb) })
              : formats.length > 1
                ? t(`package.download.${format}`)
                : t('package.download')}
          </button>
        ))}
      </div>
      <p className="notice" style={{ marginTop: 8 }}>{t(release.score_pdf_path ? 'package.contents' : 'package.noScore')}</p>
      {error && <div className="error-msg" role="alert">{error}</div>}
    </div>
  )
}
