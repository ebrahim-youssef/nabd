import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { View } from 'react-native'
import { hideAsync as hideSplashAsync } from 'expo-splash-screen'
import { useSQLiteContext } from 'expo-sqlite'
import { StatusBar } from 'expo-status-bar'
import { useColorScheme, vars } from 'nativewind'

import {
  AFTERNOON,
  DARK,
  DUSK,
  LIGHT,
  ThemeColorsContext,
  themeVariables,
} from '../../theme/tokens'
import { useWirdDayTimes } from '../day-plan/WirdTodayProvider'
import { queueWrite } from '../db/writeQueue'
import { logger } from '../observability/logger'
import { createPreferencesRepository, PREFERENCE_KEYS } from './db'
import { readStoredTheme, type NativeThemePreference } from './theme'
import { resolveThemeStage } from './themeStage'

const READ_TIMEOUT_MS = 3_000
const PALETTES = { light: LIGHT, afternoon: AFTERNOON, dusk: DUSK, dark: DARK }
type ThemePreferenceContextValue = {
  preference: NativeThemePreference
  setPreference: (value: NativeThemePreference) => void
  isAwaitingLocation: boolean
}
const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const database = useSQLiteContext()
  const repository = useMemo(() => createPreferencesRepository(database), [database])
  const { colorScheme, setColorScheme } = useColorScheme()
  const times = useWirdDayTimes()
  const [preference, setPreferenceState] = useState<NativeThemePreference>('system')
  const [ready, setReady] = useState(false)
  const [tick, setTick] = useState(0)
  const chosen = useRef(false)
  const appliedScheme = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    const timeout = setTimeout(() => {
      if (active) setReady(true)
    }, READ_TIMEOUT_MS)
    void repository
      .read(PREFERENCE_KEYS.theme)
      .then((value) => {
        if (!active) return
        if (!chosen.current) setPreferenceState(readStoredTheme(value))
        setReady(true)
      })
      .catch((cause: unknown) => {
        logger.error('Native theme preference read failed', cause)
        if (active) setReady(true)
      })
    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [repository])

  const resolved = preference === 'adaptive' && times ? resolveThemeStage(Date.now(), times) : null
  const scheme = resolved
    ? resolved.stage === 'light' || resolved.stage === 'afternoon'
      ? 'light'
      : 'dark'
    : preference === 'adaptive'
      ? 'system'
      : preference
  const shownScheme = scheme === 'system' ? colorScheme : scheme
  const palette = resolved ? PALETTES[resolved.stage] : shownScheme === 'dark' ? DARK : LIGHT

  useEffect(() => {
    if (!ready || appliedScheme.current === scheme) return
    appliedScheme.current = scheme
    setColorScheme(scheme)
  }, [ready, scheme, setColorScheme])

  useEffect(() => {
    if (ready) void hideSplashAsync()
  }, [ready])

  useEffect(() => {
    if (!ready || resolved?.changesAt == null) return
    const timeout = setTimeout(
      () => setTick((value) => value + 1),
      Math.max(0, resolved.changesAt - Date.now()),
    )
    return () => clearTimeout(timeout)
  }, [ready, resolved?.changesAt, tick])

  function setPreference(value: NativeThemePreference) {
    chosen.current = true
    setPreferenceState(value)
    void queueWrite(() => repository.write(PREFERENCE_KEYS.theme, value, Date.now())).catch(
      (cause: unknown) => {
        logger.error('Native theme preference write failed', cause)
      },
    )
  }

  if (!ready) return null
  return (
    <ThemePreferenceContext.Provider
      value={{ preference, setPreference, isAwaitingLocation: preference === 'adaptive' && !times }}
    >
      <ThemeColorsContext.Provider value={palette}>
        <StatusBar style={palette === DARK || palette === DUSK ? 'light' : 'dark'} />
        <View style={[{ flex: 1 }, vars(themeVariables(palette))]}>{children}</View>
      </ThemeColorsContext.Provider>
    </ThemePreferenceContext.Provider>
  )
}

export function useThemePreference(): ThemePreferenceContextValue {
  const value = useContext(ThemePreferenceContext)
  if (!value) throw new Error('useThemePreference must be used inside ThemeProvider')
  return value
}
