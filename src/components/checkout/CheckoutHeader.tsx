import { CircleCheck, CircleUserRound } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Brand } from '@/components/layout/Brand'

export function CheckoutHeader({ step }: { step: 1 | 2 }) {
  return (
    <header className="checkout-header">
      <Link to="/"><Brand /></Link>
      <div className="checkout-steps">
        <div className={step >= 1 ? 'complete' : ''}><span>{step === 2 ? '✓' : '1'}</span><strong>Delivery</strong></div>
        <i />
        <div className={step === 2 ? 'active' : ''}><span>2</span><strong>Review and pay</strong></div>
      </div>
      <div className="checkout-assurance">
        <div><CircleUserRound /><span>Need help?<a href="#contact">Contact us</a></span></div>
        <div><CircleCheck /><span>Secure payments<small>Card details never stored</small></span></div>
      </div>
    </header>
  )
}
