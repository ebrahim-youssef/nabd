import type { Dhikr } from '../content/adhkar'
import type { ChecklistItemView, DayId } from '../wird/types'
import { useFocusEffect } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { logger } from '../observability/logger'
import { useWirdChecklist } from '../wird/useWirdChecklist'
import { createDhikrCompletionRepository } from '../counter/db'
import { computeDailyItemState } from './logic'
import { useWirdToday } from '../day-plan/WirdTodayProvider'
import { refreshLiveRepositoryQueries } from '../shell/useLiveRepositoryQuery'

type PendingAction = Promise<void>

type Progress = {
  day: DayId
  counts: Record<string, number>
  // A restarted item is counted from the screen, not seeded from an already-done wird entry.
  restarted: Record<string, boolean>
  failedItems: Record<string, boolean>
  isCountsLoaded: boolean
  loadFailed: boolean
}

const emptyProgress = (day: DayId): Progress => ({
  day,
  counts: {},
  restarted: {},
  failedItems: {},
  isCountsLoaded: false,
  loadFailed: false,
})

export function useDailyAdhkarProgress() {
  const database = useSQLiteContext()
  const repository = useMemo(() => createDhikrCompletionRepository(database), [database])
  const today = useWirdToday()
  const [progress, setProgress] = useState(() => emptyProgress(today))
  const { counts, restarted, failedItems, isCountsLoaded, loadFailed } =
    progress.day === today ? progress : emptyProgress(today)
  const countsRef = useRef<Record<string, number>>({})
  const dayRef = useRef(today)
  // Items changed on screen since the last successful load: their screen value beats the database.
  const touchedItems = useRef(new Set<string>())
  const attemptGenerations = useRef(new Map<string, number>())
  const pendingActions = useRef(new Map<string, PendingAction>())
  const { areas, isLoading, refresh } = useWirdChecklist(today)
  const checklistItems = useMemo(
    () => new Map(areas.flatMap((area) => area.items).map((item) => [item.id, item])),
    [areas],
  )

  const updateProgress = useCallback(
    (day: DayId, change: (current: Progress) => Partial<Progress>) =>
      setProgress((stored) => {
        const current = stored.day === day ? stored : emptyProgress(day)
        return { ...current, ...change(current) }
      }),
    [],
  )

  const switchDay = useCallback((nextDay: DayId) => {
    dayRef.current = nextDay
    countsRef.current = {}
    touchedItems.current.clear()
    setProgress(emptyProgress(nextDay))
    attemptGenerations.current.forEach((generation, itemId) => {
      attemptGenerations.current.set(itemId, generation + 1)
    })
  }, [])

  const loadSavedCounts = useCallback(
    async (day: DayId) => {
      const result = await repository.loadDailyCounts(day)
      if (dayRef.current !== day) return
      // A failed first read keeps counts locked so taps cannot overwrite stored progress; the reader
      // offers a retry and the next focus retries too.
      if (!result.ok) {
        updateProgress(day, (current) => (current.isCountsLoaded ? {} : { loadFailed: true }))
        return
      }
      const touched = [...touchedItems.current]
      const merged = Object.fromEntries(
        Object.entries(result.value).map(([itemId, record]) => [itemId, record.count]),
      )
      const loadedRestarted = Object.fromEntries(
        Object.entries(result.value).map(([itemId, record]) => [itemId, record.restarted]),
      )
      touched.forEach((itemId) => {
        if (itemId in countsRef.current) merged[itemId] = countsRef.current[itemId]
      })
      // Items with a queued write are still ahead of what this read could have seen.
      touched.forEach((itemId) => {
        if (!pendingActions.current.has(itemId)) touchedItems.current.delete(itemId)
      })
      countsRef.current = merged
      updateProgress(day, (current) => {
        touched.forEach((itemId) => {
          if (itemId in current.restarted) loadedRestarted[itemId] = current.restarted[itemId]
        })
        return {
          counts: merged,
          restarted: loadedRestarted,
          isCountsLoaded: true,
          loadFailed: false,
        }
      })
    },
    [repository, updateProgress],
  )

  const retryLoad = useCallback(() => {
    updateProgress(today, () => ({ loadFailed: false }))
    void loadSavedCounts(today)
  }, [loadSavedCounts, today, updateProgress])

  // Saves, completions and resets for one item run in tap order, so a reset cannot be overtaken.
  const enqueueForItem = useCallback((itemId: string, action: () => Promise<void>) => {
    const previous = pendingActions.current.get(itemId) ?? Promise.resolve()
    const tracked = previous.then(action).finally(() => {
      if (pendingActions.current.get(itemId) === tracked) pendingActions.current.delete(itemId)
    })
    pendingActions.current.set(itemId, tracked)
    return tracked
  }, [])

  useFocusEffect(
    useCallback(() => {
      const focusedDay = today
      if (focusedDay !== dayRef.current) {
        switchDay(focusedDay)
      }
      refresh()
      void loadSavedCounts(focusedDay)
      return undefined
    }, [loadSavedCounts, refresh, switchDay, today]),
  )

  const reset = useCallback(
    (itemId: string) => {
      const generation = attemptGenerations.current.get(itemId) ?? 0
      attemptGenerations.current.set(itemId, generation + 1)
      touchedItems.current.add(itemId)
      // The database stores the same flag, decided from the wird entry when the reset runs. A count
      // at the target covers a finish whose checklist refresh has not landed yet.
      const linked = checklistItems.get(itemId)
      const wasDone =
        restarted[itemId] === true ||
        linked?.done === true ||
        (linked?.target !== undefined && (countsRef.current[itemId] ?? 0) >= linked.target)
      const next = { ...countsRef.current, [itemId]: 0 }
      countsRef.current = next
      updateProgress(today, (current) => {
        const nextFailures = { ...current.failedItems }
        delete nextFailures[itemId]
        return {
          counts: next,
          restarted: { ...current.restarted, [itemId]: wasDone },
          failedItems: nextFailures,
        }
      })
      void enqueueForItem(itemId, async () => {
        await repository.resetDailyCount(today, itemId)
      })
    },
    [checklistItems, enqueueForItem, repository, restarted, today, updateProgress],
  )

  // The database decides, when the write runs, whether the wird item is still done, so a read that
  // is older than a queued completion cannot wipe a finished dhikr.
  const clearStaleCount = useCallback(
    (itemId: string, target: number) =>
      enqueueForItem(itemId, async () => {
        const result = await repository.clearStaleDailyCount(today, itemId, target)
        if (!result.ok || !result.value || dayRef.current !== today) return
        if ((countsRef.current[itemId] ?? 0) < target) return
        countsRef.current = { ...countsRef.current, [itemId]: 0 }
        updateProgress(today, (current) => ({
          counts: countsRef.current,
          restarted: { ...current.restarted, [itemId]: false },
        }))
      }),
    [enqueueForItem, repository, today, updateProgress],
  )

  // The wird entry is authoritative: a stored full count whose entry was un-ticked elsewhere is stale.
  useEffect(() => {
    if (isLoading || !isCountsLoaded) return
    checklistItems.forEach((linked, itemId) => {
      if (linked.done || linked.target === undefined) return
      if ((countsRef.current[itemId] ?? 0) >= linked.target)
        void clearStaleCount(itemId, linked.target)
    })
  }, [checklistItems, clearStaleCount, isCountsLoaded, isLoading])

  const computeItemState = useCallback(
    (item: Dhikr, count: number | undefined, checklistItem: ChecklistItemView | undefined) =>
      computeDailyItemState(
        count,
        checklistItem?.target,
        restarted[item.id] ? undefined : checklistItem?.done,
        item.repeat,
      ),
    [restarted],
  )

  const getItemState = (item: Dhikr) =>
    computeItemState(item, counts[item.id], checklistItems.get(item.id))

  const tap = useCallback(
    (item: Dhikr, checklistItem: ChecklistItemView | undefined) => {
      if (isLoading || !isCountsLoaded) return undefined
      if (dayRef.current !== today) {
        switchDay(today)
        void loadSavedCounts(today)
        return undefined
      }
      const current = computeItemState(item, countsRef.current[item.id], checklistItem)
      if (current.done) return undefined

      const count = Math.min(current.count + 1, current.target)
      touchedItems.current.add(item.id)
      const next = { ...countsRef.current, [item.id]: count }
      countsRef.current = next
      updateProgress(today, () => ({ counts: next, isCountsLoaded: true }))
      const completed = count >= current.target
      if (!completed || !checklistItem) {
        const saved = enqueueForItem(item.id, async () => {
          await repository.saveDailyCount(today, item.id, count, current.target)
        })
        return { completed, saved }
      }

      const rollbackCount = current.target - 1
      const attemptGeneration = attemptGenerations.current.get(item.id) ?? 0
      attemptGenerations.current.set(item.id, attemptGeneration)
      const markFailed = () => {
        if (
          (attemptGenerations.current.get(item.id) ?? 0) !== attemptGeneration ||
          dayRef.current !== today
        )
          return
        const rolledBack = { ...countsRef.current, [item.id]: rollbackCount }
        countsRef.current = rolledBack
        updateProgress(today, (current) => ({
          counts: rolledBack,
          failedItems: { ...current.failedItems, [item.id]: true },
          isCountsLoaded: true,
        }))
      }
      const clearFailure = () => {
        updateProgress(today, (current) => {
          if (!current.failedItems[item.id]) return {}
          const nextFailures = { ...current.failedItems }
          delete nextFailures[item.id]
          return { counts: countsRef.current, failedItems: nextFailures, isCountsLoaded: true }
        })
      }

      const saved = enqueueForItem(item.id, async () => {
        try {
          const result = await repository.completeLinkedWirdItem(today, item.id, Date.now(), count)
          if (result.ok) {
            if (result.value) refreshLiveRepositoryQueries()
            clearFailure()
            refresh()
            return
          }
          markFailed()
          logger.error('Native daily adhkar completion was not saved', null, {
            itemId: item.id,
            day: today,
          })
        } catch (cause: unknown) {
          markFailed()
          logger.error('Native daily adhkar tap failed', cause, {
            itemId: item.id,
            day: today,
          })
        }
      })
      return { completed, saved }
    },
    [
      computeItemState,
      enqueueForItem,
      isCountsLoaded,
      isLoading,
      loadSavedCounts,
      refresh,
      repository,
      switchDay,
      today,
      updateProgress,
    ],
  )

  return {
    counts,
    failedItems,
    checklistItems,
    getItemState,
    isLoading: isLoading || !isCountsLoaded,
    loadFailed,
    retryLoad,
    tap,
    reset,
  }
}
