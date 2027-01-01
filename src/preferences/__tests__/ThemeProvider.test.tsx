import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { Text } from 'react-native'

import { AFTERNOON, DARK, DUSK, LIGHT, useThemeColors } from '../../../theme/tokens'
import { ThemeProvider, useThemePreference } from '../ThemeProvider'

const mockRead = jest.fn()
const mockWrite = jest.fn()
const mockSetScheme = jest.fn()
const mockError = jest.fn()
const mockHideSplash = jest.fn()
const mockStatusBar = jest.fn()
const mockDatabase = {}
let mockTimes: Record<string, number> | null = null

jest.mock('nativewind', () => ({
  vars: () => ({}),
  useColorScheme: () => ({ colorScheme: 'light', setColorScheme: mockSetScheme }),
}))
jest.mock('expo-splash-screen', () => ({ hideAsync: () => mockHideSplash() }))
jest.mock('expo-status-bar', () => ({
  StatusBar: ({ style }: { style: string }) => {
    mockStatusBar(style)
    return null
  },
}))
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDatabase }))
jest.mock('../db', () => ({
  PREFERENCE_KEYS: { theme: 'theme' },
  createPreferencesRepository: () => ({ read: mockRead, write: mockWrite }),
}))
jest.mock('../../day-plan/WirdTodayProvider', () => ({ useWirdDayTimes: () => mockTimes }))
jest.mock('../../observability/logger', () => ({
  logger: { error: (...args: unknown[]) => mockError(...args) },
}))

let observedColors: ReturnType<typeof useThemeColors>
function Child() {
  const { preference, setPreference, isAwaitingLocation } = useThemePreference()
  observedColors = useThemeColors()
  const [count, setCount] = useState(0)
  return (
    <>
      <Text testID="preference">{preference}</Text>
      <Text testID="awaiting">{String(isAwaitingLocation)}</Text>
      <Text onPress={() => setPreference('dark')}>choose dark</Text>
      <Text onPress={() => setPreference('light')}>choose light</Text>
      <Text onPress={() => setCount(count + 1)}>{`count ${count}`}</Text>
    </>
  )
}

const times = { fajr: 1000, sunrise: 3000, asr: 5000, maghrib: 7000, isha: 9000 }

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(0)
  jest.clearAllMocks()
  mockTimes = null
  mockRead.mockResolvedValue(null)
  mockWrite.mockResolvedValue(undefined)
})
afterEach(() => jest.useRealTimers())

async function settle() {
  await act(async () => {
    await Promise.resolve()
  })
}

describe('ThemeProvider', () => {
  it.each([
    [3500, 'dark'],
    [5500, 'dark'],
    [7500, 'light'],
    [9500, 'light'],
  ])('at %i picks %s status bar icons from the palette, not the phone', async (now, icons) => {
    jest.setSystemTime(now)
    mockTimes = times
    mockRead.mockResolvedValue('adaptive')
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    await settle()
    expect(mockStatusBar).toHaveBeenLastCalledWith(icons)
  })

  it('shows a saved dark theme on the first frame when the phone is light', async () => {
    mockRead.mockResolvedValue('dark')
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    await settle()
    expect(mockStatusBar.mock.calls[0]).toEqual(['light'])
    expect(observedColors).toBe(DARK)
  })

  it('waits for the read, then renders its value', async () => {
    let resolve!: (value: string) => void
    mockRead.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    expect(screen.queryByTestId('preference')).toBeNull()
    expect(mockHideSplash).not.toHaveBeenCalled()
    await act(async () => resolve('dark'))
    expect(screen.getByTestId('preference')).toHaveTextContent('dark')
    expect(mockHideSplash).toHaveBeenCalledTimes(1)
  })

  it('uses system after timeout and applies a late read', async () => {
    let resolve!: (value: string) => void
    mockRead.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    act(() => jest.advanceTimersByTime(3000))
    expect(screen.getByTestId('preference')).toHaveTextContent('system')
    await act(async () => resolve('dark'))
    expect(screen.getByTestId('preference')).toHaveTextContent('dark')
  })

  it('keeps a choice made before a late read', async () => {
    let resolve!: (value: string) => void
    mockRead.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    act(() => jest.advanceTimersByTime(3000))
    fireEvent.press(screen.getByText('choose dark'))
    await act(async () => resolve('light'))
    expect(screen.getByTestId('preference')).toHaveTextContent('dark')
  })

  it('logs a failed read and uses system', async () => {
    const error = new Error('read failed')
    mockRead.mockRejectedValue(error)
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    await settle()
    expect(mockError).toHaveBeenCalledWith('Native theme preference read failed', error)
    expect(screen.getByTestId('preference')).toHaveTextContent('system')
  })

  it.each([
    [3500, LIGHT, 'light'],
    [5500, AFTERNOON, 'light'],
    [7500, DUSK, 'dark'],
    [9500, DARK, 'dark'],
  ])('applies the stage at %s', async (now, palette, scheme) => {
    jest.setSystemTime(now as number)
    mockTimes = times
    mockRead.mockResolvedValue('adaptive')
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    await settle()
    expect(observedColors).toEqual(palette)
    expect(mockSetScheme).toHaveBeenLastCalledWith(scheme)
  })

  it('changes stage at the boundary without remounting the child', async () => {
    jest.setSystemTime(4999)
    mockTimes = times
    mockRead.mockResolvedValue('adaptive')
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    await settle()
    fireEvent.press(screen.getByText('count 0'))
    act(() => jest.advanceTimersByTime(1))
    expect(observedColors).toEqual(AFTERNOON)
    expect(screen.getByText('count 1')).toBeTruthy()
    fireEvent.press(screen.getByText('choose dark'))
    expect(screen.getByText('count 1')).toBeTruthy()
  })

  it('awaits location and applies system when adaptive times are unavailable', async () => {
    mockRead.mockResolvedValue('adaptive')
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    await settle()
    expect(screen.getByTestId('awaiting')).toHaveTextContent('true')
    expect(mockSetScheme).toHaveBeenLastCalledWith('system')
  })

  it('persists a choice and keeps it if writing fails', async () => {
    const error = new Error('write failed')
    mockWrite.mockRejectedValue(error)
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    await settle()
    fireEvent.press(screen.getByText('choose dark'))
    await settle()
    expect(mockWrite).toHaveBeenCalledWith('theme', 'dark', expect.any(Number))
    expect(mockError).toHaveBeenCalledWith('Native theme preference write failed', error)
    expect(screen.getByTestId('preference')).toHaveTextContent('dark')
  })

  it('saves quick choices one after the other', async () => {
    let finishFirstWrite!: () => void
    mockWrite.mockReturnValueOnce(
      new Promise<void>((done) => {
        finishFirstWrite = done
      }),
    )
    render(
      <ThemeProvider>
        <Child />
      </ThemeProvider>,
    )
    await settle()
    fireEvent.press(screen.getByText('choose dark'))
    fireEvent.press(screen.getByText('choose light'))
    await settle()
    expect(mockWrite).toHaveBeenCalledTimes(1)
    await act(async () => finishFirstWrite())
    await settle()
    expect(mockWrite).toHaveBeenLastCalledWith('theme', 'light', expect.any(Number))
  })
})
