import type { FlowState } from '../adhkar/logic'
import type { QadaPrayerId } from '../qada/logic'
import type { Result } from '../lib/result'
import type { DayId, WirdDefinition, WirdEntry, WirdVersion } from '../wird/types'

export type SetItemStateInput = {
  actionId?: string
  day: DayId
  versionId: string
  itemId: string
  done: boolean
  at: number
}

export type SetItemStateOutcome = 'applied' | 'unchanged' | 'duplicate' | 'stale'

export type StaleActionReview = { actionId: string; day: DayId; at: number }

// Contracts describe product persistence without choosing Dexie, SQLite, ids, clocks, or sync.
// Each platform owns those details and passes explicit day/time values into its adapter.

export type WirdRepository = {
  listVersions(): Promise<WirdVersion[]>
  getDayEntries(day: DayId): Promise<WirdEntry[]>
  getMonthEntries(month: string): Promise<WirdEntry[]>
  getEntriesInRange(fromDay: DayId, toDay: DayId): Promise<WirdEntry[]>
  getAllEntries(): Promise<WirdEntry[]>
  readLatestStaleAction(): Promise<StaleActionReview | null>
  addVersion(
    effectiveFrom: DayId,
    definition: WirdDefinition,
    createdAt: number,
  ): Promise<Result<WirdVersion>>
  // A manual level change starts tomorrow and is a no-op for an equal tomorrow definition, so
  // screens cannot rewrite today's checklist or append duplicates. Native must implement the same shape.
  setWirdLevel(
    definition: WirdDefinition,
    today: DayId,
    now: number,
  ): Promise<Result<WirdVersion | null>>
  setItemState(
    input: SetItemStateInput,
  ): Promise<Result<{ outcome: SetItemStateOutcome; entry: WirdEntry | null }>>
}

export type OnboardingRepository = {
  countWirdVersions(): Promise<number>
  seedWirdFromLevel(
    definition: WirdDefinition,
    effectiveFrom: DayId,
    createdAt: number,
  ): Promise<Result<WirdVersion | null>>
}

// "restarted": the user reset a dhikr whose wird entry was already done, so its partial count must
// show instead of the done entry until the dhikr is finished again.
export type DailyCountRecord = { count: number; restarted: boolean }

export type DhikrCompletionRepository = {
  completeDhikr(
    day: DayId,
    versionId: string,
    itemId: string,
    at: number,
  ): Promise<Result<WirdEntry>>
  completeLinkedWirdItem(
    day: DayId,
    itemId: string,
    at: number,
    finalCount?: number,
  ): Promise<Result<WirdEntry | null>>
  loadDailyCounts(day: DayId): Promise<Result<Record<string, DailyCountRecord>>>
  saveDailyCount(day: DayId, itemId: string, count: number, target: number): Promise<Result<null>>
  resetDailyCount(day: DayId, itemId: string): Promise<Result<null>>
  // Zeroes a full stored count only if the wird item is not done at that moment; true when it did.
  clearStaleDailyCount(day: DayId, itemId: string, target: number): Promise<Result<boolean>>
  isWirdItemDoneToday(day: DayId, itemId: string): Promise<boolean>
}

export type AdhkarFlowProgress = FlowState & {
  categoryId: string
  day: DayId
}

// `readFlowProgress` takes the day (the baseline did not) so that the two rules this store carries
// live behind the repository instead of in every caller: a row from another day must not restore a
// position, and repeatable categories must persist nothing at all. Enforcing both here means no
// screen can flatten the asymmetry by forgetting to check. Native must implement the same shape.
export type AdhkarProgressRepository = {
  readFlowProgress(categoryId: string, day: DayId): Promise<AdhkarFlowProgress | undefined>
  writeFlowProgress(categoryId: string, day: DayId, state: FlowState): Promise<void>
  clearFlowProgress(categoryId: string): Promise<void>
}

export type QadaEvent = {
  id: string
  prayerId: QadaPrayerId
  delta: number
  at: number
}

export type QadaRepository = {
  listQadaEvents(): Promise<QadaEvent[]>
  addQadaDebt(days: number, at: number): Promise<Result<null>>
  payQadaPrayer(prayerId: QadaPrayerId, at: number): Promise<Result<null>>
}
