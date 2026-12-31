import {
  act,
  fireEvent,
  getMockContext,
  renderRouter,
  screen,
  waitFor,
} from 'expo-router/testing-library'
import { ExpoRoot } from 'expo-router/build/ExpoRoot'
import type { ReactNode } from 'react'

import { shellCopy } from '../shell/copy'

import { NATIVE_SHELL_COPY } from '../shell/constants'

jest.mock('../wird/CompletionCelebration', () => ({ CompletionCelebration: () => null }))
jest.mock('../day-plan/WirdTodayProvider', () => ({
  WirdTodayProvider: ({ children }: { children: ReactNode }) => children,
  useWirdToday: () => '2026-09-14',
  useWirdDayTimes: () => null,
}))

const mockSQLiteState = {
  shouldFail: false,
  openCalls: 0,
}

const mockNativeWindState = {
  colorScheme: 'light' as 'light' | 'dark',
}

const mockStatusBar = jest.fn(() => null)

jest.mock('expo', () => {
  const actual = jest.requireActual('expo')

  class NativeStatement {
    source = ''

    async runAsync() {
      return {
        changes: 0,
        firstRowValues: this.source.includes('SELECT version FROM schema_version') ? [4] : [],
        lastInsertRowId: 0,
      }
    }

    async getColumnNamesAsync() {
      return this.source.includes('SELECT version FROM schema_version') ? ['version'] : []
    }

    async stepAsync() {
      return null
    }

    async finalizeAsync() {}
  }

  class NativeDatabase {
    constructor() {
      mockSQLiteState.openCalls += 1
    }

    async initAsync() {}

    async closeAsync() {}

    async execAsync() {
      if (mockSQLiteState.shouldFail) throw new Error('migration failed')
    }

    async prepareAsync(statement: NativeStatement, source: string) {
      statement.source = source
    }
  }

  return {
    ...actual,
    requireNativeModule: (name: string) =>
      name === 'ExpoSQLite'
        ? {
            NativeDatabase,
            NativeStatement,
            defaultDatabaseDirectory: 'SQLite',
            ensureDatabasePathExistsAsync: async () => undefined,
          }
        : actual.requireNativeModule(name),
  }
})

jest.mock('lucide-react-native', () => {
  const React = require('react') as typeof import('react')
  const MockIcon = () => React.createElement('View')
  return {
    ArrowRight: MockIcon,
    BarChart3: MockIcon,
    BookOpen: MockIcon,
    CalendarDays: MockIcon,
    Check: MockIcon,
    ChevronLeft: MockIcon,
    Clock: MockIcon,
    Download: MockIcon,
    Ellipsis: MockIcon,
    Home: MockIcon,
    LibraryBig: MockIcon,
    Play: MockIcon,
    Settings: MockIcon,
    ShieldCheck: MockIcon,
    Square: MockIcon,
    TriangleAlert: MockIcon,
    Upload: MockIcon,
  }
})

jest.mock('expo-location/next', () => ({ Location: { reverseGeocode: jest.fn() } }))

jest.mock('nativewind', () => ({
  vars: () => ({}),
  useColorScheme: () => ({
    colorScheme: mockNativeWindState.colorScheme,
    setColorScheme: jest.fn(),
  }),
}))

jest.mock('expo-status-bar', () => ({
  ...jest.requireActual('expo-status-bar'),
  StatusBar: mockStatusBar,
}))

function resetDatabaseMock() {
  mockSQLiteState.shouldFail = false
  mockSQLiteState.openCalls = 0
}

async function resolveDatabase() {
  await waitFor(() => expect(mockSQLiteState.openCalls).toBeGreaterThan(0))
}

beforeEach(() => {
  Object.assign(globalThis, { __DEV__: false })
  mockNativeWindState.colorScheme = 'light'
  mockStatusBar.mockClear()
  resetDatabaseMock()
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

describe('native root layout', () => {
  it.each([
    ['dark', 'light'],
    ['light', 'dark'],
  ] as const)(
    'maps the %s NativeWind scheme to %s status bar icons',
    async (colorScheme, style) => {
      mockNativeWindState.colorScheme = colorScheme

      await renderRouter('./app')

      await waitFor(() => {
        expect(mockStatusBar).toHaveBeenLastCalledWith(
          expect.objectContaining({ style }),
          undefined,
        )
      })
    },
  )

  it('keeps the root navigator visible while tabs wait for SQLite, then renders home', async () => {
    const router = await renderRouter('./app')

    expect(router.getRouterState()).toBeDefined()
    expect(screen.getByTestId('database-loading')).toBeTruthy()

    await act(async () => {
      await resolveDatabase()
    })
    await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy())

    expect(screen.getByTestId('onboarding-welcome')).toBeTruthy()
    const initCalls = mockSQLiteState.openCalls
    router.rerender(<ExpoRoot context={getMockContext('./app')} location="/" />)
    expect(mockSQLiteState.openCalls).toBe(initCalls)
  })

  it('shows the Arabic error screen, then retries migration on a fresh provider', async () => {
    mockSQLiteState.shouldFail = true
    await renderRouter('./app')

    await act(async () => {
      await resolveDatabase()
    })

    await waitFor(() => expect(screen.getByTestId('database-error')).toBeTruthy())
    expect(screen.getByText(NATIVE_SHELL_COPY.databaseError)).toBeTruthy()

    mockSQLiteState.shouldFail = false
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: shellCopy.retry }))
    })
    await act(async () => {
      await resolveDatabase()
    })

    await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy())
  })
})
