import { Pressable, View } from 'react-native'

import { Text } from '../shell/Text'
import { uiCopy } from './copy'

type ToastProps = { message: string; onUndo?: () => void; testID?: string }

export function Toast({ message, onUndo, testID }: ToastProps) {
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-center justify-between min-h-[48px] rounded-button bg-ink px-4"
      testID={testID}
    >
      <View className="flex-1 py-2">
        <Text className="font-sans-medium text-body text-bg">{message}</Text>
      </View>
      {onUndo ? (
        <Pressable
          accessibilityLabel={uiCopy.undo}
          accessibilityRole="button"
          className="min-h-[48px] min-w-[48px] justify-center ps-4"
          onPress={onUndo}
        >
          <Text className="font-sans-bold text-body text-toast-action">{uiCopy.undo}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}
