import { useRouter } from 'expo-router'
import { useRef } from 'react'
import { ScrollView, View, type ScrollViewInstance } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { ADHKAR_LIBRARY } from '../content/adhkar'
import type { HisnChapter, HisnEntry } from '../content/hisn'
import { HISN_READER_LINKS } from '../content/hisn-groups'
import { formatHadithSource, toArabicIndic } from '../lib/format'
import { BOTTOM_NAV_CLEARANCE } from '../shell/BottomNav'
import { PageHeader } from '../shell/PageHeader'
import { Text } from '../shell/Text'
import { Button } from '../ui/Button'
import { HISN_COPY } from './copy'
import { splitHisnText } from './hisn-text'

const TARGET_TOP_GAP_DP = 16

export function HisnReader({ chapter, entry }: { chapter: HisnChapter; entry?: number }) {
  const router = useRouter()
  const scrollRef = useRef<ScrollViewInstance>(null)
  const hasScrolled = useRef(false)
  const target = chapter.entries.some((item) => item.number === entry) ? entry : undefined

  const scrollOnceTo = (entryTop: number) => {
    if (hasScrolled.current) return
    hasScrolled.current = true
    scrollRef.current?.scrollTo({ y: entryTop - TARGET_TOP_GAP_DP, animated: false })
  }

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView
        ref={scrollRef}
        testID="hisn-reader"
        contentContainerStyle={{ paddingBottom: BOTTOM_NAV_CLEARANCE }}
      >
        <View className="gap-4 px-6 pt-8 pb-4">
          <PageHeader title={HISN_COPY.title} backHref="/adhkar/hisn" />
          <Text
            accessibilityRole="header"
            className="font-display text-sheet-title text-ink text-start"
          >
            {chapter.title}
          </Text>
          {(HISN_READER_LINKS[chapter.number] ?? []).map((id) => {
            const category = ADHKAR_LIBRARY.find((item) => item.id === id)
            return category ? (
              <Button
                key={id}
                label={HISN_COPY.openWithCounter(category.title)}
                onPress={() => router.push(`/adhkar/${id}`)}
              />
            ) : null
          })}
        </View>
        {chapter.intro ? (
          <View className="mx-6 mb-4 rounded-card border border-line bg-surface p-4 gap-3">
            <EntryContent item={chapter.intro} />
          </View>
        ) : null}
        {chapter.entries.map((item) => (
          <View
            key={item.number}
            testID={`hisn-entry-${item.number}`}
            className={`mx-6 mb-4 gap-3 rounded-card border bg-surface p-4 ${item.number === target ? 'border-gold-ink' : 'border-line'}`}
            onLayout={
              item.number === target
                ? (event) => scrollOnceTo(event.nativeEvent.layout.y)
                : undefined
            }
          >
            <View className="self-start rounded-pill bg-now px-2 py-1">
              <Text
                accessibilityLabel={HISN_COPY.entryNumber(item.number)}
                className="text-chip text-gold-ink"
              >
                {toArabicIndic(item.number)}
              </Text>
            </View>
            <EntryContent item={item} />
          </View>
        ))}
        <View className="px-6 pb-4">
          <Text className="text-meta text-mute">{HISN_COPY.attribution}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

// Square brackets, because some entries number their steps with round ones.
const formatNoteMark = (noteNumber: number) => `[${toArabicIndic(noteNumber)}]`

function EntryContent({ item }: { item: Omit<HisnEntry, 'number'> }) {
  return (
    <>
      <Text className="font-text text-reading text-start text-ink">
        {splitHisnText(item.text).map((part, index) =>
          'text' in part ? (
            toArabicIndic(part.text)
          ) : (
            <Text key={index} className="text-meta text-gold-ink">
              {formatNoteMark(part.note)}
            </Text>
          ),
        )}
      </Text>
      {item.notes.length > 0 ? (
        <View className="gap-1">
          <Text className="font-sans-bold text-meta text-start text-gold-ink">
            {HISN_COPY.authorNotes}
          </Text>
          {item.notes.map((note, index) => (
            <Text key={index} className="text-meta text-mute text-start">
              {item.notes.length > 1 ? `${formatNoteMark(index + 1)} ` : ''}
              {formatHadithSource(note)}
            </Text>
          ))}
        </View>
      ) : null}
    </>
  )
}
