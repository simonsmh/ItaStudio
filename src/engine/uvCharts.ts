import { clamp, type Car } from '../studio/types'

// ItaStudio UV v1. Each chart occupies its own rectangle in the texture.
// In both side views text is upright. The top is seen from above with the
// nose at the left. The final row contains the two bumper views. The
// formula and gutters are part of the saved-project format.
export const charts = ['left', 'right', 'top', 'front', 'rear'] as const
type Chart = (typeof charts)[number]
export type Surface = Pick<Car, 'length' | 'height' | 'width'>

export function chartPoint(face: Chart, x: number, y: number, z: number): [number, number] {
  const u = clamp(x),
    v = 1 - clamp(y),
    w = clamp(z + 0.5)
  switch (face) {
    case 'left':
      return [0.012 + 0.976 * u, 0.01 + 0.217 * v]
    case 'right':
      return [0.012 + 0.976 * (1 - u), 0.244 + 0.217 * v]
    case 'top':
      return [0.012 + 0.976 * u, 0.478 + 0.266 * w]
    case 'front':
      return [0.012 + 0.478 * w, 0.761 + 0.229 * v]
    case 'rear':
      return [0.51 + 0.478 * (1 - w), 0.761 + 0.229 * v]
  }
}
