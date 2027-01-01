import { Pressable, View } from 'react-native'

import { Text } from '../shell/Text'

export type ChoiceChip<T> = { value: T; label: string }

export function ChoiceChips<T extends string | number | null>({
  choices,
  value,
  onChange,
  accessibilityLabel,
}: {
  choices: ChoiceChip<T>[]
  value: T
  onChange: (value: T) => void
  accessibilityLabel: string
}) {
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radiogroup"
      className="flex-row flex-wrap gap-2"
    >
      {choices.map((choice) => {
        const selected = choice.value === value
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            className={`min-h-[48px] min-w-[64px] items-center justify-center rounded-control border-2 px-3.5 ${
              selected ? 'border-accent bg-now' : 'border-line bg-surface'
            }`}
            key={String(choice.value)}
            onPress={() => onChange(choice.value)}
          >
            <Text
              className={`text-center text-row-label ${selected ? 'font-sans-bold text-ink' : 'font-sans text-mute'}`}
            >
              {choice.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
