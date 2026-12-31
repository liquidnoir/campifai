'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { useBuyIntent } from '../../lib/useBuyIntent'
import { useLanguage } from '../../components/LanguageProvider'

export default function Signup() {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const { buying, query, next } = useBuyIntent()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password || !displayName.trim()) {
      setError(t('signup.fillFields'))
      return
    }
    if (password.length < 6) {
      setError(t('signup.passwordTooShort'))
      return
    }
    if (!accepted) {
      setError(t('signup.mustAccept'))
      return
    }
    setLoading(true)
    const { data, error: signUpError } = await supabase.auth.signUp({ email, password })
    if (signUpError) {
      setError(signUpError.message)
      setLoading(false)
      return
    }
    if (data.user) {
      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        // Alle starter som lyttere. Kun en admin kan give en bruger en anden rolle.
        role: 'listener',
        display_name: displayName.trim(),
      })
      if (profileError) {
        setError(profileError.message)
        setLoading(false)
        return
      }
    }
    setLoading(false)
    router.push(next)
  }

  return (
    <section>
      <h2>{t('signup.title')}</h2>
      {buying && <p style={{ marginTop: 10 }}>{t('signup.toBuy')}</p>}
      <form onSubmit={handleSubmit} className="panel" style={{ maxWidth: 420, marginTop: 18 }}>
        <div className="field">
          <label htmlFor="name">{t('signup.name')}</label>
          <input id="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="email">{t('login.email')}</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pw">{t('login.password')}</label>
          <input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14, marginBottom: 14 }}>
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            style={{ marginTop: 3 }}
          />
          <span>
            {t('signup.accept.before')}{' '}
            <Link href="/terms" target="_blank" style={{ textDecoration: 'underline' }}>{t('signup.accept.terms')}</Link>{' '}
            {t('signup.accept.and')}{' '}
            <Link href="/privacy" target="_blank" style={{ textDecoration: 'underline' }}>{t('signup.accept.privacy')}</Link>
          </span>
        </label>
        {error && <div className="error-msg">{error}</div>}
        <button className="btn" type="submit" disabled={loading}>
          {loading ? t('signup.creating') : t('signup.title')}
        </button>
      </form>
      <p style={{ marginTop: 18 }}>
        {t('signup.haveAccount')}{' '}
        <Link href={`/login${query}`} style={{ textDecoration: 'underline' }}>{t('login.title')}</Link>
      </p>
    </section>
  )
}
