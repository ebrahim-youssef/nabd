import { BookOpen, CalendarDays, Ellipsis, Home } from 'lucide-react-native'
import { View } from 'react-native'

import { COPY as ADHKAR_COPY } from '../adhkar/copy'
import { ADHKAR_LIBRARY } from '../content/adhkar'
import { INTENTIONS_LIBRARY } from '../content/intentions'
import { PRAYER_LABELS } from '../day-plan/copy'
import { HOME_COPY } from '../home/copy'
import { INTENTIONS_COPY } from '../intentions/copy'
import { toArabicIndic } from '../lib/format'
import { shellCopy } from '../shell/copy'
import { Text } from '../shell/Text'
import { Accordion } from '../ui/Accordion'
import { BlockCard } from '../ui/BlockCard'
import { ChecklistRow } from '../ui/ChecklistRow'
import { ListGroup } from '../ui/ListGroup'
import { ListRow } from '../ui/ListRow'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Tile } from '../ui/Tile'
import { ICON_SIZE, useThemeColors } from '../../theme/tokens'

const ignorePress = () => undefined
const NAV_ITEMS = [
  { id: 'home', icon: Home },
  { id: 'today', icon: CalendarDays },
  { id: 'adhkar', icon: BookOpen },
  { id: 'more', icon: Ellipsis },
] as const
type NavId = (typeof NAV_ITEMS)[number]['id']

const SAMPLE_TIMES = [
  { label: PRAYER_LABELS.dhuhr, time: '١٢:٠٥' },
  { label: PRAYER_LABELS.asr, time: '٣:٢٠' },
  { label: PRAYER_LABELS.maghrib, time: '٥:٤٥' },
]
const PREVIEWED_INTENTIONS = INTENTIONS_LIBRARY.slice(0, 3)
const PREVIEWS = [
  { tab: 'home', Content: NowPreview },
  { tab: 'home', Content: UnrecordedPreview },
  { tab: 'home', Content: AnyTimePreview },
  { tab: 'today', Content: TodayPreview },
  { tab: 'adhkar', Content: AdhkarPreview },
  { tab: 'adhkar', Content: IntentionsPreview },
] as const

// A picture of the screen: it takes no touches and the slide text says everything in it.
export function TourPreview({ slide }: { slide: number }) {
  const { tab, Content } = PREVIEWS[slide - 1]
  return (
    <View
      accessibilityElementsHidden
      className="overflow-hidden rounded-card border border-line bg-track"
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      testID={`tour-preview-${slide}`}
    >
      <View className="gap-3 p-4">
        <Content />
      </View>
      <NavPreview active={tab} />
    </View>
  )
}

function NavPreview({ active }: { active: NavId }) {
  const theme = useThemeColors()
  return (
    <View className="flex-row bg-hero px-3 py-2.5">
      {NAV_ITEMS.map(({ id, icon: Icon }) => (
        <View className="flex-1 items-center gap-1" key={id}>
          <Icon color={id === active ? theme.gold : theme['hero-mute']} size={ICON_SIZE} />
          <Text
            className={`text-center font-sans-medium text-caption ${id === active ? 'text-gold' : 'text-hero-mute'}`}
          >
            {shellCopy.nav[id]}
          </Text>
        </View>
      ))}
    </View>
  )
}

function NowPreview() {
  return (
    <>
      <View className="gap-2 rounded-card bg-hero px-4 py-3">
        <View className="flex-row flex-wrap items-center justify-between gap-x-3">
          <Text className="font-display text-card-title text-hero-ink">{PRAYER_LABELS.asr}</Text>
          <Text className="font-sans-medium text-body text-gold">بعد ١:٢٠</Text>
        </View>
        <View className="flex-row justify-between">
          {SAMPLE_TIMES.map(({ label, time }) => (
            <View className="flex-1 items-center" key={label}>
              <Text className="font-sans-medium text-caption text-hero-ink">{time}</Text>
              <Text className="font-sans text-caption text-hero-mute">{label}</Text>
            </View>
          ))}
        </View>
      </View>
      <BlockCard meta="١٢:٠٥" now shadow={false} title={PRAYER_LABELS.dhuhr}>
        <ChecklistRow done first label={PRAYER_LABELS.dhuhr} onToggle={ignorePress} />
        <ChecklistRow
          done={false}
          label={`أذكار الصلاة (${PRAYER_LABELS.dhuhr})`}
          onToggle={ignorePress}
        />
      </BlockCard>
    </>
  )
}

function UnrecordedPreview() {
  return (
    <>
      <View className="flex-row">
        <Tile
          count={toArabicIndic(1)}
          onPress={ignorePress}
          sub={HOME_COPY.fromFajrToday}
          title={HOME_COPY.unrecorded}
        />
      </View>
      <BlockCard meta="٥:١٠" shadow={false} title={PRAYER_LABELS.fajr}>
        <ChecklistRow
          done={false}
          first
          label={`أذكار الصلاة (${PRAYER_LABELS.fajr})`}
          onToggle={ignorePress}
        />
      </BlockCard>
    </>
  )
}

function AnyTimePreview() {
  return (
    <>
      <View className="flex-row">
        <Tile
          count={`${toArabicIndic(1)}/${toArabicIndic(2)}`}
          onPress={ignorePress}
          sub={HOME_COPY.anytimeShort}
          title={HOME_COPY.anyTime}
        />
      </View>
      <BlockCard shadow={false} title={HOME_COPY.adhkar}>
        <ChecklistRow done first label="الصلاة على النبي ﷺ" onToggle={ignorePress} />
        <ChecklistRow done={false} label="الاستغفار" onToggle={ignorePress} />
      </BlockCard>
    </>
  )
}

function TodayPreview() {
  return (
    <>
      <BlockCard meta="٥:١٠" shadow={false} title={PRAYER_LABELS.fajr}>
        <ChecklistRow done first label={PRAYER_LABELS.fajr} onToggle={ignorePress} />
      </BlockCard>
      <BlockCard meta="١٢:٠٥" shadow={false} title={PRAYER_LABELS.dhuhr}>
        <ChecklistRow done={false} first label={PRAYER_LABELS.dhuhr} onToggle={ignorePress} />
      </BlockCard>
    </>
  )
}

function AdhkarPreview() {
  return (
    <>
      <SidePicker side="adhkar" />
      <ListGroup>
        {ADHKAR_LIBRARY.map(({ id, title }) => (
          <ListRow key={id} label={title} onPress={ignorePress} />
        ))}
      </ListGroup>
    </>
  )
}

function IntentionsPreview() {
  return (
    <>
      <SidePicker side="niyyat" />
      {PREVIEWED_INTENTIONS.map(({ id, deed, intentions }) => (
        <Accordion
          expanded={false}
          key={id}
          onToggle={ignorePress}
          subtitle={`${toArabicIndic(intentions.length)} ${INTENTIONS_COPY.countLabel}`}
          title={deed}
        >
          {null}
        </Accordion>
      ))}
    </>
  )
}

function SidePicker({ side }: { side: 'adhkar' | 'niyyat' }) {
  return (
    <View className="rounded-[12px] border border-line">
      <SegmentedControl
        accessibilityLabel={ADHKAR_COPY.pageTitle}
        onChange={ignorePress}
        options={[
          { value: 'adhkar', label: ADHKAR_COPY.adhkarTab },
          { value: 'niyyat', label: ADHKAR_COPY.intentionsTab },
        ]}
        value={side}
      />
    </View>
  )
}
