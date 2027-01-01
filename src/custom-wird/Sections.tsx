import type { ReactNode } from 'react'
import { View } from 'react-native'

import { useThemeColors } from '../../theme/tokens'
import { toArabicIndic } from '../lib/format'
import { Text } from '../shell/Text'
import { TextInput } from '../shell/TextInput'
import { ChoiceChips } from '../ui/ChoiceChips'
import { ListGroup } from '../ui/ListGroup'
import { OptionCard } from '../ui/OptionCard'
import { SwitchRow } from '../ui/SwitchRow'
import {
  parseCounterTarget,
  PRESET_COUNTER_TARGETS,
  type CustomWirdChoices,
} from '../wird/customWirdAnswers'
import {
  ADHKAR_RULE_CHOICES,
  CHARITY_CHOICES,
  CONGREGATION_CHOICES,
  CUSTOM_WIRD_COPY as COPY,
  DUHA_CHOICES,
  FAMILY_TIES_CHOICES,
  FASTING_CHOICES,
  NIGHT_CHOICES,
  QURAN_CHOICES,
  SUNNAH_CHOICES,
} from './copy'
import { nightRakahsNote } from './logic'

const OTHER_TARGET = 0
const TARGET_CHIPS = [
  ...PRESET_COUNTER_TARGETS.map((value) => ({ value, label: toArabicIndic(value) })),
  { value: OTHER_TARGET, label: COPY.adhkar.otherTarget },
]
const WITR_CHIPS = [
  { value: null, label: COPY.night.noWitrCount },
  ...([1, 3, 5, 7, 11] as const).map((value) => ({ value, label: toArabicIndic(value) })),
]
const MAX_TARGET_DIGITS = 5

export type SectionProps = {
  choices: CustomWirdChoices
  onChange: (change: Partial<CustomWirdChoices>, targetText?: string | null) => void
  // What is typed for a free count. Null while one of the ready counts is chosen.
  targetText: string | null
}

function Question({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <View className="gap-3">
      <View>
        <Text accessibilityRole="header" className="font-sans-bold text-row-label text-ink">
          {title}
        </Text>
        {hint ? <Text className="font-sans text-meta text-mute">{hint}</Text> : null}
      </View>
      {children}
    </View>
  )
}

function PrayersSection({ choices, onChange }: SectionProps) {
  return (
    <>
      <Question title={COPY.prayers.congregation}>
        <View accessibilityRole="radiogroup" className="gap-2">
          {CONGREGATION_CHOICES.map((choice) => (
            <OptionCard
              key={choice.label}
              title={choice.label}
              selected={choices.congregation === choice.value}
              onPress={() => onChange({ congregation: choice.value })}
            />
          ))}
        </View>
      </Question>
      <Question title={COPY.prayers.sunnah}>
        <View accessibilityRole="radiogroup" className="gap-2">
          {SUNNAH_CHOICES.map((choice) => (
            <OptionCard
              key={choice.value}
              title={choice.label}
              description={choice.description}
              selected={choices.sunnah === choice.value}
              onPress={() => onChange({ sunnah: choice.value })}
            />
          ))}
        </View>
      </Question>
    </>
  )
}

function AdhkarSection({ choices, onChange, targetText }: SectionProps) {
  const theme = useThemeColors()
  const typedTarget = targetText === null ? null : parseCounterTarget(targetText)
  return (
    <>
      <Question title={COPY.adhkar.rule}>
        <ChoiceChips
          accessibilityLabel={COPY.adhkar.rule}
          choices={ADHKAR_RULE_CHOICES}
          onChange={(adhkarRule) => onChange({ adhkarRule })}
          value={choices.adhkarRule}
        />
      </Question>
      <Question title={COPY.adhkar.target} hint={COPY.adhkar.targetHint}>
        <ChoiceChips
          accessibilityLabel={COPY.adhkar.target}
          choices={TARGET_CHIPS}
          onChange={(target) => {
            if (target === OTHER_TARGET) onChange({}, '')
            else onChange({ counterTarget: target }, null)
          }}
          value={targetText === null ? choices.counterTarget : OTHER_TARGET}
        />
        {targetText === null ? null : (
          <View className="gap-1">
            <Text className="font-sans text-meta text-mute">{COPY.adhkar.otherTargetLabel}</Text>
            <TextInput
              accessibilityLabel={COPY.adhkar.otherTargetLabel}
              autoFocus={targetText === ''}
              className={`min-h-[54px] rounded-control border-2 bg-surface px-3.5 text-row-label text-ink ${
                typedTarget === null ? 'border-line' : 'border-accent'
              }`}
              cursorColor={theme.accent}
              keyboardType="number-pad"
              maxLength={MAX_TARGET_DIGITS}
              onChangeText={(text) => {
                const counterTarget = parseCounterTarget(text)
                onChange(counterTarget === null ? {} : { counterTarget }, text)
              }}
              textAlign="right"
              value={toArabicIndic(targetText)}
            />
          </View>
        )}
      </Question>
      <Question title={COPY.adhkar.quran}>
        <ChoiceChips
          accessibilityLabel={COPY.adhkar.quran}
          choices={QURAN_CHOICES}
          onChange={(quran) => onChange({ quran })}
          value={choices.quran}
        />
      </Question>
    </>
  )
}

function NightSection({ choices, onChange }: SectionProps) {
  const note = nightRakahsNote(choices)
  return (
    <>
      <Question title={COPY.night.duha}>
        <ChoiceChips
          accessibilityLabel={COPY.night.duha}
          choices={DUHA_CHOICES}
          onChange={(duha) => onChange({ duha })}
          value={choices.duha}
        />
      </Question>
      <Question title={COPY.night.night}>
        <ChoiceChips
          accessibilityLabel={COPY.night.night}
          choices={NIGHT_CHOICES}
          onChange={(night) => onChange(night === 'none' ? { night, witrRakahs: null } : { night })}
          value={choices.night}
        />
      </Question>
      {choices.night === 'none' ? null : (
        <Question title={COPY.night.witr}>
          <ChoiceChips
            accessibilityLabel={COPY.night.witr}
            choices={WITR_CHIPS}
            onChange={(witrRakahs) => onChange({ witrRakahs })}
            value={choices.witrRakahs}
          />
          {note ? <Text className="font-sans text-body text-mute">{note}</Text> : null}
        </Question>
      )}
    </>
  )
}

function FastingSection({ choices, onChange }: SectionProps) {
  return (
    <View accessibilityLabel={COPY.fasting} accessibilityRole="radiogroup" className="gap-2">
      {FASTING_CHOICES.map((choice) => (
        <OptionCard
          key={choice.value}
          title={choice.label}
          description={choice.description}
          selected={choices.fasting === choice.value}
          onPress={() => onChange({ fasting: choice.value })}
        />
      ))}
    </View>
  )
}

function OtherSection({ choices, onChange }: SectionProps) {
  return (
    <>
      <Question title={COPY.other.charity}>
        <ChoiceChips
          accessibilityLabel={COPY.other.charity}
          choices={CHARITY_CHOICES}
          onChange={(charity) => onChange({ charity })}
          value={choices.charity}
        />
      </Question>
      <Question title={COPY.other.familyTies}>
        <ChoiceChips
          accessibilityLabel={COPY.other.familyTies}
          choices={FAMILY_TIES_CHOICES}
          onChange={(familyTies) => onChange({ familyTies })}
          value={choices.familyTies}
        />
      </Question>
      <ListGroup>
        <SwitchRow
          label={COPY.other.repentance}
          onValueChange={(repentance) => onChange({ repentance })}
          value={choices.repentance}
        />
      </ListGroup>
    </>
  )
}

export const SECTIONS = [PrayersSection, AdhkarSection, NightSection, FastingSection, OtherSection]
