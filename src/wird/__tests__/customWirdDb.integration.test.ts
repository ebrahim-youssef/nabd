import { DatabaseSync } from 'node:sqlite'
import { migrateDatabase, type MigrationDatabase } from '../../db/database'
import type { ProductDatabase, SqlValue } from '../../db/productDatabase'
import { WIRD_LEVELS } from '../../content/levels'
import { createPreferencesRepository, PREFERENCE_KEYS } from '../../preferences/db'
import { createCustomWirdRepository } from '../customWirdDb'
import { parseDefinition, planVersionHealing } from '../logic'

const choices = {
  congregation: false,
  sunnah: 'none',
  adhkarRule: 'all',
  counterTarget: 10,
  quran: 'ayah',
  duha: 0,
  night: 'none',
  witrRakahs: null,
  fasting: 'alternate',
  charity: 'none',
  repentance: false,
  familyTies: 'none',
} as const
const today = '2026-10-18'

async function setup() {
  const connection = new DatabaseSync(':memory:')
  let fail = false
  const database: ProductDatabase & MigrationDatabase = {
    async execAsync(sql) {
      connection.exec(sql)
    },
    async getFirstAsync<T>(sql: string, ...values: SqlValue[]) {
      return (connection.prepare(sql).get(...values) as T | undefined) ?? null
    },
    async getAllAsync<T>(sql: string, ...values: SqlValue[]) {
      return connection.prepare(sql).all(...values) as T[]
    },
    async runAsync(sql: string, ...values: SqlValue[]) {
      if (fail && sql.includes('INSERT INTO wird_versions')) throw new Error('injected failure')
      return connection.prepare(sql).run(...values)
    },
    async withExclusiveTransactionAsync(task) {
      connection.exec('BEGIN EXCLUSIVE')
      try {
        await task(database)
        connection.exec('COMMIT')
      } catch (error) {
        connection.exec('ROLLBACK')
        throw error
      }
    },
  }
  await migrateDatabase(database)
  connection
    .prepare(
      'INSERT INTO wird_versions (id, effective_from, definition_json, created_at) VALUES (?, ?, ?, ?)',
    )
    .run('initial', today, JSON.stringify(WIRD_LEVELS[0].wird), 1)
  return {
    connection,
    database,
    repository: createCustomWirdRepository(database),
    failInsert: () => {
      fail = true
    },
  }
}

describe('custom wird persistence', () => {
  it('round trips, validates and clears drafts', async () => {
    const { connection, database, repository } = await setup()
    try {
      const draft = { step: 2, choices }
      await repository.saveDraft(draft, 1)
      expect(await repository.readDraft()).toEqual(draft)
      const prefs = createPreferencesRepository(database)
      await prefs.write(PREFERENCE_KEYS.customWirdDraft, '{', 2)
      expect(await repository.readDraft()).toBeNull()
      await prefs.write(
        PREFERENCE_KEYS.customWirdDraft,
        JSON.stringify({ step: 1, choices: {} }),
        3,
      )
      expect(await repository.readDraft()).toBeNull()
      await repository.saveDraft(draft, 4)
      await repository.clearDraft()
      expect(await repository.readDraft()).toBeNull()
    } finally {
      connection.close()
    }
  })

  it('confirms once, replaces pending choices and preserves today', async () => {
    const { connection, repository } = await setup()
    try {
      expect(await repository.readCurrentChoices(today)).toBeNull()
      await repository.saveDraft({ step: 1, choices }, 1)
      expect(await repository.confirm(choices, today, 2)).toEqual({
        ok: true,
        value: { created: true },
      })
      expect(await repository.readDraft()).toBeNull()
      expect(await repository.confirm(choices, today, 2)).toEqual({
        ok: true,
        value: { created: false },
      })
      const changed = { ...choices, repentance: true }
      await repository.confirm(changed, today, 2)
      expect(await repository.readCurrentChoices(today)).toEqual(changed)
      const rows = connection
        .prepare('SELECT effective_from, definition_json FROM wird_versions ORDER BY rowid')
        .all()
      expect(rows).toHaveLength(3)
      expect(rows[0].definition_json).toBe(JSON.stringify(WIRD_LEVELS[0].wird))
      expect(rows[1].effective_from).toBe('2026-10-19')
      expect(JSON.parse(rows[2].definition_json as string).source.answers.fastingAnchorDay).toBe(
        '2026-10-19',
      )
      await repository.confirm({ ...changed, congregation: true }, '2026-10-19', 3)
      const retained = connection
        .prepare('SELECT definition_json FROM wird_versions ORDER BY rowid DESC LIMIT 1')
        .get()
      expect(JSON.parse(retained!.definition_json as string).source.answers.fastingAnchorDay).toBe(
        '2026-10-19',
      )
      await repository.confirm({ ...changed, fasting: 'none' }, '2026-10-19', 4)
      await repository.confirm(choices, '2026-10-20', 5)
      const last = connection
        .prepare('SELECT definition_json FROM wird_versions ORDER BY rowid DESC LIMIT 1')
        .get()
      expect(JSON.parse(last!.definition_json as string).source.answers.fastingAnchorDay).toBe(
        '2026-10-21',
      )
    } finally {
      connection.close()
    }
  })

  it('saves a wird that healing leaves alone', async () => {
    const { connection, repository } = await setup()
    try {
      await repository.confirm(choices, today, 2)
      const row = connection
        .prepare('SELECT definition_json FROM wird_versions ORDER BY rowid DESC LIMIT 1')
        .get()
      const definition = parseDefinition(row!.definition_json as string)!
      const saved = { id: 'saved', effectiveFrom: '2026-10-19', createdAt: 2, definition }
      expect(planVersionHealing(saved, WIRD_LEVELS, '2026-10-19')).toBeNull()
    } finally {
      connection.close()
    }
  })

  it('rolls back a failed insert and rejects broken stored answers', async () => {
    const { connection, repository, failInsert } = await setup()
    try {
      await repository.saveDraft({ step: 1, choices }, 1)
      failInsert()
      expect(await repository.confirm(choices, today, 2)).toEqual({
        ok: false,
        error: 'confirm_failed',
      })
      expect(await repository.readDraft()).toEqual({ step: 1, choices })
      expect(connection.prepare('SELECT id FROM wird_versions').all()).toHaveLength(1)
      connection.prepare('UPDATE wird_versions SET definition_json = ?').run(
        JSON.stringify({
          ...WIRD_LEVELS[0].wird,
          source: { kind: 'custom', schemaVersion: 1, answers: {} },
        }),
      )
      expect(await repository.readCurrentChoices(today)).toBeNull()
    } finally {
      connection.close()
    }
  })
})
