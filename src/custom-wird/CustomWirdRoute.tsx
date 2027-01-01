import { useFocusEffect, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useCallback, useMemo, useRef, useState } from 'react'
import { BackHandler, View } from 'react-native'

import { useWirdToday } from '../day-plan/WirdTodayProvider'
import { requestPrayerReschedule } from '../device/prayerAlarms'
import { logger } from '../observability/logger'
import { PageHeader } from '../shell/PageHeader'
import { ScreenContainer } from '../shell/ScreenContainer'
import { Text } from '../shell/Text'
import { refreshLiveRepositoryQueries } from '../shell/useLiveRepositoryQuery'
import { Button } from '../ui/Button'
import { ListGroup } from '../ui/ListGroup'
import { ListRow } from '../ui/ListRow'
import { StateView } from '../ui/StateView'
import { useToast } from '../ui/ToastProvider'
import {
  parseCounterTarget,
  PRESET_COUNTER_TARGETS,
  type CustomWirdChoices,
} from '../wird/customWirdAnswers'
import { createCustomWirdRepository } from '../wird/customWirdDb'
import { CUSTOM_WIRD_COPY as COPY } from './copy'
import { REVIEW_STEP, SECTION_COUNT, SMALLEST_WIRD, summarizeSections } from './logic'
import { SECTIONS } from './Sections'

type Form = {
  step: number
  choices: CustomWirdChoices
  targetText: string | null
  isEditingFromReview: boolean
}

function openForm(step: number, choices: CustomWirdChoices): Form {
  return {
    step: Math.min(step, REVIEW_STEP),
    choices,
    targetText: PRESET_COUNTER_TARGETS.includes(choices.counterTarget)
      ? null
      : String(choices.counterTarget),
    isEditingFromReview: false,
  }
}

function StepProgress({ step }: { step: number }) {
  const label = COPY.progress(step + 1, SECTION_COUNT)
  return (
    <View className="gap-2">
      <View
        accessibilityLabel={label}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: SECTION_COUNT, now: step + 1 }}
        className="flex-row gap-1.5"
      >
        {COPY.sections.map((section, index) => (
          <View
            className={`h-1.5 flex-1 rounded-pill ${index <= step ? 'bg-progress' : 'bg-track'}`}
            key={section}
          />
        ))}
      </View>
      <Text className="font-sans text-meta text-mute">{label}</Text>
    </View>
  )
}

export function CustomWirdRoute() {
  const router = useRouter()
  const toast = useToast()
  const today = useWirdToday()
  const database = useSQLiteContext()
  const repository = useMemo(() => createCustomWirdRepository(database), [database])
  const [form, setForm] = useState<Form | null>(null)
  const [hasLoadFailed, setHasLoadFailed] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const isConfirming = useRef(false)
  const lastChange = useRef(0)

  const load = useCallback(async () => {
    setHasLoadFailed(false)
    const changeBeforeLoad = (lastChange.current += 1)
    try {
      const draft = await repository.readDraft()
      const current = draft ? null : await repository.readCurrentChoices(today)
      // An answer given while the draft was read, or a newer read, is the later word.
      if (lastChange.current !== changeBeforeLoad) return
      if (draft) setForm(openForm(draft.step, draft.choices))
      else setForm(current ? openForm(REVIEW_STEP, current) : openForm(0, SMALLEST_WIRD))
    } catch (cause: unknown) {
      logger.error('Custom wird could not be opened', cause)
      setHasLoadFailed(true)
    }
  }, [repository, today])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  // A lost draft only costs the answers of this visit, so a failed write is logged, not shown.
  const update = useCallback(
    (next: Form) => {
      // A draft saved after the confirmation would bring the old answers back.
      if (isConfirming.current) return
      lastChange.current += 1
      setForm(next)
      void repository
        .saveDraft({ step: next.step, choices: next.choices }, Date.now())
        .catch((cause: unknown) => logger.error('Custom wird draft was not saved', cause))
    },
    [repository],
  )

  const goBack = useCallback(() => {
    if (!form || form.step === 0 || form.step === REVIEW_STEP) return false
    const step = form.isEditingFromReview ? REVIEW_STEP : form.step - 1
    update(openForm(step, form.choices))
    return true
  }, [form, update])

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', goBack)
      return () => subscription.remove()
    }, [goBack]),
  )

  async function confirm(choices: CustomWirdChoices) {
    if (isConfirming.current) return
    isConfirming.current = true
    setIsSaving(true)
    const result = await repository.confirm(choices, today, Date.now())
    isConfirming.current = false
    setIsSaving(false)
    if (!result.ok) {
      toast.show({ message: COPY.saveFailed, isAboveFooter: true })
      return
    }
    refreshLiveRepositoryQueries()
    requestPrayerReschedule()
    toast.show({ message: COPY.saved })
    router.replace('/level')
  }

  function startOver(previous: Form) {
    update(openForm(0, SMALLEST_WIRD))
    toast.show({ message: COPY.startedOver, isAboveFooter: true, onUndo: () => update(previous) })
  }

  if (!form) {
    return (
      <ScreenContainer testID="custom-wird-screen">
        <View className="gap-6">
          <PageHeader title={COPY.title} backHref="/level" directBack />
          {hasLoadFailed ? (
            <StateView
              kind="error"
              title={COPY.loadFailed}
              action={{ label: COPY.retry, onPress: () => void load() }}
            />
          ) : (
            <StateView kind="loading" />
          )}
        </View>
      </ScreenContainer>
    )
  }

  if (form.step === REVIEW_STEP) {
    const summaries = summarizeSections(form.choices)
    const confirmFooter = (
      <View className="px-6 pt-3">
        <Button
          busy={isSaving}
          label={COPY.confirm}
          onPress={() => void confirm(form.choices)}
          variant="solid"
        />
      </View>
    )
    return (
      <ScreenContainer key={REVIEW_STEP} testID="custom-wird-screen" footer={confirmFooter}>
        <View className="gap-6">
          <PageHeader title={COPY.reviewTitle} backHref="/level" directBack />
          <Text className="font-sans text-body text-mute">{COPY.startsTomorrow}</Text>
          <View className="gap-2">
            <ListGroup>
              {COPY.sections.map((section, index) => (
                <ListRow
                  key={section}
                  label={section}
                  description={summaries[index]}
                  onPress={() =>
                    update({ ...openForm(index, form.choices), isEditingFromReview: true })
                  }
                />
              ))}
            </ListGroup>
            <Text className="font-sans text-meta text-mute">{COPY.reviewHint}</Text>
          </View>
          <Button disabled={isSaving} label={COPY.startOver} onPress={() => startOver(form)} />
        </View>
      </ScreenContainer>
    )
  }

  const Section = SECTIONS[form.step]
  const isLastSection = form.step === SECTION_COUNT - 1
  const isTargetValid = form.targetText === null || parseCounterTarget(form.targetText) !== null
  const nextFooter = (
    <View className="px-6 pt-3">
      <Button
        disabled={!isTargetValid}
        label={form.isEditingFromReview || isLastSection ? COPY.toReview : COPY.next}
        onPress={() =>
          update(openForm(form.isEditingFromReview ? REVIEW_STEP : form.step + 1, form.choices))
        }
        variant="solid"
      />
    </View>
  )
  return (
    <ScreenContainer key={form.step} testID="custom-wird-screen" footer={nextFooter}>
      <View className="gap-6">
        <PageHeader
          title={COPY.sections[form.step]}
          backHref="/level"
          directBack
          onBack={form.step === 0 ? undefined : goBack}
        />
        <StepProgress step={form.step} />
        <Section
          choices={form.choices}
          onChange={(change, targetText = form.targetText) =>
            update({ ...form, choices: { ...form.choices, ...change }, targetText })
          }
          targetText={form.targetText}
        />
      </View>
    </ScreenContainer>
  )
}
