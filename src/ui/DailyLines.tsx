import { View } from 'react-native'

import { Text } from '../shell/Text'
import { uiCopy } from './copy'

type DailyLinesProps = {
  intention: { deed: string; text: string }
  dhikr: string
}

export function DailyLines({ intention, dhikr }: DailyLinesProps) {
  return (
    <View
      className="gap-2 rounded-card border border-line bg-surface px-3.5 py-3 shadow-card"
      testID="daily-lines"
    >
      <DailyLine label={uiCopy.dailyIntention} text={intention.text} />
      <DailyLine label={uiCopy.dailyDhikr} text={dhikr} />
      <Text className="font-sans text-caption text-mute">{uiCopy.dailyNote}</Text>
    </View>
  )
}

function DailyLine({ label, text }: { label: string; text: string }) {
  return (
    <View className="flex-row items-baseline gap-2">
      <Text className="font-sans-bold text-caption text-gold-ink">{label}</Text>
      <Text className="flex-1 font-text text-daily-line text-ink">{text}</Text>
    </View>
  )
}
