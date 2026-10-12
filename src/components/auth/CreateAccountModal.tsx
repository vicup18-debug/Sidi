import { Tag, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'

import markLogo from '../../../Mark.svg'
import { useAuth } from '@/context/useAuth'
import { ApiError } from '@/lib/api'
import { defaultNotificationPreferences, writeNotificationPreferences } from '@/lib/notification-preferences'

export function CreateAccountModal({ onClose, onSignIn, onSuccess }: { onClose: () => void; onSignIn: () => void; onSuccess?: () => void }) {
  const { register } = useAuth()
  const [step, setStep] = useState<'details' | 'password'>('details')
  const [marketing, setMarketing] = useState(false)
  const [fullName, setFullName] = useState('')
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

  function continueToPassword(event: FormEvent) {
    event.preventDefault()
    const names = fullName.trim().split(/\s+/)
    if (names.length < 2) {
      setError('Enter both your first and last name.')
      return
    }
    setError('')
    setStep('password')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const names = fullName.trim().split(/\s+/)
    setSubmitting(true)
    setError('')
    try {
      const user = await register({ email, password, first_name: names[0], last_name: names.slice(1).join(' ') })
      writeNotificationPreferences(user.id, { ...defaultNotificationPreferences, dealsAndOffers: marketing })
      onClose()
      onSuccess?.()
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Unable to create your account. Check that the API is running.')
    } finally {
      setSubmitting(false)
    }
  }

  return createPortal(
    <div className="account-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose() }}>
      <section className="account-modal" role="dialog" aria-modal="true" aria-labelledby="create-account-title">
        <button className="account-modal-close" aria-label="Close create account form" onClick={onClose}><X /></button>
        <div className="account-logo"><img src={markLogo} alt="Sidi and Sons" /></div>
        {step === 'details' ? (
          <>
            <h2 id="create-account-title">Create your account</h2>
            <p>No account yet for 0803 123 4567. Add your details and we will text you a code to confirm the number.</p>
            <form onSubmit={continueToPassword}>
              <label><span>Full name</span><input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="For example: Ada Okafor" autoComplete="name" required /></label>
              <label><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /><small>For receipts and order updates.</small></label>
              <label className="marketing-check"><input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} /><span>Send me deals by SMS and WhatsApp</span></label>
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="account-continue" type="submit">Continue</button>
            </form>
            <div className="first-order-note"><Tag /> Your first order gets 10% off with SIDI10</div>
          </>
        ) : (
          <>
            <h2 id="create-account-title">Create a password</h2>
            <p>Use at least 8 characters to secure your account.</p>
            <form onSubmit={submit}>
              <label><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete="new-password" minLength={8} maxLength={128} required autoFocus /></label>
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="account-continue" type="submit" disabled={submitting}>{submitting ? 'Creating account…' : 'Create account'}</button>
            </form>
          </>
        )}
        <p className="auth-switch-copy">Already have an account? <button type="button" onClick={onSignIn}>Sign in</button></p>
      </section>
    </div>,
    document.body,
  )
}
