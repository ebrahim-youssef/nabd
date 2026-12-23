import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native'

import { DAILY_ADHKAR_CATEGORY } from '../../content/daily-adhkar'
import { migrateDatabase, type MigrationDatabase } from '../../db/database'
import type { ProductDatabase, SqlValue } from '../../db/productDatabase'
import { whenWritesIdle } from '../../db/writeQueue'
import type { ChecklistAreaView } from '../../wird/types'
import { AdhkarReader } from '../AdhkarReader'
import { computeDailyItemState } from '../logic'
import { useDailyAdhkarProgress } from '../useDailyAdhkarProgress'

let mockToday = '2026-09-20'
let mockDatabase: ProductDatabase
const mockChecklist = { isLoading: false, areas: [] as ChecklistAreaView[], refresh: jest.fn() }
jest.mock('../../day-plan/WirdTodayProvider', () => ({ useWirdToday: () => mockToday }))
jest.mock('../../wird/useWirdChecklist', () => ({ useWirdChecklist: () => mockChecklist }))
jest.mock('../../shell/useLiveRepositoryQuery', () => ({ refreshLiveRepositoryQueries: jest.fn() }))
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDatabase }))
jest.mock('expo-router', () => {
  const { useEffect: useMockEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    useFocusEffect: (callback: () => void) => useMockEffect(callback, [callback]),
    useRouter: () => ({ replace: jest.fn(), canGoBack: () => false }),
  }
})
jest.mock('lucide-react-native', () => ({
  ArrowRight: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
}))

const [first, second] = DAILY_ADHKAR_CATEGORY.items
const TARGET = 100
const HALF = 50
const NEXT_DAY = '2026-09-21'

function adapter(database: DatabaseSync): ProductDatabase & MigrationDatabase {
  const value = {
    async execAsync(sql: string) {
      database.exec(sql)
    },
    async getFirstAsync<T>(sql: string, ...parameters: SqlValue[]) {
      return (database.prepare(sql).get(...parameters) as T | undefined) ?? null
    },
    async getAllAsync<T>(sql: string, ...parameters: SqlValue[]) {
      return database.prepare(sql).all(...parameters) as T[]
    },
    async runAsync(sql: string, ...parameters: SqlValue[]) {
      return database.prepare(sql).run(...parameters)
    },
    async withExclusiveTransactionAsync(task: (transaction: ProductDatabase) => Promise<void>) {
      database.exec('BEGIN EXCLUSIVE')
      try {
        await task(value)
        database.exec('COMMIT')
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    },
  }
  return value
}

function setTargets(target: number) {
  mockChecklist.areas = [
    {
      id: 'adhkar',
      label: 'الأذكار',
      order: 1,
      items: [first, second].map((dhikr) => ({
        id: dhikr.id,
        label: dhikr.text,
        kind: 'counter' as const,
        target,
        done: false,
      })),
    },
  ]
}

function countOf(result: ReturnType<typeof useDailyAdhkarProgress>) {
  const linked = result.checklistItems.get(first.id)
  return computeDailyItemState(result.counts[first.id], linked?.target, linked?.done, first.repeat)
    .count
}

async function tapTimes(
  result: { current: ReturnType<typeof useDailyAdhkarProgress> },
  times: number,
) {
  for (let index = 0; index < times; index += 1) {
    await act(async () => {
      await result.current.tap(first, result.current.checklistItems.get(first.id))
    })
  }
}

async function settle() {
  await act(async () => {
    await whenWritesIdle()
  })
}

describe('daily adhkar progress persistence', () => {
  let directory: string
  let connection: DatabaseSync

  async function openDatabase() {
    connection = new DatabaseSync(join(directory, 'nabd.db'))
    const database = adapter(connection)
    await migrateDatabase(database)
    mockDatabase = database
  }

  beforeEach(async () => {
    mockToday = '2026-09-20'
    mockChecklist.isLoading = false
    mockChecklist.refresh.mockReset()
    setTargets(TARGET)
    directory = mkdtempSync(join(tmpdir(), 'nabd-daily-hook-'))
    await openDatabase()
  })
  afterEach(() => {
    connection.close()
    rmSync(directory, { recursive: true, force: true })
  })

  it('shows the saved count after leaving the screen and coming back', async () => {
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, HALF)
    await settle()
    view.unmount()

    const remounted = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(countOf(remounted.result.current)).toBe(HALF)
  })

  it('shows the saved count after the database is closed and reopened', async () => {
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, HALF)
    await settle()
    view.unmount()
    connection.close()
    await openDatabase()

    const remounted = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(countOf(remounted.result.current)).toBe(HALF)
  })

  it('does not show yesterday counts on the next wird day', async () => {
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, HALF)
    await settle()
    view.unmount()
    mockToday = NEXT_DAY

    const nextDay = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(countOf(nextDay.result.current)).toBe(0)
  })

  it('writes a tap made before Fajr to the day it happened in', async () => {
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, 1)
    mockToday = NEXT_DAY
    view.rerender({})
    await settle()

    expect(connection.prepare('SELECT day, count FROM daily_dhikr_counts').all()).toEqual([
      { day: '2026-09-20', count: 1 },
    ])
  })

  it('does not let an earlier queued save bring back a count that was reset', async () => {
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await act(async () => {
      void view.result.current.tap(first, view.result.current.checklistItems.get(first.id))
      view.result.current.reset(first.id)
    })
    await settle()
    view.unmount()

    const remounted = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(countOf(remounted.result.current)).toBe(0)
  })

  it('keeps the count on screen and retries on the next tap after a failed save', async () => {
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    connection.exec('ALTER TABLE daily_dhikr_counts RENAME TO daily_dhikr_counts_away')
    await tapTimes(view.result, 1)
    expect(countOf(view.result.current)).toBe(1)
    connection.exec('ALTER TABLE daily_dhikr_counts_away RENAME TO daily_dhikr_counts')
    await tapTimes(view.result, 1)
    await settle()

    expect(connection.prepare('SELECT count FROM daily_dhikr_counts').all()).toEqual([{ count: 2 }])
  })

  it('shows a finished dhikr as not done after its wird item is un-ticked, and counts again', async () => {
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, TARGET)
    await settle()
    view.unmount()
    expect(connection.prepare('SELECT count FROM daily_dhikr_counts').all()).toEqual([
      { count: TARGET },
    ])

    const remounted = renderHook(() => useDailyAdhkarProgress())
    await settle()
    expect(countOf(remounted.result.current)).toBe(0)
    await tapTimes(remounted.result, 1)
    await settle()
    expect(countOf(remounted.result.current)).toBe(1)
    remounted.unmount()

    const afterTap = renderHook(() => useDailyAdhkarProgress())
    await settle()
    expect(countOf(afterTap.result.current)).toBe(1)
    expect(connection.prepare('SELECT count FROM daily_dhikr_counts').all()).toEqual([{ count: 1 }])
  })

  it('keeps a finished dhikr done while its completion is waiting for the wird refresh', async () => {
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, TARGET)
    await settle()

    expect(countOf(view.result.current)).toBe(TARGET)
  })

  it('does not accept taps and shows the stored count after a failed load is retried', async () => {
    const insert = connection.prepare(
      'INSERT INTO daily_dhikr_counts (day, item_id, count) VALUES (?, ?, ?)',
    )
    insert.run(mockToday, first.id, HALF)
    connection.exec('ALTER TABLE daily_dhikr_counts RENAME TO daily_dhikr_counts_away')
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    expect(view.result.current.isLoading).toBe(true)
    await tapTimes(view.result, 1)
    expect(view.result.current.counts[first.id]).toBeUndefined()

    connection.exec('ALTER TABLE daily_dhikr_counts_away RENAME TO daily_dhikr_counts')
    mockChecklist.refresh = jest.fn()
    view.rerender({})
    await settle()

    expect(view.result.current.isLoading).toBe(false)
    expect(countOf(view.result.current)).toBe(HALF)
  })

  it('lets the user count a done wird dhikr again after restarting it', async () => {
    mockChecklist.areas[0].items[0].done = true
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    expect(view.result.current.getItemState(first)).toMatchObject({ done: true })

    await act(async () => view.result.current.reset(first.id))
    await tapTimes(view.result, 1)
    expect(view.result.current.getItemState(first)).toEqual({
      target: TARGET,
      count: 1,
      done: false,
    })
    await tapTimes(view.result, TARGET - 1)
    expect(view.result.current.getItemState(first)).toMatchObject({ count: TARGET, done: true })
  })

  it('shows a finished dhikr as done and highlights the next one', async () => {
    setTargets(1)
    await render(<AdhkarReader category={DAILY_ADHKAR_CATEGORY} />)
    await settle()
    expect(screen.getByLabelText(first.text)).toBeTruthy()

    await act(async () => {
      fireEvent.press(screen.getByLabelText(first.text))
    })
    await settle()

    expect(screen.getByLabelText(second.text)).toBeTruthy()
    expect(screen.queryByLabelText(first.text)).toBeNull()
  })
})
