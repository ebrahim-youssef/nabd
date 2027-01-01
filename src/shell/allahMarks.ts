import type { ReactNode } from 'react'

const MARKS = '[\\u064B-\\u0652\\u0670]'
const LETTER = '[\\u0621-\\u064A\\u0671]'
const MARKS_INSIDE_ALLAH = new RegExp(
  `((?:^|[^\\u0621-\\u0652\\u0670\\u0671]|[اأٱو]${MARKS}*)ل${MARKS}*ل)${MARKS}+(?=ه${MARKS}*(?!${LETTER}|${MARKS}))`,
  'g',
)

// Thmanyah draws the word «الله» as one shape that already has its shadda and small alef. Marks typed
// on its second lam are drawn again above that shape and reach the line above.
export function dropRepeatedAllahMarks(children: string): string
export function dropRepeatedAllahMarks(children: ReactNode): ReactNode
export function dropRepeatedAllahMarks(children: ReactNode): ReactNode {
  if (typeof children === 'string') return children.replace(MARKS_INSIDE_ALLAH, '$1')
  if (Array.isArray(children))
    return children.map((child: ReactNode) => dropRepeatedAllahMarks(child))
  return children
}
