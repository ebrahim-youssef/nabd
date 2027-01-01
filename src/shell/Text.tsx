import { createContext, useContext } from 'react'
import { Text as NativeText } from 'react-native'
import type { TextProps } from 'react-native'

import { withDefaultSansFont } from './fontFamily'

type AppTextProps = TextProps & { className?: string }
const TextNestingContext = createContext(false)

// React Native hides text overflow by default, and Android then cuts ي and ح, which Thmanyah draws
// deeper than the line.
const UNCUT_GLYPHS_STYLE = { overflow: 'visible' } as const

export function Text({ className, style, ...props }: AppTextProps) {
  const isNested = useContext(TextNestingContext)
  return (
    <TextNestingContext.Provider value>
      <NativeText
        {...props}
        className={withDefaultSansFont(className, !isNested)}
        style={isNested ? style : [UNCUT_GLYPHS_STYLE, style]}
      />
    </TextNestingContext.Provider>
  )
}
