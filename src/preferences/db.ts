import type { NotificationPrefs } from '../device/logic'
import { DEFAULT_NOTIFICATION_PREFS, parseNotificationPrefs } from '../device/logic'

import type { ProductDatabase } from '../db/productDatabase'
import { requestWidgetSnapshotWrite } from '../device/widgetSnapshotWriter'

export const PREFERENCE_KEYS = {
  appTour: 'nabd:app-tour',
  customWirdDraft: 'nabd:custom-wird-draft',
  celebratedDay: 'nabd:celebrated-day',
  calculationMethod: 'nabd:prayer-calculation-method',
  city: 'nabd:city',
  latitude: 'nabd:cached-latitude',
  longitude: 'nabd:cached-longitude',
  locationRecordedAt: 'nabd:cached-location-recorded-at',
  notificationPrefs: 'nabd:notification-prefs',
  silentMode: 'nabd:notification-silent-mode',
  countdownEnabled: 'nabd:notification-countdown-enabled',
  prayerActionReviewSeenId: 'nabd:prayer-action-review-seen-id',
  theme: 'nabd:theme',
} as const

type PreferenceKey = (typeof PREFERENCE_KEYS)[keyof typeof PREFERENCE_KEYS]

type PreferenceRow = { value: string }

const SELECT_PREFERENCE = 'SELECT value FROM app_preferences WHERE key = ?'
const WRITE_PREFERENCE = `INSERT INTO app_preferences (key, value, updated_at)
  VALUES (?, ?, ?)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
const CLEAR_PREFERENCE = 'DELETE FROM app_preferences WHERE key = ?'

export function parseStoredNotificationPrefs(value: string | null): NotificationPrefs {
  if (value === null) return DEFAULT_NOTIFICATION_PREFS
  try {
    return parseNotificationPrefs(JSON.parse(value))
  } catch {
    return DEFAULT_NOTIFICATION_PREFS
  }
}

export function parseStoredSilentMode(value: string | null): boolean {
  return value === '1'
}

export function createPreferencesRepository(database: ProductDatabase) {
  return {
    async read(key: PreferenceKey): Promise<string | null> {
      const row = await database.getFirstAsync<PreferenceRow>(SELECT_PREFERENCE, key)
      return row?.value ?? null
    },

    async write(key: PreferenceKey, value: string, updatedAt: number): Promise<void> {
      await database.runAsync(WRITE_PREFERENCE, key, value, updatedAt)
      if (isWidgetPrayerPreference(key)) void requestWidgetSnapshotWrite()
    },

    async clear(key: PreferenceKey): Promise<void> {
      await database.runAsync(CLEAR_PREFERENCE, key)
      if (isWidgetPrayerPreference(key)) void requestWidgetSnapshotWrite()
    },
  }
}

function isWidgetPrayerPreference(key: PreferenceKey): boolean {
  return key === PREFERENCE_KEYS.calculationMethod
}
