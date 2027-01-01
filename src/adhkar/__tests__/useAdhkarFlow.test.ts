import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { Dhikr } from '../../content/adhkar'
import type { AdhkarProgressRepository } from '../../db/contracts'
import type { Result } from '../../lib/result'
import type { WirdEntry } from '../../wird/types'
import type { FlowState } from '../logic'

import { useAdhkarFlow } from '../useAdhkarFlow'
import { refreshLiveRepositoryQueries } from '../../shell/useLiveRepositoryQuery'

jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }))
jest.mock('../../shell/useLiveRepositoryQuery', () => ({ refreshLiveRepositoryQueries: jest.fn() }))

type Progress = Awaited<ReturnType<AdhkarProgressRepository['readFlowProgress']>>

const mockRepository = {
  readFlowProgress: jest.fn<Promise<Progress>, [string, string]>(),
  writeFlowProgress: jest.fn<Promise<void>, [string, string, FlowState]>(),
  clearFlowProgress: jest.fn<Promise<void>, [string]>(),
  isLinkedWirdItemDone: jest.fn<Promise<boolean>, [string, string]>(),
  completeLinkedWirdItem: jest.fn<
    Promise<Result<WirdEntry | null>>,
    [string, string, number, 'dhikr' | 'set']
  >(),
}

jest.mock('../db', () => ({
  createAdhkarRepository: () => mockRepository,
}))

const ITEMS: Dhikr[] = [
  { id: 'morning-1', text: 'ذكر', repeat: 1 },
  { id: 'morning-2', text: 'ذكر آخر', repeat: 1 },
]
const DAY = '2026-09-20'

describe('useAdhkarFlow', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRepository.readFlowProgress.mockResolvedValue(undefined)
    mockRepository.isLinkedWirdItemDone.mockResolvedValue(false)
    mockRepository.completeLinkedWirdItem.mockResolvedValue({ ok: true, value: null })
  })

  it.each([
    [{ ok: true, value: { id: 'entry' } as WirdEntry }, 1],
    [{ ok: true, value: null }, 0],
    [{ ok: false, error: 'write failed' }, 0],
  ] as const)(
    'refreshes only when the linked completion inserts an entry',
    async (completion, calls) => {
      mockRepository.completeLinkedWirdItem.mockResolvedValue(completion)
      const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, DAY))
      await waitFor(() => expect(mockRepository.isLinkedWirdItemDone).toHaveBeenCalled(), {
        timeout: 5000,
      })
      await act(async () => {
        result.current.tap(0)
        result.current.tap(1)
        await Promise.resolve()
      })
      expect(refreshLiveRepositoryQueries).toHaveBeenCalledTimes(calls * 2)
    },
  )

  it('does not count the next dhikr for a tap made before it was drawn', async () => {
    const { result } = renderHook(() => useAdhkarFlow('sleep', ITEMS, DAY))
    await act(async () => {
      expect(result.current.tap(0)).toBe(true)
      expect(result.current.tap(0)).toBe(false)
    })
    expect(result.current.state).toEqual({ index: 1, count: 0, finished: false })
  })

  it('rejects a tap while saved progress is still loading', async () => {
    mockRepository.readFlowProgress.mockReturnValue(new Promise(() => undefined))
    const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, DAY))
    await act(async () => {
      expect(result.current.tap(0)).toBe(false)
    })
    expect(mockRepository.writeFlowProgress).not.toHaveBeenCalled()
  })

  it('resumes saved morning progress and appends one linked completion at the end', async () => {
    mockRepository.readFlowProgress.mockResolvedValue({
      categoryId: 'morning',
      day: DAY,
      index: 1,
      count: 0,
      finished: false,
    })
    const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, DAY, () => 123))

    await waitFor(() => expect(result.current.state.index).toBe(1))
    await act(async () => result.current.tap(result.current.state.index))

    expect(mockRepository.writeFlowProgress).toHaveBeenCalledWith('morning', DAY, {
      index: 1,
      count: 1,
      finished: true,
    })
    expect(mockRepository.completeLinkedWirdItem).toHaveBeenCalledWith(
      '2026-09-20',
      'morning',
      123,
      'set',
    )
  })

  it('completes a dhikr only after its repetitions and marks the set at the end', async () => {
    const items = [{ ...ITEMS[0], repeat: 2 }, ITEMS[1]]
    const { result } = renderHook(() => useAdhkarFlow('morning', items, DAY, () => 123))
    await waitFor(() => expect(mockRepository.isLinkedWirdItemDone).toHaveBeenCalled())
    await act(async () => {
      result.current.tap(0)
    })
    expect(mockRepository.completeLinkedWirdItem).not.toHaveBeenCalled()
    await act(async () => {
      result.current.tap(0)
    })
    expect(mockRepository.completeLinkedWirdItem).toHaveBeenCalledWith(DAY, 'morning', 123, 'dhikr')
    expect(result.current.markedInWird).toBe(false)
    await act(async () => {
      result.current.tap(1)
    })
    expect(mockRepository.completeLinkedWirdItem).toHaveBeenCalledWith(DAY, 'morning', 123, 'set')
    expect(result.current.markedInWird).toBe(true)
  })

  it('shows a pre-existing linked wird completion as finished', async () => {
    mockRepository.isLinkedWirdItemDone.mockResolvedValue(true)
    const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, DAY))

    await waitFor(() => expect(result.current.state.finished).toBe(true))
    expect(result.current.markedInWird).toBe(true)
  })

  it('resets repeatable categories when their route is revisited', async () => {
    const { result, rerender } = renderHook(
      ({ categoryId }: { categoryId: string }) => useAdhkarFlow(categoryId, ITEMS, DAY),
      { initialProps: { categoryId: 'morning' } },
    )
    await waitFor(() => expect(mockRepository.isLinkedWirdItemDone).toHaveBeenCalled())
    await act(async () => result.current.tap(result.current.state.index))
    expect(result.current.state.index).toBe(1)

    rerender({ categoryId: 'sleep' })
    expect(result.current.state).toEqual({ index: 0, count: 0, finished: false })
    expect(mockRepository.writeFlowProgress).toHaveBeenCalledTimes(1)
  })

  it('starts repeatable progress over after a reader remount', async () => {
    const first = renderHook(() => useAdhkarFlow('sleep', ITEMS, DAY))
    await act(async () => first.result.current.tap(first.result.current.state.index))
    expect(first.result.current.state.index).toBe(1)
    first.unmount()

    const second = renderHook(() => useAdhkarFlow('sleep', ITEMS, DAY))
    expect(second.result.current.state).toEqual({ index: 0, count: 0, finished: false })
  })

  it('does not let an old category hydration overwrite the current flow', async () => {
    let resolveLinked: (value: boolean) => void = () => undefined
    mockRepository.isLinkedWirdItemDone.mockImplementation(
      () => new Promise<boolean>((resolve) => (resolveLinked = resolve)),
    )
    const { result, rerender } = renderHook(
      ({ categoryId }: { categoryId: string }) => useAdhkarFlow(categoryId, ITEMS, DAY),
      { initialProps: { categoryId: 'morning' } },
    )

    await waitFor(() => expect(mockRepository.isLinkedWirdItemDone).toHaveBeenCalled())
    rerender({ categoryId: 'sleep' })
    await act(async () => resolveLinked(true))
    await act(async () => result.current.tap(result.current.state.index))

    expect(result.current.state.index).toBe(1)
  })

  it('does not overwrite saved progress when tapped before hydration completes', async () => {
    let resolveSaved: (value: Progress | undefined) => void = () => undefined
    mockRepository.readFlowProgress.mockImplementation(
      () => new Promise<Progress | undefined>((resolve) => (resolveSaved = resolve)),
    )
    const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, DAY))

    await waitFor(() => expect(mockRepository.readFlowProgress).toHaveBeenCalled())
    await act(async () => result.current.tap(result.current.state.index))
    await act(async () =>
      resolveSaved({ categoryId: 'morning', day: DAY, index: 0, count: 0, finished: false }),
    )

    expect(result.current.state.index).toBe(0)
    expect(mockRepository.writeFlowProgress).not.toHaveBeenCalled()
  })

  it('discards a stored flow row whose active index is outside the category', async () => {
    mockRepository.readFlowProgress.mockResolvedValue({
      categoryId: 'morning',
      day: DAY,
      index: 99,
      count: 0,
      finished: false,
    })

    const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, DAY))

    await waitFor(() => expect(mockRepository.readFlowProgress).toHaveBeenCalled())
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
    expect(result.current.state).toEqual({ index: 0, count: 0, finished: false })
  })

  it('resumes a stored finished flow without appending another linked entry', async () => {
    mockRepository.readFlowProgress.mockResolvedValue({
      categoryId: 'morning',
      day: DAY,
      index: 1,
      count: 1,
      finished: true,
    })

    const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, DAY))

    await waitFor(() => expect(result.current.state.finished).toBe(true))
    expect(mockRepository.completeLinkedWirdItem).not.toHaveBeenCalled()
  })

  it('restarts the guided flow and clears persisted progress', async () => {
    const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, DAY))

    await waitFor(() => expect(mockRepository.isLinkedWirdItemDone).toHaveBeenCalled())
    await act(async () => result.current.tap(result.current.state.index))
    expect(result.current.state.index).toBe(1)

    await act(async () => result.current.restart())

    expect(result.current.state).toEqual({ index: 0, count: 0, finished: false })
    expect(mockRepository.clearFlowProgress).toHaveBeenCalledWith('morning')
  })

  it('ignores a progress row returned for a different day', async () => {
    mockRepository.readFlowProgress.mockResolvedValue({
      categoryId: 'morning',
      day: DAY,
      index: 1,
      count: 0,
      finished: false,
    })

    const { result } = renderHook(() => useAdhkarFlow('morning', ITEMS, '2026-09-21'))

    await waitFor(() => expect(mockRepository.readFlowProgress).toHaveBeenCalled())
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
    expect(result.current.state).toEqual({ index: 0, count: 0, finished: false })
  })
})
