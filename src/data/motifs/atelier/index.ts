import { brush } from '../ink'
import type { Paint } from '../../../studio/types'
import type { Print, Suite } from './paper'
import { panelId, pageHeight, parts, seriesKeys, type Series } from './series'
import { vitesse } from './vitesse'
import { aerosol } from './aerosol'
import { iris } from './iris'
import { vectoring } from './vectoring'
import { estuary } from './estuary'
import { herbarium } from './herbarium'
import { transit } from './transit'
import { metropolis } from './metropolis'

export const atelier: Record<Series, Suite> = {
  vitesse,
  aerosol,
  iris,
  vectoring,
  estuary,
  herbarium,
  transit,
  metropolis,
}
const plates = new Map<string, { height: number; draw: Print }>()
for (const style of seriesKeys)
  for (const part of parts)
    plates.set(panelId(style, part), {
      height: pageHeight[part],
      draw: atelier[style][part],
    })
export function drawAtelier(c: CanvasRenderingContext2D, id: string, p: Paint, w: number, h: number) {
  const plate = plates.get(id)
  if (!plate) return
  c.save()
  try {
    c.scale(w / 1000, h / plate.height)
    c.clip(new Path2D('M0 0H1000V' + plate.height + 'H0Z'))
    c.lineJoin = c.lineCap = 'round'
    plate.draw(brush(c, p))
  } finally {
    c.restore()
  }
}
