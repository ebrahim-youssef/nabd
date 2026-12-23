import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { migrateDatabase, type MigrationDatabase } from '../../db/database'
import type { ProductDatabase, SqlValue } from '../../db/productDatabase'
import { CURRENT_SCHEMA_VERSION } from '../../db/schemaVersion'
import { createDhikrCompletionRepository } from '../db'

const DAY = '2026-09-20'
const YESTERDAY = '2026-09-19'
const ITEM = 'istighfar'
const TARGET = 3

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

function seedVersion(connection: DatabaseSync) {
  connection
    .prepare(
      'INSERT INTO wird_versions (id, effective_from, definition_json, created_at) VALUES (?, ?, ?, ?)',
    )
    .run(
      'version-1',
      '2026-09-01',
      JSON.stringify({ areas: [], items: [{ id: ITEM, kind: 'counter', target: TARGET }] }),
      1,
    )
}

async function withDatabase(
  run: (context: {
    connection: DatabaseSync
    database: ProductDatabase & MigrationDatabase
    repository: ReturnType<typeof createDhikrCompletionRepository>
  }) => Promise<void>,
) {
  const directory = mkdtempSync(join(tmpdir(), 'nabd-daily-counts-'))
  const connection = new DatabaseSync(join(directory, 'nabd.db'))
  try {
    const database = adapter(connection)
    await migrateDatabase(database)
    await run({ connection, database, repository: createDhikrCompletionRepository(database) })
  } finally {
    connection.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

describe('daily dhikr count persistence', () => {
  it('stores counts per wird day and reads only the requested day', async () => {
    await withDatabase(async ({ repository }) => {
      await repository.saveDailyCount(YESTERDAY, ITEM, 2, TARGET)
      await repository.saveDailyCount(DAY, ITEM, 1, TARGET)

      await expect(repository.loadDailyCounts(DAY)).resolves.toEqual({
        ok: true,
        value: { [ITEM]: { count: 1, restarted: false } },
      })
    })
  })

  it('never lowers a stored count when an older tap write lands late', async () => {
    await withDatabase(async ({ repository }) => {
      await repository.saveDailyCount(DAY, ITEM, 2, TARGET)
      await repository.saveDailyCount(DAY, ITEM, 1, TARGET)

      await expect(repository.loadDailyCounts(DAY)).resolves.toEqual({
        ok: true,
        value: { [ITEM]: { count: 2, restarted: false } },
      })
    })
  })

  it('clamps a count above the target on write', async () => {
    await withDatabase(async ({ repository }) => {
      await repository.saveDailyCount(DAY, ITEM, 99, TARGET)

      await expect(repository.loadDailyCounts(DAY)).resolves.toEqual({
        ok: true,
        value: { [ITEM]: { count: TARGET, restarted: false } },
      })
    })
  })

  it('lets an explicit reset move the stored count back to zero', async () => {
    await withDatabase(async ({ repository }) => {
      await repository.saveDailyCount(DAY, ITEM, 2, TARGET)
      await repository.resetDailyCount(DAY, ITEM)

      await expect(repository.loadDailyCounts(DAY)).resolves.toEqual({
        ok: true,
        value: { [ITEM]: { count: 0, restarted: false } },
      })
    })
  })

  it('remembers a reset of a done wird entry as restarted and a later tap save keeps it', async () => {
    await withDatabase(async ({ connection, repository }) => {
      seedVersion(connection)
      await repository.completeLinkedWirdItem(DAY, ITEM, 10, TARGET)
      await repository.resetDailyCount(DAY, ITEM)
      await repository.saveDailyCount(DAY, ITEM, 2, TARGET)

      await expect(repository.loadDailyCounts(DAY)).resolves.toEqual({
        ok: true,
        value: { [ITEM]: { count: 2, restarted: true } },
      })
    })
  })

  it('does not mark a reset as restarted when the wird entry is not done', async () => {
    await withDatabase(async ({ connection, repository }) => {
      seedVersion(connection)
      await repository.completeLinkedWirdItem(DAY, ITEM, 10, TARGET)
      connection
        .prepare(
          "INSERT INTO wird_entries (id, day, version_id, item_id, done, at) VALUES ('untick', ?, 'version-1', ?, 0, 20)",
        )
        .run(DAY, ITEM)
      await repository.resetDailyCount(DAY, ITEM)

      await expect(repository.loadDailyCounts(DAY)).resolves.toEqual({
        ok: true,
        value: { [ITEM]: { count: 0, restarted: false } },
      })
    })
  })

  it('zeroes a full stored count whose wird entry was un-ticked and reports it', async () => {
    await withDatabase(async ({ connection, repository }) => {
      seedVersion(connection)
      await repository.completeLinkedWirdItem(DAY, ITEM, 10, TARGET)
      connection
        .prepare(
          "INSERT INTO wird_entries (id, day, version_id, item_id, done, at) VALUES ('untick', ?, 'version-1', ?, 0, 20)",
        )
        .run(DAY, ITEM)

      await expect(repository.clearStaleDailyCount(DAY, ITEM, TARGET)).resolves.toEqual({
        ok: true,
        value: true,
      })
      await expect(repository.loadDailyCounts(DAY)).resolves.toEqual({
        ok: true,
        value: { [ITEM]: { count: 0, restarted: false } },
      })
    })
  })

  it('keeps a full stored count whose wird entry is done and reports it', async () => {
    await withDatabase(async ({ connection, repository }) => {
      seedVersion(connection)
      await repository.completeLinkedWirdItem(DAY, ITEM, 10, TARGET)

      await expect(repository.clearStaleDailyCount(DAY, ITEM, TARGET)).resolves.toEqual({
        ok: true,
        value: false,
      })
      await expect(repository.loadDailyCounts(DAY)).resolves.toEqual({
        ok: true,
        value: { [ITEM]: { count: TARGET, restarted: false } },
      })
    })
  })

  it('keeps a partial stored count when the wird entry is not done', async () => {
    await withDatabase(async ({ repository }) => {
      await repository.saveDailyCount(DAY, ITEM, 2, TARGET)

      await expect(repository.clearStaleDailyCount(DAY, ITEM, TARGET)).resolves.toEqual({
        ok: true,
        value: false,
      })
    })
  })

  it('writes the final count and the wird completion in one transaction', async () => {
    await withDatabase(async ({ connection, repository }) => {
      seedVersion(connection)

      const result = await repository.completeLinkedWirdItem(DAY, ITEM, 10, TARGET)

      expect(result).toMatchObject({ ok: true, value: { itemId: ITEM, done: true } })
      expect(connection.prepare('SELECT item_id, count FROM daily_dhikr_counts').all()).toEqual([
        { item_id: ITEM, count: TARGET },
      ])
      expect(connection.prepare('SELECT COUNT(*) AS total FROM wird_entries').get()).toEqual({
        total: 1,
      })
    })
  })

  it('writes neither the count nor the wird entry when the completion fails', async () => {
    await withDatabase(async ({ connection, repository }) => {
      seedVersion(connection)
      connection.exec('DROP TABLE wird_entries')

      await expect(repository.completeLinkedWirdItem(DAY, ITEM, 10, TARGET)).resolves.toEqual({
        ok: false,
        error: 'complete_failed',
      })
      expect(connection.prepare('SELECT COUNT(*) AS total FROM daily_dhikr_counts').get()).toEqual({
        total: 0,
      })
    })
  })

  it('migrates a version-five database to the current schema and keeps existing rows', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'nabd-daily-counts-migrate-'))
    const connection = new DatabaseSync(join(directory, 'nabd.db'))
    try {
      const database = adapter(connection)
      await migrateDatabase(database)
      connection.exec('DROP TABLE daily_dhikr_counts')
      connection.exec('UPDATE schema_version SET version = 5 WHERE id = 1')
      seedVersion(connection)
      connection
        .prepare(
          'INSERT INTO adhkar_flow_progress (category_id, day, "index", count, finished) VALUES (?, ?, ?, ?, ?)',
        )
        .run('morning', DAY, 3, 1, 0)

      await expect(migrateDatabase(database)).resolves.toBe(CURRENT_SCHEMA_VERSION)

      expect(connection.prepare('SELECT COUNT(*) AS total FROM wird_versions').get()).toEqual({
        total: 1,
      })
      expect(
        connection.prepare('SELECT category_id, count FROM adhkar_flow_progress').all(),
      ).toEqual([{ category_id: 'morning', count: 1 }])
      expect(connection.prepare('SELECT COUNT(*) AS total FROM daily_dhikr_counts').get()).toEqual({
        total: 0,
      })
    } finally {
      connection.close()
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
