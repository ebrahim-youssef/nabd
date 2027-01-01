import { X } from 'lucide-react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'

import { ICON_SIZE, useThemeColors } from '../../theme/tokens'
import { logger } from '../observability/logger'
import { Text } from '../shell/Text'
import { TOUR_COPY } from './copy'
import { createTourRepository } from './db'

// Opens an unfinished tour once per launch, and offers it to people who skipped the questions.
export function TourEntry() {
  const router = useRouter()
  const theme = useThemeColors()
  const database = useSQLiteContext()
  const repository = useMemo(() => createTourRepository(database), [database])
  const hasOpened = useRef(false)
  const [isOffered, setIsOffered] = useState(false)

  useFocusEffect(
    useCallback(() => {
      let active = true
      void repository
        .read()
        .then((state) => {
          if (!active) return
          setIsOffered(state?.status === 'available' && !hasOpened.current)
          if (state?.status === 'active' && !hasOpened.current) {
            hasOpened.current = true
            router.push('/tour')
          }
        })
        .catch((cause: unknown) => logger.error('Native tour state load failed', cause))
      return () => {
        active = false
      }
    }, [repository, router]),
  )

  if (!isOffered) return null

  const open = () => {
    hasOpened.current = true
    setIsOffered(false)
    router.push('/tour')
  }
  const dismiss = () => {
    hasOpened.current = true
    setIsOffered(false)
    void repository
      .save({ status: 'dismissed' }, Date.now())
      .catch((cause: unknown) => logger.error('Native tour dismissal failed', cause))
  }

  return (
    <View
      className="flex-row items-center rounded-card border border-line bg-surface ps-3.5"
      testID="tour-invitation"
    >
      <Pressable
        accessibilityRole="link"
        className="min-h-[48px] flex-1 justify-center"
        onPress={open}
        testID="tour-invitation-open"
      >
        <Text className="font-sans-medium text-body text-start text-gold-ink">
          {TOUR_COPY.invitation}
        </Text>
      </Pressable>
      <Pressable
        accessibilityLabel={TOUR_COPY.dismissInvitation}
        accessibilityRole="button"
        className="min-h-[48px] w-[48px] items-center justify-center"
        onPress={dismiss}
        testID="tour-invitation-dismiss"
      >
        <X accessible={false} color={theme.mute} size={ICON_SIZE} />
      </Pressable>
    </View>
  )
}
