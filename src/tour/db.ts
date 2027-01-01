import type { ProductDatabase } from '../db/productDatabase'
import { queueWrite, whenWritesIdle } from '../db/writeQueue'
import { PREFERENCE_KEYS } from '../preferences/db'
import { parseTourState, type TourState } from './logic'

export function createTourRepository(database: ProductDatabase) {
  return {
    async read(): Promise<TourState | null> {
      // Home reads on return from the tour, while its closing save can still be queued.
      await whenWritesIdle()
      const row = await database.getFirstAsync<{ value: string }>(
        'SELECT value FROM app_preferences WHERE key = ?',
        PREFERENCE_KEYS.appTour,
      )
      return parseTourState(row?.value ?? null)
    },
    async save(state: TourState, updatedAt: number): Promise<void> {
      await queueWrite(async () => {
        await database.runAsync(
          'UPDATE app_preferences SET value = ?, updated_at = ? WHERE key = ? AND value NOT IN (?, ?)',
          JSON.stringify(state),
          updatedAt,
          PREFERENCE_KEYS.appTour,
          JSON.stringify({ status: 'dismissed' }),
          JSON.stringify({ status: 'completed' }),
        )
      })
    },
  }
}
