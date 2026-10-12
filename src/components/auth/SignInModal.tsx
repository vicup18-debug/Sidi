import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'

import markLogo from '../../../Mark.svg'
import { useAuth } from '@/context/useAuth'
import { ApiError } from '@/lib/api'

export function SignInModal({ onClose, onCreateAccount, onSuccess, intent = 'sign-in' }: { onClose: () => void; onCreateAccount: () => void; onSuccess?: () => void; intent?: 'sign-in' | 'create-account' }) {
  const { login } = useAuth()
  const [step, setStep] = useState<'identifier' | 'password'>('identifier')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  function continueWithIdentifier(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!email.includes('@')) {
      setError('Enter an email address. Phone sign-in is not available yet.')
      return
    }
    if (intent === 'create-account') {
      onCreateAccount()
      return
    }
    setStep('password')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login({ email, password })
      onClose()
      onSuccess?.()
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Unable to sign in. Check that the API is running.')
    } finally {
      setSubmitting(false)
    }
  }

  return createPortal(
    <div className="account-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="account-modal sign-in-modal" role="dialog" aria-modal="true" aria-labelledby="sign-in-title">
        <button className="account-modal-close" aria-label="Close sign in form" onClick={onClose}><X /></button>
        <div className="account-logo"><img src={markLogo} alt="Sidi and Sons" /></div>
        {step === 'identifier' ? (
          <>
            <h2 id="sign-in-title">Welcome to Sidi &amp; Sons</h2>
            <p>Use your phone number or email to sign in or create an account.</p>
            <form onSubmit={continueWithIdentifier}>
              <label><span>Phone number or email</span><input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="0803 123 4567" autoComplete="username" required autoFocus /></label>
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="account-continue" type="submit">Continue</button>
            </form>
            <div className="auth-divider"><span>or</span></div>
            <button className="google-auth-button" type="button"><span aria-hidden="true">G</span>Continue with Google</button>
            <p className="auth-terms">By continuing, you agree to our Terms and Privacy policy.</p>
            <p className="auth-switch-copy">New to Sidi &amp; Sons? <button type="button" onClick={onCreateAccount}>Create an account</button></p>
          </>
        ) : (
          <>
            <h2 id="sign-in-title">Welcome back</h2>
            <p>Enter your password to sign in as {email}.</p>
            <form onSubmit={submit}>
              <label><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" autoComplete="current-password" minLength={8} required autoFocus /></label>
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="account-continue" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</button>
            </form>
            <p className="auth-switch-copy">New to Sidi &amp; Sons? <button type="button" onClick={onCreateAccount}>Create an account</button></p>
          </>
        )}
      </section>
    </div>,
    document.body,
  )
}
