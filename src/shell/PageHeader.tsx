import { ArrowRight } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'

import { shellCopy } from './copy'

import { ICON_SIZE, useThemeColors } from '../../theme/tokens'
import { Text } from './Text'

// The button is drawn 31.5 dp wide (one rem is 14 dp), so this brings the touch area to 49.5 dp.
const BACK_HIT_SLOP_DP = 9

export function PageHeader({
  title,
  backHref,
  directBack = false,
  onBack,
}: {
  title: string
  backHref?: string
  directBack?: boolean
  onBack?: () => void
}) {
  const router = useRouter()
  const theme = useThemeColors()

  return (
    <View className="flex-row items-center gap-3">
      {backHref ? (
        <Pressable
          accessibilityLabel={shellCopy.back}
          accessibilityRole="button"
          hitSlop={BACK_HIT_SLOP_DP}
          className="size-9 items-center justify-center rounded-control border border-line bg-surface"
          onPress={() => {
            if (onBack) onBack()
            else if (!directBack && router.canGoBack()) router.back()
            else router.replace(backHref)
          }}
          testID="page-back"
        >
          <ArrowRight accessible={false} color={theme.ink} size={ICON_SIZE} />
        </Pressable>
      ) : null}
      <Text
        accessibilityRole="header"
        className="font-display text-screen-title text-start text-ink"
      >
        {title}
      </Text>
    </View>
  )
}
