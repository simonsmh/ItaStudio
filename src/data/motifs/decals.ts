import { drawAtelier } from './atelier'
import type { Paint } from '../../studio/types'
import { brush, type Design } from './ink'
import { nocturne, sakura, plume, brocade } from './woven'
import { frost, fury, tide } from './elements'
import { gt, storm, prism, alloy, ridge } from './race'
import { trace, club, orbit, field } from './sky'
import * as strips from './strips'

const designs: Record<string, Design> = {
  'wrap-nocturne': nocturne,
  'wrap-gt': gt,
  'wrap-tide': tide,
  'wrap-orbit': orbit,
  'wrap-sakura': sakura,
  'wrap-storm': storm,
  'wrap-prism': prism,
  'wrap-ridge': ridge,
  'wrap-alloy': alloy,
  'wrap-trace': trace,
  'wrap-plume': plume,
  'wrap-field': field,
  'wrap-frost': frost,
  'wrap-brocade': brocade,
  'wrap-fury': fury,
  'wrap-club': club,
  ...strips,
}

export function drawMotif(c: CanvasRenderingContext2D, id: string, p: Paint, w: number, h: number) {
  if (id.startsWith('ita-at-') || id.startsWith('ita-wrap-at-')) return drawAtelier(c, id, p, w, h)
  const key = id.slice(4)
  if (!Object.hasOwn(designs, key)) return
  c.save()
  try {
    c.scale(w / 1000, h / 250)
    c.clip(new Path2D('M0 0H1000V250H0Z'))
    c.lineJoin = 'round'
    c.lineCap = 'round'
    designs[key](brush(c, p))
  } finally {
    c.restore()
  }
}
