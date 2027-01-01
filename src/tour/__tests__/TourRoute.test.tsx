import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'

import { TOUR_COPY } from '../copy'
import { createTourRepository } from '../db'
import type { TourState } from '../logic'
import { TourEntry } from '../TourEntry'
import { TourRoute } from '../TourRoute'

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() }
let mockFocus: () => void = () => undefined

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void) => {
      mockFocus = effect
      useEffect(effect, [effect])
    },
  }
})
jest.mock('expo-sqlite', () => {
  const database = {}
  return { useSQLiteContext: () => database }
})
jest.mock('../db', () => ({ createTourRepository: jest.fn() }))
jest.mock('../../observability/logger', () => ({ logger: { error: jest.fn() } }))
jest.mock('nativewind', () => ({ useColorScheme: () => ({}) }))
jest.mock('lucide-react-native', () => {
  const MockIcon = () => null
  return {
    BookOpen: MockIcon,
    CalendarDays: MockIcon,
    ChevronDown: MockIcon,
    ChevronLeft: MockIcon,
    ChevronUp: MockIcon,
    Ellipsis: MockIcon,
    Home: MockIcon,
    X: MockIcon,
  }
})

const read = jest.fn<Promise<TourState | null>, []>()
const save = jest.fn<Promise<void>, [TourState, number]>()
const savedStates = () => save.mock.calls.map(([state]) => state)

beforeEach(() => {
  jest.clearAllMocks()
  mockRouter.canGoBack.mockReturnValue(true)
  save.mockResolvedValue(undefined)
  jest.mocked(createTourRepository).mockReturnValue({ read, save })
})

describe('TourRoute', () => {
  it('continues an interrupted tour from its saved slide', async () => {
    read.mockResolvedValue({ status: 'active', slide: 4 })
    render(<TourRoute />)
    expect(await screen.findByText(TOUR_COPY.slides[3].title)).toBeTruthy()
  })

  it('starts a replay at the first slide', async () => {
    read.mockResolvedValue({ status: 'completed' })
    render(<TourRoute />)
    expect(await screen.findByText(TOUR_COPY.slides[0].title)).toBeTruthy()
  })

  it('still opens and closes when the state cannot be read or saved', async () => {
    read.mockRejectedValue(new Error('disk'))
    save.mockRejectedValue(new Error('disk'))
    render(<TourRoute />)
    fireEvent.press(await screen.findByTestId('tour-skip'))
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('leaves once when skip is pressed twice', async () => {
    read.mockResolvedValue({ status: 'active', slide: 1 })
    render(<TourRoute />)
    const skip = await screen.findByTestId('tour-skip')
    fireEvent.press(skip)
    fireEvent.press(skip)
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
    expect(savedStates()).toEqual([{ status: 'active', slide: 1 }, { status: 'dismissed' }])
  })

  it('opens Home when there is no screen to return to', async () => {
    mockRouter.canGoBack.mockReturnValue(false)
    read.mockResolvedValue(null)
    render(<TourRoute />)
    fireEvent.press(await screen.findByTestId('tour-skip'))
    expect(mockRouter.replace).toHaveBeenCalledWith('/')
  })
})

describe('TourEntry', () => {
  it('opens an unfinished tour once per launch', async () => {
    read.mockResolvedValue({ status: 'active', slide: 1 })
    render(<TourEntry />)
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/tour'))
    await act(async () => mockFocus())
    expect(mockRouter.push).toHaveBeenCalledTimes(1)
  })

  it('offers the tour and opens it on request', async () => {
    read.mockResolvedValue({ status: 'available' })
    render(<TourEntry />)
    fireEvent.press(await screen.findByTestId('tour-invitation-open'))
    expect(mockRouter.push).toHaveBeenCalledWith('/tour')
    expect(screen.queryByTestId('tour-invitation')).toBeNull()
  })

  it('keeps a dismissed offer away', async () => {
    read.mockResolvedValue({ status: 'available' })
    render(<TourEntry />)
    fireEvent.press(await screen.findByTestId('tour-invitation-dismiss'))
    expect(savedStates()).toEqual([{ status: 'dismissed' }])
    await act(async () => mockFocus())
    expect(screen.queryByTestId('tour-invitation')).toBeNull()
  })

  it.each([null, { status: 'dismissed' }, { status: 'completed' }] as const)(
    'shows nothing for %j',
    async (state) => {
      read.mockResolvedValue(state)
      render(<TourEntry />)
      await act(async () => undefined)
      expect(screen.queryByTestId('tour-invitation')).toBeNull()
      expect(mockRouter.push).not.toHaveBeenCalled()
    },
  )
})
