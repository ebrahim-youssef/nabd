import { Tabs } from 'expo-router'
import { useEffect } from 'react'

import { BottomNav } from '../../src/shell/BottomNav'
import { useOnboardingComplete } from '../../src/onboarding/completion'
import { logger } from '../../src/observability/logger'
import { DatabaseError } from '../../src/shell/DatabaseStatus'
import { ToastProvider } from '../../src/ui/ToastProvider'
import { CompletionCelebration } from '../../src/wird/CompletionCelebration'

function TabsContent() {
  const isOnboardingComplete = useOnboardingComplete()

  return (
    <ToastProvider>
      <Tabs
        backBehavior="history"
        screenOptions={{ headerShown: false }}
        tabBar={() => <BottomNav isVisible={isOnboardingComplete} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="today" />
        <Tabs.Screen name="adhkar" />
        <Tabs.Screen name="more" />
        <Tabs.Screen name="level" />
        <Tabs.Screen name="custom-wird" />
        <Tabs.Screen name="libraries" />
        <Tabs.Screen name="niyyat" />
        <Tabs.Screen name="prayer-times" />
        <Tabs.Screen name="qada" />
        <Tabs.Screen name="settings" />
        <Tabs.Screen name="stats" />
      </Tabs>
      <CompletionCelebration />
    </ToastProvider>
  )
}

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => {
    logger.error('Native database route failed', error)
  }, [error])

  return <DatabaseError onRetry={retry} />
}

export default function TabsLayout() {
  return <TabsContent />
}
