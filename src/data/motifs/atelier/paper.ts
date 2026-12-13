import type { Brush } from '../ink'
import type { Part } from './series'

// Only these print-safe primitives are shared by the canvas renderer and
// the SVG cutter proofs. Dimensions are in thousandths of the panel width.
// Badges use a separate, centred 200-unit square before tight cropping.
export type Pen = Pick<
  Brush,
  | 'P'
  | 'A'
  | 'G'
  | 'black'
  | 'shadow'
  | 'shade'
  | 'white'
  | 'light'
  | 'flash'
  | 'fill'
  | 'stroke'
  | 'rect'
  | 'disk'
  | 'arc'
  | 'grade'
  | 'fade'
  | 'at'
  | 'repeat'
  | 'within'
>
export type Pigment = Parameters<Pen['fill']>[1]
export type Print = (b: Pen) => void
export type Suite = Record<Part, Print> & { badges: [Print, Print, Print, Print] }
export const put = (b: Pen, print: Print, x: number, y: number, size = 1, angle = 0, sy = size) =>
  b.at(x, y, () => print(b), angle, size, sy)
export const pair = (b: Pen, fn: () => void) => {
  fn()
  b.at(1000, 0, fn, 0, -1, 1)
}
export function seal(b: Pen, path: string, fill: Pigment, key: Pigment, stroke = 2) {
  b.fill(path, fill)
  b.stroke(path, key, stroke)
}
export function ray(b: Pen, x: number, y: number, r: number, color: Pigment, sy = r) {
  b.at(
    x,
    y,
    () => b.fill('M0 -1Q.06 -.07 .85 0Q.06 .07 0 1Q-.06 .07 -.85 0Q-.06 -.07 0 -1', color),
    0,
    r,
    sy,
  )
}
