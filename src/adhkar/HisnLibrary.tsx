import { useDeferredValue, useState } from 'react'
import { useRouter } from 'expo-router'
import { Search, X } from 'lucide-react-native'
import { FlatList, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { HISN_CHAPTERS } from '../content/hisn'
import { HISN_GROUPS } from '../content/hisn-groups'
import { BOTTOM_NAV_CLEARANCE } from '../shell/BottomNav'
import { PageHeader } from '../shell/PageHeader'
import { Text } from '../shell/Text'
import { TextInput } from '../shell/TextInput'
import { Accordion } from '../ui/Accordion'
import { ListRow } from '../ui/ListRow'
import { ICON_SIZE, useThemeColors } from '../../theme/tokens'
import { formatAdhkarCount, formatChapterCount, HISN_COPY } from './copy'
import { isSearchable, searchHisn } from './hisn-search'

export function HisnLibrary() {
  const router = useRouter()
  const theme = useThemeColors()
  const [query, setQuery] = useState('')
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const deferredQuery = useDeferredValue(query)
  const searchable = isSearchable(deferredQuery)
  const results = searchable ? searchHisn(deferredQuery) : []

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <View className="gap-6 px-6 pt-8 pb-4">
        <PageHeader title={HISN_COPY.title} backHref="/adhkar" />
        <View className="min-h-[50px] flex-row items-center rounded-control border border-line bg-surface px-3">
          <Search accessible={false} color={theme.mute} size={ICON_SIZE} />
          <TextInput
            accessibilityLabel={HISN_COPY.searchLabel}
            placeholder={HISN_COPY.searchLabel}
            // The body size without its line height, which cuts the top of an Android placeholder.
            className="flex-1 text-[14px] text-ink"
            returnKeyType="search"
            autoCorrect={false}
            value={query}
            onChangeText={setQuery}
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={HISN_COPY.clearSearch}
              className="size-[48px] items-center justify-center"
              onPress={() => setQuery('')}
            >
              <X accessible={false} color={theme.mute} size={ICON_SIZE} />
            </Pressable>
          ) : null}
        </View>
      </View>
      {searchable ? (
        <FlatList
          data={results}
          keyExtractor={(item) => String(item.chapter.number)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: BOTTOM_NAV_CLEARANCE }}
          ListHeaderComponent={
            <View className="px-6 pb-3">
              <Text accessibilityLiveRegion="polite" className="text-meta text-mute">
                {results.length ? HISN_COPY.resultCount(results.length) : HISN_COPY.noResults}
              </Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <View
              className={`mx-6 border-x border-t border-line bg-surface ${index === 0 ? 'rounded-t-card' : ''} ${index === results.length - 1 ? 'rounded-b-card border-b' : ''}`}
            >
              <ListRow
                label={item.chapter.title}
                description={
                  item.entry
                    ? item.entry.text.replace(/\[\^\d+\]/g, '')
                    : formatAdhkarCount(item.chapter.entries.length)
                }
                descriptionLines={item.entry ? 2 : undefined}
                onPress={() =>
                  router.push(
                    `/adhkar/hisn/${item.chapter.number}${item.entry ? `?entry=${item.entry.number}` : ''}`,
                  )
                }
              />
            </View>
          )}
        />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: BOTTOM_NAV_CLEARANCE }}>
          <View className="gap-3 px-6">
            <Text className="text-meta text-mute">{HISN_COPY.attribution}</Text>
            {HISN_GROUPS.map((group) => (
              <Accordion
                key={group.id}
                title={group.title}
                subtitle={formatChapterCount(group.chapters.length)}
                expanded={openGroup === group.id}
                onToggle={() => setOpenGroup(openGroup === group.id ? null : group.id)}
              >
                {group.chapters.map((number, index) => {
                  const chapter = HISN_CHAPTERS[number - 1]
                  return (
                    <View
                      key={number}
                      className={`-mx-3.5 ${index > 0 ? 'border-t border-line' : ''}`}
                    >
                      <ListRow
                        label={chapter.title}
                        description={formatAdhkarCount(chapter.entries.length)}
                        onPress={() => router.push(`/adhkar/hisn/${number}`)}
                      />
                    </View>
                  )
                })}
              </Accordion>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  )
}
