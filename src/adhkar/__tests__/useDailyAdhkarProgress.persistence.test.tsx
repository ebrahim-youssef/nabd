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
import { shellCopy } from '../../shell/copy'
import { AdhkarReader } from '../AdhkarReader'
import { ADHKAR_NATIVE_COPY, COPY } from '../copy'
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

function seedVersion(connection: DatabaseSync) {
  connection
    .prepare(
      'INSERT INTO wird_versions (id, effective_from, definition_json, created_at) VALUES (?, ?, ?, ?)',
    )
    .run(
      'version-1',
      '2026-09-01',
      JSON.stringify({
        areas: [],
        items: [first, second].map((dhikr) => ({ id: dhikr.id, kind: 'counter', target: TARGET })),
      }),
      1,
    )
}

function seedDoneEntry(connection: DatabaseSync, itemId: string) {
  connection
    .prepare(
      "INSERT INTO wird_entries (id, day, version_id, item_id, done, at) VALUES ('done-' || ?, ?, 'version-1', ?, 1, 1)",
    )
    .run(itemId, mockToday, itemId)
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
      await result.current.tap(first, result.current.checklistItems.get(first.id))?.saved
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
    expect(view.result.current.loadFailed).toBe(true)
    await tapTimes(view.result, 1)
    expect(view.result.current.counts[first.id]).toBeUndefined()

    connection.exec('ALTER TABLE daily_dhikr_counts_away RENAME TO daily_dhikr_counts')
    await act(async () => view.result.current.retryLoad())
    await settle()

    expect(view.result.current.isLoading).toBe(false)
    expect(view.result.current.loadFailed).toBe(false)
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

  it('keeps the partial count of a restarted done dhikr after leaving and coming back', async () => {
    seedVersion(connection)
    seedDoneEntry(connection, first.id)
    mockChecklist.areas[0].items[0].done = true
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await act(async () => view.result.current.reset(first.id))
    await tapTimes(view.result, 3)
    await settle()
    view.unmount()

    const remounted = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(remounted.result.current.getItemState(first)).toEqual({
      target: TARGET,
      count: 3,
      done: false,
    })
  })

  it('still shows a dhikr done when half of it was counted and it was then ticked on Today', async () => {
    seedVersion(connection)
    seedDoneEntry(connection, first.id)
    connection
      .prepare('INSERT INTO daily_dhikr_counts (day, item_id, count) VALUES (?, ?, ?)')
      .run(mockToday, first.id, HALF)
    mockChecklist.areas[0].items[0].done = true

    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(view.result.current.getItemState(first)).toEqual({
      target: TARGET,
      count: TARGET,
      done: true,
    })
  })

  it('does not wipe a completed dhikr when the checklist read is older than its completion', async () => {
    seedVersion(connection)
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, TARGET)
    await settle()
    view.unmount()

    const remounted = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(countOf(remounted.result.current)).toBe(TARGET)
    expect(connection.prepare('SELECT count FROM daily_dhikr_counts').all()).toEqual([
      { count: TARGET },
    ])
  })

  function insertWirdEntry(connection: DatabaseSync, itemId: string, done: boolean, at: number) {
    connection
      .prepare(
        "INSERT INTO wird_entries (id, day, version_id, item_id, done, at) VALUES (?, ?, 'version-1', ?, ?, ?)",
      )
      .run(`entry-${at}`, mockToday, itemId, done ? 1 : 0, at)
  }

  it('shows a dhikr done after it was finished, un-ticked, and ticked again on Today', async () => {
    seedVersion(connection)
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, TARGET)
    await settle()
    view.unmount()
    insertWirdEntry(connection, first.id, false, Date.now() + 1000)
    const afterUntick = renderHook(() => useDailyAdhkarProgress())
    await settle()
    expect(countOf(afterUntick.result.current)).toBe(0)
    afterUntick.unmount()
    insertWirdEntry(connection, first.id, true, Date.now() + 2000)
    mockChecklist.areas[0].items[0].done = true

    const remounted = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(remounted.result.current.getItemState(first)).toMatchObject({ done: true })
  })

  it('shows a dhikr done after a reset of a not-done dhikr that was then ticked on Today', async () => {
    seedVersion(connection)
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await act(async () => view.result.current.reset(first.id))
    await settle()
    view.unmount()
    insertWirdEntry(connection, first.id, true, Date.now())
    mockChecklist.areas[0].items[0].done = true

    const remounted = renderHook(() => useDailyAdhkarProgress())
    await settle()

    expect(remounted.result.current.getItemState(first)).toMatchObject({ done: true })
  })

  it('keeps a restart made right after finishing at zero when the checklist refresh lands', async () => {
    seedVersion(connection)
    const view = renderHook(() => useDailyAdhkarProgress())
    await settle()
    await tapTimes(view.result, TARGET)
    await act(async () => view.result.current.reset(first.id))
    await settle()
    expect(view.result.current.getItemState(first)).toMatchObject({ count: 0, done: false })

    mockChecklist.areas = [
      {
        ...mockChecklist.areas[0],
        items: mockChecklist.areas[0].items.map((entry) => ({ ...entry, done: true })),
      },
    ]
    view.rerender({})
    await settle()

    expect(view.result.current.getItemState(first)).toMatchObject({ count: 0, done: false })
  })

  it('shows an error with a retry button after a failed load and counts after the retry', async () => {
    connection.exec('ALTER TABLE daily_dhikr_counts RENAME TO daily_dhikr_counts_away')
    await render(<AdhkarReader category={DAILY_ADHKAR_CATEGORY} />)
    await settle()
    expect(screen.getByText(ADHKAR_NATIVE_COPY.loadFailed)).toBeTruthy()
    expect(screen.queryByText(first.text)).toBeNull()

    connection.exec('ALTER TABLE daily_dhikr_counts_away RENAME TO daily_dhikr_counts')
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: shellCopy.retry }))
    })
    await settle()

    expect(screen.getByText(first.text)).toBeTruthy()
  })

  it('shows a finished dhikr as done and highlights the next one', async () => {
    setTargets(1)
    await render(<AdhkarReader category={DAILY_ADHKAR_CATEGORY} />)
    await settle()
    expect(screen.getByText(first.text)).toBeTruthy()

    await act(async () => {
      fireEvent.press(screen.getByLabelText(COPY.readerSaidOnceLabel))
    })
    await settle()

    expect(screen.getByTestId('adhkar-reader-current')).toHaveTextContent(second.text)
    expect(screen.getByTestId('adhkar-reader-current')).not.toHaveTextContent(first.text)
  })
})
