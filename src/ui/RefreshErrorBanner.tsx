import { View } from 'react-native'

import { Text } from '../shell/Text'
import { Button } from './Button'

export function RefreshErrorBanner({
  message,
  retryLabel,
  onRetry,
}: {
  message: string
  retryLabel: string
  onRetry: () => void
}) {
  return (
    <View className="gap-3 py-4">
      <Text className="text-center font-sans text-body text-mute">{message}</Text>
      <Button label={retryLabel} onPress={onRetry} />
    </View>
  )
}
