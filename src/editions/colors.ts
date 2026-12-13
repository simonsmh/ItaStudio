import type { Paint } from '../studio/types'
import type { StudioEdition } from '.'

type Pigments = Pick<Paint, 'base' | 'primary' | 'accent' | 'line'>
const set = (base: string, primary: string, accent: string, line: string): Pigments => ({
  base,
  primary,
  accent,
  line,
})

// Preserve the value structure of each composition. Gold leaf, ink and the
// light paper behind a title play different roles from one design to another.
const variants: Record<string, { contrast: Pigments; analogous: Pigments }> = {
  'ed-lily': {
    contrast: set('#fff7e5', '#102e30', '#43887a', '#ffc577'),
    analogous: set('#f6edf5', '#4c2449', '#cb8fb9', '#f8d8ca'),
  },
  'ed-yae': {
    contrast: set('#102e36', '#106363', '#faa8b5', '#efcc88'),
    analogous: set('#4c1740', '#95234b', '#e595af', '#f3bba7'),
  },
  'ed-acheron': {
    contrast: set('#12132a', '#453693', '#f8af31', '#fffae3'),
    analogous: set('#100e22', '#5149c8', '#a847b5', '#efe9ff'),
  },
  'ed-ellen': {
    contrast: set('#071a23', '#023b46', '#ff4935', '#42dbc8'),
    analogous: set('#221125', '#42162c', '#df285d', '#d799ba'),
  },
  'ed-firefly': {
    contrast: set('#fffbf8', '#21c3ca', '#ff7962', '#3c2655'),
    analogous: set('#f2f7ff', '#54dbe4', '#9bdace', '#263f7b'),
  },
  'ed-si': {
    contrast: set('#1b1429', '#2461a5', '#fcac49', '#fff4de'),
    analogous: set('#0b2833', '#236c78', '#86d4c0', '#effbff'),
  },
}
export function featuredColors(e: StudioEdition) {
  const { base, primary, accent, line } = e.paint
  return { theme: set(base, primary, accent, line), ...variants[e.id] }
}
