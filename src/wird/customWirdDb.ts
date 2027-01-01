import { asVersion, type VersionRow } from '../db/wirdState'
import { SQLITE_ID, type ProductDatabase } from '../db/productDatabase'
import { queueWrite } from '../db/writeQueue'
import { requestWidgetSnapshotWrite } from '../device/widgetSnapshotWriter'
import { nextDay } from '../lib/day'
import type { Result } from '../lib/result'
import { versionInForce } from '../lib/wird'
import { logger } from '../observability/logger'
import { createPreferencesRepository, PREFERENCE_KEYS } from '../preferences/db'
import { buildCustomWird } from './customWird'
import {
  parseCustomWirdAnswers,
  parseCustomWirdChoices,
  type CustomWirdChoices,
} from './customWirdAnswers'
import { sameDefinition } from './logic'
import type { DayId, WirdVersion } from './types'

export type CustomWirdDraft = { step: number; choices: CustomWirdChoices }

function readAnswers(version: WirdVersion | undefined | null) {
  const source = version?.definition.source
  if (!source || source.kind !== 'custom' || source.schemaVersion !== 1) return null
  return parseCustomWirdAnswers(source.answers)
}

async function readVersion(database: ProductDatabase, day: DayId) {
  const rows = await database.getAllAsync<VersionRow>(
    'SELECT id, effective_from, definition_json, created_at FROM wird_versions',
  )
  return versionInForce(rows.map(asVersion), day)
}

export function createCustomWirdRepository(database: ProductDatabase) {
  const preferences = createPreferencesRepository(database)
  return {
    async readDraft(): Promise<CustomWirdDraft | null> {
      const stored = await preferences.read(PREFERENCE_KEYS.customWirdDraft)
      if (stored === null) return null
      try {
        const value: unknown = JSON.parse(stored)
        if (!value || typeof value !== 'object' || Array.isArray(value)) return null
        const draft = value as Record<string, unknown>
        const choices = parseCustomWirdChoices(draft.choices)
        if (
          typeof draft.step !== 'number' ||
          !Number.isInteger(draft.step) ||
          draft.step < 0 ||
          !choices
        )
          return null
        return { step: draft.step, choices }
      } catch {
        return null
      }
    },
    saveDraft(draft: CustomWirdDraft, at: number): Promise<void> {
      return queueWrite(() =>
        preferences.write(PREFERENCE_KEYS.customWirdDraft, JSON.stringify(draft), at),
      )
    },
    clearDraft(): Promise<void> {
      return queueWrite(() => preferences.clear(PREFERENCE_KEYS.customWirdDraft))
    },
    async readCurrentChoices(today: DayId): Promise<CustomWirdChoices | null> {
      const answers = readAnswers(await readVersion(database, nextDay(today)))
      return answers ? parseCustomWirdChoices(answers) : null
    },
    async confirm(
      choices: CustomWirdChoices,
      today: DayId,
      at: number,
    ): Promise<Result<{ created: boolean }>> {
      try {
        let created = false
        await queueWrite(() =>
          database.withExclusiveTransactionAsync(async (transaction) => {
            const parsed = parseCustomWirdChoices(choices)
            if (!parsed) throw new Error('Invalid custom wird choices')
            const effectiveFrom = nextDay(today)
            const current = await readVersion(transaction, effectiveFrom)
            const previous = readAnswers(current)
            const fastingAnchorDay =
              parsed.fasting === 'alternate'
                ? previous?.fasting === 'alternate'
                  ? previous.fastingAnchorDay
                  : effectiveFrom
                : null
            const definition = buildCustomWird({ ...parsed, fastingAnchorDay })
            if (!current || !sameDefinition(definition, current.definition)) {
              await transaction.runAsync(
                `INSERT INTO wird_versions (id, effective_from, definition_json, created_at) VALUES (${SQLITE_ID}, ?, ?, ?)`,
                effectiveFrom,
                JSON.stringify(definition),
                Math.max(at, (current?.createdAt ?? at - 1) + 1),
              )
              created = true
            }
            await createPreferencesRepository(transaction).clear(PREFERENCE_KEYS.customWirdDraft)
          }),
        )
        if (created) void requestWidgetSnapshotWrite()
        return { ok: true, value: { created } }
      } catch (cause: unknown) {
        logger.error('Custom wird confirmation failed', cause)
        return { ok: false, error: 'confirm_failed' }
      }
    },
  }
}
