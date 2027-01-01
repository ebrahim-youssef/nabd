import { DatabaseSync } from 'node:sqlite'
import type { ProductDatabase, SqlValue } from '../../db/productDatabase'
import { createTourRepository } from '../db'

it.each(['dismissed', 'completed'] as const)(
  'keeps a %s tour closed after a late save',
  async (status) => {
    const connection = new DatabaseSync(':memory:')
    try {
      connection.exec(
        'CREATE TABLE app_preferences (key TEXT PRIMARY KEY, value TEXT, updated_at INTEGER)',
      )
      const database = {
        getFirstAsync: async <T>(sql: string, ...args: SqlValue[]) =>
          (connection.prepare(sql).get(...args) as T | undefined) ?? null,
        runAsync: async (sql: string, ...args: SqlValue[]) => connection.prepare(sql).run(...args),
      } as ProductDatabase
      const repository = createTourRepository(database)
      await repository.save({ status: 'active', slide: 1 }, 1)
      expect(await repository.read()).toBeNull()
      connection
        .prepare('INSERT INTO app_preferences VALUES (?, ?, ?)')
        .run('nabd:app-tour', JSON.stringify({ status }), 1)
      await repository.save({ status: 'active', slide: 2 }, 2)
      expect(await repository.read()).toEqual({ status })
    } finally {
      connection.close()
    }
  },
)

it('reads the state after a save that is still queued', async () => {
  let value = '{"status":"available"}'
  const database = {
    getFirstAsync: async () => ({ value }),
    runAsync: async (_sql: string, next: SqlValue) => {
      await Promise.resolve()
      value = String(next)
    },
  } as unknown as ProductDatabase
  const repository = createTourRepository(database)
  const saved = repository.save({ status: 'dismissed' }, 1)
  expect(await repository.read()).toEqual({ status: 'dismissed' })
  await saved
})
