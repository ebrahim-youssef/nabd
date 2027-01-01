import '../global.css'

import { Stack } from 'expo-router'
import { hideAsync as hideSplashAsync, preventAutoHideAsync } from 'expo-splash-screen'
import { SQLiteProvider } from 'expo-sqlite'
import { StatusBar } from 'expo-status-bar'
import { useColorScheme } from 'nativewind'
import { useCallback, useEffect, useRef, useState } from 'react'
import { I18nManager } from 'react-native'

import { DATABASE_NAME, migrateDatabase } from '../src/db/database'
import { CountdownNotificationBootstrap } from '../src/device/useCountdownNotification'
import { PrayerAlarmsBootstrap } from '../src/device/usePrayerAlarms'
import { PrayerActionDrainBootstrap } from '../src/device/PrayerActionDrainBootstrap'
import { WidgetSnapshotWriterBootstrap } from '../src/device/WidgetSnapshotWriterBootstrap'
import { logger } from '../src/observability/logger'
import { DatabaseError, DatabaseLoading } from '../src/shell/DatabaseStatus'
import { WirdTodayProvider } from '../src/day-plan/WirdTodayProvider'
import { ThemeProvider } from '../src/preferences/ThemeProvider'

I18nManager.allowRTL(true)
I18nManager.forceRTL(true)

// ThemeProvider hides the splash once the saved theme is known, so a wrong colour never shows.
void preventAutoHideAsync()
const SPLASH_TIMEOUT_MS = 3_000

type DatabaseStatus = 'loading' | 'ready' | 'error'

function RootLayout() {
  const { colorScheme } = useColorScheme()
  const [status, setStatus] = useState<DatabaseStatus>('loading')
  const [attempt, setAttempt] = useState(0)
  const openErrorScheduled = useRef(false)

  useEffect(() => {
    const timeout = setTimeout(() => void hideSplashAsync(), SPLASH_TIMEOUT_MS)
    return () => clearTimeout(timeout)
  }, [])

  useEffect(() => {
    if (status === 'error') void hideSplashAsync()
  }, [status])

  const initializeDatabase = useCallback(
    async (database: Parameters<typeof migrateDatabase>[0]) => {
      try {
        await migrateDatabase(database)
        setStatus('ready')
      } catch (cause) {
        logger.error('Native database migration failed', cause)
        setStatus('error')
      }
    },
    [],
  )

  const handleOpenError = useCallback((cause: Error) => {
    if (openErrorScheduled.current) return
    openErrorScheduled.current = true
    queueMicrotask(() => {
      logger.error('Native database open failed', cause)
      setStatus('error')
    })
  }, [])

  const retry = useCallback(() => {
    openErrorScheduled.current = false
    setStatus('loading')
    setAttempt((current) => current + 1)
  }, [])

  if (status === 'error') return <DatabaseError onRetry={retry} />

  return (
    <>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      {status === 'loading' ? <DatabaseLoading /> : null}
      <SQLiteProvider
        key={attempt}
        databaseName={DATABASE_NAME}
        onError={handleOpenError}
        onInit={initializeDatabase}
      >
        <WirdTodayProvider>
          <ThemeProvider>
            <PrayerAlarmsBootstrap />
            <WidgetSnapshotWriterBootstrap />
            <PrayerActionDrainBootstrap />
            <CountdownNotificationBootstrap />
            <Stack screenOptions={{ headerShown: false }} />
          </ThemeProvider>
        </WirdTodayProvider>
      </SQLiteProvider>
    </>
  )
}

export default RootLayout
