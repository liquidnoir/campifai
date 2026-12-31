'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { useBuyIntent } from '../../lib/useBuyIntent'
import { useLanguage } from '../../components/LanguageProvider'

export default function Login() {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const { buying, query, next } = useBuyIntent()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError(t('login.fillFields'))
      return
    }
    setLoading(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (signInError) {
      setError(signInError.message)
      return
    }
    router.push(next)
  }

  return (
    <section>
      <h2>{t('login.title')}</h2>
      {buying && <p style={{ marginTop: 10 }}>{t('login.toBuy')}</p>}
      <form onSubmit={handleSubmit} className="panel" style={{ maxWidth: 420, marginTop: 18 }}>
        <div className="field">
          <label htmlFor="email">{t('login.email')}</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pw">{t('login.password')}</label>
          <input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <div className="error-msg">{error}</div>}
        <button className="btn" type="submit" disabled={loading}>
          {loading ? t('login.loggingIn') : t('login.title')}
        </button>
      </form>
      <p style={{ marginTop: 18 }}>
        {t('login.noAccount')}{' '}
        <Link href={`/signup${query}`} style={{ textDecoration: 'underline' }}>{t('signup.title')}</Link>
      </p>
      <p style={{ marginTop: 14 }}>
        <Link href="/forgot-password">{t('login.forgot')}</Link>
      </p>
    </section>
  )
}
