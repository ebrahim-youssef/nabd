import { latestStateByItem } from '../lib/wird'
import type { DhikrCompletionRepository } from '../db/contracts'
import type { Result } from '../lib/result'
import type { DayId, WirdEntry } from '../wird/types'
import type { ProductDatabase } from '../db/productDatabase'
import {
  asEntry,
  readVersionInForce,
  runWirdStateTransaction,
  setItemStateInTransaction,
} from '../db/wirdState'
import type { EntryRow } from '../db/wirdState'
import { queueWrite } from '../db/writeQueue'
import { logger } from '../observability/logger'

// MAX keeps a late, lower tap write from moving the stored count backwards; only reset may do that.
const SAVE_DAILY_COUNT_SQL = `INSERT INTO daily_dhikr_counts (day, item_id, count) VALUES (?, ?, ?)
  ON CONFLICT(day, item_id) DO UPDATE SET count = MAX(count, excluded.count)`
const IS_WIRD_ITEM_DONE_SQL = `COALESCE((SELECT done FROM wird_entries WHERE day = ? AND item_id = ?
  ORDER BY at DESC, rowid DESC LIMIT 1), 0)`
// A reset of a done wird entry is remembered so the partial count shows after a remount.
const RESET_DAILY_COUNT_SQL = `INSERT INTO daily_dhikr_counts (day, item_id, count, restarted)
  VALUES (?, ?, 0, ${IS_WIRD_ITEM_DONE_SQL})
  ON CONFLICT(day, item_id) DO UPDATE SET count = 0, restarted = excluded.restarted`
// The wird entry is checked inside the statement so a queued completion is seen before the zeroing.
const CLEAR_STALE_DAILY_COUNT_SQL = `UPDATE daily_dhikr_counts SET count = 0, restarted = 0
  WHERE day = ? AND item_id = ? AND count >= ? AND ${IS_WIRD_ITEM_DONE_SQL} = 0`

type DailyCountRow = { item_id: string; count: number; restarted: number }

export function createDhikrCompletionRepository(
  database: ProductDatabase,
): DhikrCompletionRepository {
  async function completeDhikr(
    day: DayId,
    versionId: string,
    itemId: string,
    at: number,
  ): Promise<Result<WirdEntry>> {
    try {
      let value: WirdEntry | null = null
      await queueWrite(() =>
        runWirdStateTransaction(database, async (transaction) => {
          const result = await setItemStateInTransaction(transaction, {
            day,
            versionId,
            itemId,
            done: true,
            at,
          })
          value = result.entry
          if (!value && result.outcome === 'unchanged') {
            const row = await transaction.getFirstAsync<EntryRow>(
              'SELECT id, day, version_id, item_id, done, at FROM wird_entries WHERE day = ? AND item_id = ? ORDER BY at DESC, rowid DESC LIMIT 1',
              day,
              itemId,
            )
            value = row ? asEntry(row) : null
          }
          if (result.outcome === 'stale' || !value) {
            throw new Error(`wird item ${itemId} was stale or missing for day ${day}`)
          }
          return result
        }),
      )
      if (!value) throw new Error('wird item completion returned no entry')
      return { ok: true, value }
    } catch {
      return { ok: false, error: 'complete_failed' }
    }
  }
  return {
    completeDhikr,
    async isWirdItemDoneToday(day, itemId) {
      const rows = await database.getAllAsync<EntryRow>(
        'SELECT id, day, version_id, item_id, done, at FROM wird_entries ' +
          'WHERE day = ? AND item_id = ? ORDER BY at, rowid',
        day,
        itemId,
      )
      return latestStateByItem(rows.map(asEntry)).get(itemId) ?? false
    },
    async completeLinkedWirdItem(day, itemId, at, finalCount): Promise<Result<WirdEntry | null>> {
      try {
        let value: WirdEntry | null = null
        await queueWrite(() =>
          runWirdStateTransaction(database, async (tx) => {
            if (finalCount !== undefined) {
              await tx.runAsync(SAVE_DAILY_COUNT_SQL, day, itemId, finalCount)
            }
            const version = await readVersionInForce(tx, day)
            const result = await setItemStateInTransaction(
              tx,
              {
                day,
                versionId: version?.id ?? '',
                itemId,
                done: true,
                at,
              },
              version,
            )
            value = result.entry
            return result
          }),
        )
        return { ok: true, value }
      } catch {
        return { ok: false, error: 'complete_failed' }
      }
    },
    async loadDailyCounts(day) {
      try {
        const rows = await database.getAllAsync<DailyCountRow>(
          'SELECT item_id, count, restarted FROM daily_dhikr_counts WHERE day = ?',
          day,
        )
        return {
          ok: true,
          value: Object.fromEntries(
            rows.map((row) => [row.item_id, { count: row.count, restarted: row.restarted === 1 }]),
          ),
        }
      } catch (cause) {
        logger.error('Daily dhikr counts could not be read', cause, { day })
        return { ok: false, error: 'load_failed' }
      }
    },
    async saveDailyCount(day, itemId, count, target) {
      try {
        await queueWrite(() =>
          database.runAsync(SAVE_DAILY_COUNT_SQL, day, itemId, Math.min(count, target)),
        )
        return { ok: true, value: null }
      } catch (cause) {
        logger.error('Daily dhikr count was not saved', cause, { day, itemId })
        return { ok: false, error: 'save_failed' }
      }
    },
    async resetDailyCount(day, itemId) {
      try {
        await queueWrite(() => database.runAsync(RESET_DAILY_COUNT_SQL, day, itemId, day, itemId))
        return { ok: true, value: null }
      } catch (cause) {
        logger.error('Daily dhikr count was not reset', cause, { day, itemId })
        return { ok: false, error: 'reset_failed' }
      }
    },
    async clearStaleDailyCount(day, itemId, target) {
      try {
        const result = await queueWrite(() =>
          database.runAsync(CLEAR_STALE_DAILY_COUNT_SQL, day, itemId, target, day, itemId),
        )
        return { ok: true, value: (result as { changes: number }).changes > 0 }
      } catch (cause) {
        logger.error('Stale daily dhikr count was not cleared', cause, { day, itemId })
        return { ok: false, error: 'clear_failed' }
      }
    },
  }
}
