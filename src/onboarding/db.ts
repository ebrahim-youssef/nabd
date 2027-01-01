import type { LevelId } from '../content/levels'
import type { WirdVersion } from '../wird/types'
import type { Answers, SkippedOnboarding } from './types'
import { PREFERENCE_KEYS } from '../preferences/db'
import { WIRD_LEVELS } from '../content/levels'
import { isDayId } from '../lib/day'
import { levelById } from './logic'

import { ONBOARDING_STATE_ID } from './constants'
import { hasCanonicalAnswers, parseAnswers } from './logic'
import { parseDefinition } from '../wird/logic'
import { queueWrite } from '../db/writeQueue'

type SqlValue = string | number | null

export type OnboardingDatabase = {
  getFirstAsync<T>(source: string, ...parameters: SqlValue[]): Promise<T | null>
  runAsync(source: string, ...parameters: SqlValue[]): Promise<unknown>
  withExclusiveTransactionAsync(
    task: (transaction: OnboardingDatabase) => Promise<void>,
  ): Promise<void>
}

type OnboardingRow = {
  answers_json: string
  selected_level_id: string
  completed_at: number
  effective_from: string
  wird_version_id: string
}

type WirdVersionRow = {
  id: string
  effective_from: string
  definition_json: string
  created_at: number
}

export type PersistedOnboarding = {
  answers: Answers | SkippedOnboarding
  selectedLevelId: LevelId
  completedAt: number
  effectiveFrom: string
  activeWird: WirdVersion
}

export type CompleteOnboardingInput = {
  answers: Answers | SkippedOnboarding
  selectedLevelId: LevelId
  completedAt: number
  effectiveFrom: string
  versionId: string
}

const SELECT_ONBOARDING =
  'SELECT answers_json, selected_level_id, completed_at, effective_from, wird_version_id FROM onboarding_state WHERE id = ?'
const SELECT_WIRD_VERSION =
  'SELECT id, effective_from, definition_json, created_at FROM wird_versions WHERE id = ?'
const SELECT_ANY_WIRD_VERSION = 'SELECT id FROM wird_versions LIMIT 1'
const INSERT_ONBOARDING = `INSERT INTO onboarding_state
  (id, answers_json, selected_level_id, completed_at, effective_from, wird_version_id)
  VALUES (?, ?, ?, ?, ?, ?)`
const INSERT_WIRD = `INSERT INTO wird_versions
  (id, effective_from, definition_json, created_at)
  VALUES (?, ?, ?, ?)`

function parsePersisted(
  row: OnboardingRow | null,
  version: WirdVersionRow | null,
): PersistedOnboarding | null {
  if (!row || !version) return null
  const level = WIRD_LEVELS.find((candidate) => candidate.id === row.selected_level_id)
  if (
    !level ||
    version.id !== row.wird_version_id ||
    version.effective_from !== row.effective_from ||
    !isDayId(row.effective_from) ||
    !Number.isFinite(row.completed_at) ||
    !Number.isFinite(version.created_at)
  ) {
    return null
  }
  const answers = parseAnswers(row.answers_json)
  const definition = parseDefinition(version.definition_json)
  if (!answers || !definition) return null
  return {
    answers,
    selectedLevelId: row.selected_level_id as LevelId,
    completedAt: row.completed_at,
    effectiveFrom: row.effective_from,
    activeWird: {
      id: version.id,
      effectiveFrom: version.effective_from,
      definition,
      createdAt: version.created_at,
    },
  }
}

export function createOnboardingRepository(database: OnboardingDatabase) {
  async function loadFrom(source: OnboardingDatabase): Promise<PersistedOnboarding | null> {
    const row = await source.getFirstAsync<OnboardingRow>(SELECT_ONBOARDING, ONBOARDING_STATE_ID)
    if (!row) return null
    const version = await source.getFirstAsync<WirdVersionRow>(
      SELECT_WIRD_VERSION,
      row.wird_version_id,
    )
    return parsePersisted(row, version)
  }

  return {
    async load(): Promise<PersistedOnboarding | null> {
      return loadFrom(database)
    },

    async complete(input: CompleteOnboardingInput): Promise<PersistedOnboarding> {
      const level = levelById(WIRD_LEVELS, input.selectedLevelId)
      const skipped = input.answers.kind === 'skipped' && Object.keys(input.answers).length === 1
      if (
        !level ||
        (skipped ? input.selectedLevelId !== 'level-1' : !hasCanonicalAnswers(input.answers)) ||
        !isDayId(input.effectiveFrom) ||
        !Number.isFinite(input.completedAt) ||
        input.versionId.length === 0
      ) {
        throw new Error('Invalid native onboarding completion')
      }

      let persisted: PersistedOnboarding | null = null
      await queueWrite(() =>
        database.withExclusiveTransactionAsync(async (transaction) => {
          persisted = await loadFrom(transaction)
          if (persisted) return

          const state = await transaction.getFirstAsync<OnboardingRow>(
            SELECT_ONBOARDING,
            ONBOARDING_STATE_ID,
          )
          const version =
            await transaction.getFirstAsync<Pick<WirdVersionRow, 'id'>>(SELECT_ANY_WIRD_VERSION)
          if (state || version) throw new Error('Native onboarding persistence is malformed')

          await transaction.runAsync(
            INSERT_WIRD,
            input.versionId,
            input.effectiveFrom,
            JSON.stringify(level.wird),
            input.completedAt,
          )
          await transaction.runAsync(
            INSERT_ONBOARDING,
            ONBOARDING_STATE_ID,
            JSON.stringify(input.answers),
            input.selectedLevelId,
            input.completedAt,
            input.effectiveFrom,
            input.versionId,
          )
          await transaction.runAsync(
            'INSERT OR REPLACE INTO app_preferences (key, value, updated_at) VALUES (?, ?, ?)',
            PREFERENCE_KEYS.appTour,
            JSON.stringify(skipped ? { status: 'available' } : { status: 'active', slide: 1 }),
            input.completedAt,
          )
        }),
      )
      if (persisted) return persisted
      const completed = await this.load()
      if (!completed) throw new Error('SQLite onboarding completion round trip failed')
      return completed
    },
  }
}
