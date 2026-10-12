import { useState } from 'react'

import { readNotificationPreferences, writeNotificationPreferences, type NotificationPreferences } from '@/lib/notification-preferences'

const notificationOptions: Array<{ key: keyof NotificationPreferences; title: string; description: string }> = [
  { key: 'smsOrderUpdates', title: 'Order updates by SMS', description: 'Every step from packed to delivered.' },
  { key: 'whatsappOrderUpdates', title: 'Order updates on WhatsApp', description: 'The same updates, on WhatsApp.' },
  { key: 'emailReceipts', title: 'Receipts by email', description: 'A receipt for every paid order.' },
  { key: 'dealsAndOffers', title: 'Deals and offers', description: 'Weekly deals by SMS and WhatsApp.' },
]

export function NotificationsCard({ userId }: { userId: string }) {
  const [preferences, setPreferences] = useState(() => readNotificationPreferences(userId))

  function toggle(key: keyof NotificationPreferences) {
    setPreferences((current) => {
      const next = { ...current, [key]: !current[key] }
      writeNotificationPreferences(userId, next)
      return next
    })
  }

  return (
    <section className="account-card notification-card" id="notifications">
      <div className="account-section-heading"><div><h2>Notifications</h2><p>Choose how we keep you updated.</p></div></div>
      {notificationOptions.map(({ key, title, description }) => <div className="notification-row" key={key}><div><strong>{title}</strong><small>{description}</small></div><button className={preferences[key] ? 'enabled' : ''} type="button" role="switch" aria-checked={preferences[key]} aria-label={title} onClick={() => toggle(key)}><span /></button></div>)}
    </section>
  )
}
