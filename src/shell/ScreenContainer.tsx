import type { ReactNode, RefObject } from 'react'
import { KeyboardAvoidingView, ScrollView, View, type ScrollViewInstance } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { BOTTOM_NAV_CLEARANCE } from './BottomNav'

export function ScreenContainer({
  children,
  testID,
  fullBleed = false,
  footer,
  scrollRef,
}: {
  children: ReactNode
  testID: string
  scrollRef?: RefObject<ScrollViewInstance | null>
  footer?: ReactNode
  fullBleed?: boolean
}) {
  return (
    <SafeAreaView className="flex-1 bg-bg">
      {/* The keyboard covers the navigation bar, so the room kept for the bar is taken off. */}
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={-BOTTOM_NAV_CLEARANCE}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerStyle={{ paddingBottom: footer ? 0 : BOTTOM_NAV_CLEARANCE }}
          keyboardShouldPersistTaps="handled"
          testID={testID}
        >
          <View className={fullBleed ? 'pb-4' : 'px-6 py-8'}>{children}</View>
        </ScrollView>
        {footer ? <View style={{ paddingBottom: BOTTOM_NAV_CLEARANCE }}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
