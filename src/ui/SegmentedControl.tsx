import { Pressable, View } from 'react-native'

import { Text } from '../shell/Text'

export type SegmentOption<T extends string> = { value: T; label: string }

const MAX_OPTIONS_IN_ONE_ROW = 3

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  accessibilityLabel: string
}) {
  const segmentWidth = options.length > MAX_OPTIONS_IN_ONE_ROW ? 'w-1/2' : 'flex-1'
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      className="flex-row flex-wrap gap-y-1.5 rounded-[12px] bg-track p-1"
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            className={`min-h-11 ${segmentWidth} items-center justify-center rounded-control px-2 ${selected ? 'bg-surface' : ''}`}
            key={option.value}
            onPress={() => onChange(option.value)}
          >
            <Text
              className={`text-center text-row-label ${selected ? 'font-sans-bold text-ink' : 'font-sans text-mute'}`}
            >
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
