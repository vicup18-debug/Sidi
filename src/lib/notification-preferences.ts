export type NotificationPreferences = {
  smsOrderUpdates: boolean
  whatsappOrderUpdates: boolean
  emailReceipts: boolean
  dealsAndOffers: boolean
}

export const defaultNotificationPreferences: NotificationPreferences = {
  smsOrderUpdates: false,
  whatsappOrderUpdates: false,
  emailReceipts: false,
  dealsAndOffers: false,
}

function storageKey(userId: string) {
  return `sidi-notification-preferences:${userId}`
}

export function readNotificationPreferences(userId: string): NotificationPreferences {
  try {
    const stored = localStorage.getItem(storageKey(userId))
    if (!stored) return defaultNotificationPreferences
    const value = JSON.parse(stored) as Partial<NotificationPreferences>
    return {
      smsOrderUpdates: value.smsOrderUpdates === true,
      whatsappOrderUpdates: value.whatsappOrderUpdates === true,
      emailReceipts: value.emailReceipts === true,
      dealsAndOffers: value.dealsAndOffers === true,
    }
  } catch {
    return defaultNotificationPreferences
  }
}

export function writeNotificationPreferences(userId: string, preferences: NotificationPreferences) {
  localStorage.setItem(storageKey(userId), JSON.stringify(preferences))
}
