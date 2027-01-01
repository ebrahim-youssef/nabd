import type { WirdDefinition, WirdVersion } from '../types'
import { WIRD_LEVELS } from '../../content/levels'

import { levelMatching, parseDefinition, planVersionHealing } from '../logic'

const TODAY = '2026-10-18'

function version(definition: WirdDefinition): WirdVersion {
  return {
    id: 'current-version',
    effectiveFrom: TODAY,
    definition,
    createdAt: 100,
  }
}

describe('planVersionHealing', () => {
  it('plans the matched level definition for tomorrow', () => {
    const changedDefinition = {
      ...WIRD_LEVELS[0].wird,
      items: WIRD_LEVELS[0].wird.items.map((item, index) =>
        index === 0 ? { ...item, label: `${item.label} changed` } : item,
      ),
    }

    expect(planVersionHealing(version(changedDefinition), WIRD_LEVELS, TODAY)).toEqual({
      definition: WIRD_LEVELS[0].wird,
      effectiveFrom: '2026-10-19',
    })
  })

  it.each([
    ['no current version', null],
    ['an unchanged definition', version(WIRD_LEVELS[0].wird)],
    [
      'a custom definition',
      version({
        areas: [{ id: 'custom-area', label: 'ورد مخصص', order: 0 }],
        items: [{ id: 'custom-item', areaId: 'custom-area', label: 'دعاء', kind: 'checkbox' }],
      }),
    ],
  ])('returns no plan for %s', (_caseName, current) => {
    expect(planVersionHealing(current, WIRD_LEVELS, TODAY)).toBeNull()
  })
})

describe('parseDefinition', () => {
  const definition = WIRD_LEVELS[0].wird
  const [first, second, ...rest] = definition.items
  const { id: _id, ...firstWithoutId } = first

  it.each([
    ['an empty object', {}],
    ['items that are not an array', { areas: [], items: {} }],
    ['an item missing its id', { ...definition, items: [firstWithoutId, second, ...rest] }],
    [
      'two items that share an id',
      { ...definition, items: [first, { ...second, id: first.id }, ...rest] },
    ],
  ])('rejects %s', (_description, value) => {
    expect(parseDefinition(JSON.stringify(value))).toBeNull()
  })

  it('reads a valid definition', () => {
    expect(parseDefinition(JSON.stringify(definition))).toEqual(definition)
  })
})

describe('definition identity', () => {
  it('heals a preset even when its counter target changed', () => {
    const definition = {
      ...WIRD_LEVELS[1].wird,
      items: WIRD_LEVELS[1].wird.items.map((item) =>
        item.kind === 'counter' ? { ...item, target: 999 } : item,
      ),
    }
    expect(levelMatching(definition, WIRD_LEVELS)?.id).toBe('level-2')
    expect(planVersionHealing(version(definition), WIRD_LEVELS, TODAY)?.definition).toEqual(
      WIRD_LEVELS[1].wird,
    )
  })

  it('does not match or heal a custom definition with a preset target', () => {
    const definition = {
      ...WIRD_LEVELS[1].wird,
      source: { kind: 'custom', schemaVersion: 1, answers: {} },
    } as unknown as WirdDefinition
    expect(levelMatching(definition, WIRD_LEVELS)).toBeNull()
    expect(planVersionHealing(version(definition), WIRD_LEVELS, TODAY)).toBeNull()
  })

  it('heals an old definition once', () => {
    const { source: _source, ...definition } = WIRD_LEVELS[0].wird
    const plan = planVersionHealing(version(definition), WIRD_LEVELS, TODAY)
    expect(plan?.definition.source).toEqual({ kind: 'preset', levelId: 'level-1' })
    expect(planVersionHealing(version(plan!.definition), WIRD_LEVELS, TODAY)).toBeNull()
  })

  it('drops an invalid source without dropping the definition', () => {
    const { source: _source, ...definition } = WIRD_LEVELS[0].wird
    expect(
      parseDefinition(
        JSON.stringify({ ...definition, source: { kind: 'preset', levelId: 'unknown' } }),
      ),
    ).toEqual(definition)
  })
})
