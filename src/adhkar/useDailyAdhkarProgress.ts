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

export function useDailyAdhkarProgress() {
  const database = useSQLiteContext()
  const repository = useMemo(() => createDhikrCompletionRepository(database), [database])
  const today = useWirdToday()
  const [progress, setProgress] = useState<{
    day: DayId
    counts: Record<string, number>
    failedItems: Record<string, boolean>
    isCountsLoaded: boolean
  }>({ day: today, counts: {}, failedItems: {}, isCountsLoaded: false })
  const counts = progress.day === today ? progress.counts : {}
  const failedItems = progress.day === today ? progress.failedItems : {}
  const isCountsLoaded = progress.day === today && progress.isCountsLoaded
  const countsRef = useRef<Record<string, number>>({})
  const dayRef = useRef(today)
  // Items changed on screen since the last successful load: their screen value beats the database.
  const touchedItems = useRef(new Set<string>())
  // Items whose final tap has not yet been seen as done in the wird checklist.
  const completingItems = useRef(new Set<string>())
  // A restarted item is counted from the screen, not seeded from an already-done wird entry.
  const restartedItems = useRef(new Set<string>())
  const attemptGenerations = useRef(new Map<string, number>())
  const pendingActions = useRef(new Map<string, PendingAction>())
  const { areas, isLoading, refresh } = useWirdChecklist(today)
  const checklistItems = useMemo(
    () => new Map(areas.flatMap((area) => area.items).map((item) => [item.id, item])),
    [areas],
  )

  const switchDay = useCallback((nextDay: DayId) => {
    dayRef.current = nextDay
    countsRef.current = {}
    touchedItems.current.clear()
    completingItems.current.clear()
    restartedItems.current.clear()
    setProgress({ day: nextDay, counts: {}, failedItems: {}, isCountsLoaded: false })
    attemptGenerations.current.forEach((generation, itemId) => {
      attemptGenerations.current.set(itemId, generation + 1)
    })
  }, [])

  const loadSavedCounts = useCallback(
    async (day: DayId) => {
      const result = await repository.loadDailyCounts(day)
      if (dayRef.current !== day) return
      // A failed read keeps counts locked so taps cannot overwrite stored progress; the next focus retries.
      if (!result.ok) return
      const merged = { ...result.value }
      touchedItems.current.forEach((itemId) => {
        if (itemId in countsRef.current) merged[itemId] = countsRef.current[itemId]
      })
      // Items with a queued write are still ahead of what this read could have seen.
      touchedItems.current.forEach((itemId) => {
        if (!pendingActions.current.has(itemId)) touchedItems.current.delete(itemId)
      })
      countsRef.current = merged
      setProgress((current) => ({
        day,
        counts: merged,
        failedItems: current.day === day ? current.failedItems : {},
        isCountsLoaded: true,
      }))
    },
    [repository],
  )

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
      restartedItems.current.add(itemId)
      completingItems.current.delete(itemId)
      const next = { ...countsRef.current, [itemId]: 0 }
      countsRef.current = next
      setProgress((current) => {
        const nextFailures = { ...(current.day === today ? current.failedItems : {}) }
        delete nextFailures[itemId]
        return {
          day: today,
          counts: next,
          failedItems: nextFailures,
          isCountsLoaded: current.day === today && current.isCountsLoaded,
        }
      })
      void enqueueForItem(itemId, async () => {
        await repository.resetDailyCount(today, itemId)
      })
    },
    [enqueueForItem, repository, today],
  )

  // The wird entry is authoritative: a stored full count whose entry was un-ticked elsewhere is stale.
  useEffect(() => {
    if (isLoading || !isCountsLoaded) return
    checklistItems.forEach((linked, itemId) => {
      if (linked.done) {
        completingItems.current.delete(itemId)
        return
      }
      if (completingItems.current.has(itemId) || pendingActions.current.has(itemId)) return
      const stored = countsRef.current[itemId]
      if (stored !== undefined && linked.target !== undefined && stored >= linked.target)
        reset(itemId)
    })
  }, [checklistItems, isCountsLoaded, isLoading, reset])

  const computeItemState = useCallback(
    (item: Dhikr, count: number | undefined, checklistItem: ChecklistItemView | undefined) =>
      computeDailyItemState(
        count,
        checklistItem?.target,
        restartedItems.current.has(item.id) ? undefined : checklistItem?.done,
        item.repeat,
      ),
    [],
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
      if (count >= current.target && checklistItem) completingItems.current.add(item.id)
      const next = { ...countsRef.current, [item.id]: count }
      countsRef.current = next
      setProgress((current) => ({
        day: today,
        counts: next,
        failedItems: current.day === today ? current.failedItems : {},
        isCountsLoaded: true,
      }))
      if (count < current.target || !checklistItem) {
        return enqueueForItem(item.id, async () => {
          await repository.saveDailyCount(today, item.id, count, current.target)
        })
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
        completingItems.current.delete(item.id)
        const rolledBack = { ...countsRef.current, [item.id]: rollbackCount }
        countsRef.current = rolledBack
        setProgress((current) => ({
          day: today,
          counts: rolledBack,
          failedItems: {
            ...(current.day === today ? current.failedItems : {}),
            [item.id]: true,
          },
          isCountsLoaded: true,
        }))
      }
      const clearFailure = () => {
        setProgress((current) => {
          const currentFailures = current.day === today ? current.failedItems : {}
          if (!currentFailures[item.id]) return current
          const nextFailures = { ...currentFailures }
          delete nextFailures[item.id]
          return {
            day: today,
            counts: countsRef.current,
            failedItems: nextFailures,
            isCountsLoaded: true,
          }
        })
      }

      return enqueueForItem(item.id, async () => {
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
    ],
  )

  return {
    counts,
    failedItems,
    checklistItems,
    getItemState,
    isLoading: isLoading || !isCountsLoaded,
    tap,
    reset,
  }
}
