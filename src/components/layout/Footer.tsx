import { Clock3, MapPin } from 'lucide-react'

import { Brand } from './Brand'

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Brand footer />
          <strong>Everything you need. Under one roof.</strong>
          <p><MapPin /> Head office: [address], Kaduna</p>
          <p><Clock3 /> Branches across Kaduna and Abuja</p>
          <p><Clock3 /> Find a store near you</p>
        </div>
        <div className="footer-column"><h3>HELP</h3><a href="#delivery">Delivery and pickup</a><a href="#returns">Returns and refunds</a><a href="#track">Track an order</a><a href="#faqs">FAQs</a></div>
        <div className="footer-column"><h3>CONTACT US</h3><a href="tel:+234">Call [phone number]</a><a href="#whatsapp">WhatsApp [number]</a><a href="mailto:hello@example.com">[email address]</a></div>
        <div className="footer-column"><h3>PAY WITH</h3><span>Card</span><span>Bank transfer</span><span>Mobile money</span></div>
      </div>
      <div className="footer-bottom"><span>© 2026 Sidi and Sons Supermarket</span><div><a href="#terms">Terms</a><a href="#privacy">Privacy</a><a href="#refund">Refund policy</a></div></div>
    </footer>
  )
}
