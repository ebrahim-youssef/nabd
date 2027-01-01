import { useEffect, useState } from 'react'
import { BackHandler, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text } from '../shell/Text'
import { Button } from '../ui/Button'
import { TOUR_COPY } from './copy'
import { TOUR_SLIDE_COUNT } from './logic'
import { TourPreview } from './TourPreview'

export function TourDeck({
  initialSlide,
  onSlideChange,
  onClose,
}: {
  initialSlide: number
  onSlideChange: (slide: number) => void
  onClose: (result: 'dismissed' | 'completed') => void
}) {
  const [slide, setSlide] = useState(initialSlide)
  const { title, body } = TOUR_COPY.slides[slide - 1]
  const isLast = slide === TOUR_SLIDE_COUNT

  const showSlide = (next: number) => {
    setSlide(next)
    onSlideChange(next)
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (slide > 1) {
        setSlide(slide - 1)
        onSlideChange(slide - 1)
      } else {
        onClose('dismissed')
      }
      return true
    })
    return () => subscription.remove()
  }, [onClose, onSlideChange, slide])

  return (
    <SafeAreaView className="flex-1 bg-bg" testID="tour-screen">
      <View className="min-h-[56px] flex-row items-center justify-between px-6">
        <Text className="font-sans text-meta text-mute">
          {TOUR_COPY.progress(slide, TOUR_SLIDE_COUNT)}
        </Text>
        {isLast ? null : (
          <Pressable
            accessibilityRole="button"
            className="min-h-[48px] justify-center ps-4"
            onPress={() => onClose('dismissed')}
            testID="tour-skip"
          >
            <Text className="font-sans-medium text-body text-gold-ink">{TOUR_COPY.skip}</Text>
          </Pressable>
        )}
      </View>
      <ScrollView className="flex-1" key={slide}>
        <View className="gap-6 px-6 pb-6 pt-2">
          <View accessibilityLiveRegion="polite" className="gap-2">
            <Text
              accessibilityRole="header"
              className="font-display text-sheet-title text-start text-ink"
            >
              {title}
            </Text>
            <Text className="font-sans text-body text-start text-ink">{body}</Text>
          </View>
          <TourPreview slide={slide} />
        </View>
      </ScrollView>
      <View className="flex-row gap-3 border-t border-line px-6 py-4">
        {slide > 1 ? (
          <View className="flex-1">
            <Button label={TOUR_COPY.previous} onPress={() => showSlide(slide - 1)} />
          </View>
        ) : null}
        <View className="flex-1">
          <Button
            label={isLast ? TOUR_COPY.finish : TOUR_COPY.next}
            onPress={() => (isLast ? onClose('completed') : showSlide(slide + 1))}
            variant="solid"
          />
        </View>
      </View>
    </SafeAreaView>
  )
}
