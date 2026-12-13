import type { Asset, Decal, Face } from '../../../studio/types'
import type { MotifKit } from '../kits'
import { badgeId, parts, pageHeight, panelId, series, seriesKeys, type Series } from './series'
import sizes from './sizes.json'

const names = { side: '整侧', hood: '前盖', front: '前杠', rear: '车尾', roof: '车顶' }
const index = new Map<string, Series>(seriesKeys.map((key) => ['at-' + key, key]))
const measure: Record<string, number[]> = sizes

export const atelierKits: MotifKit[] = seriesKeys.map((key): MotifKit => ({
  id: 'at-' + key,
  name: series[key].name,
  pattern: panelId(key, 'side'),
  palette: [...series[key].palette],
  stickers: series[key].badges.map((_, i) => badgeId(key, i)),
}))
export const atelierStickers: Asset[] = seriesKeys.flatMap((key) =>
  series[key].badges.map((name, i): Asset => {
    const id = badgeId(key, i)
    const [width, height] = measure[id]
    return {
      id,
      name,
      type: 'sticker',
      game: series[key].name,
      width,
      height,
      image: './stickers/' + id + '.svg',
      thumb: './stickers/' + id + '.webp',
      colors: [...series[key].palette],
    }
  }),
)
const panels: Asset[] = seriesKeys.flatMap((key) =>
  parts.map((part): Asset => ({
    id: panelId(key, part),
    name: series[key].name + ' · ' + names[part],
    game: series[key].name,
    type: 'pattern',
    width: 1000,
    height: pageHeight[part],
    image: '',
    thumb: '',
  })),
)
export const atelierWraps = panels.filter((p) => p.id.startsWith('ita-wrap-'))
export const atelierPanels = panels.filter((p) => !p.id.startsWith('ita-wrap-'))
export const numberPlate = badgeId('vitesse', 1)
export const readableAtelier = new Set([numberPlate, panelId('vitesse', 'hood')])
export function atelierPanel(id: string | undefined, face: Face) {
  const key = id && index.get(id)
  return key ? panelId(key, face === 'left' || face === 'right' ? 'side' : face) : undefined
}

// The panel artwork occupies both wheel arches. Place separate emblems
// only in unused pockets, leaving the portrait and title clear.
// The tuple mirrors entries() in the standard layout for stable accent slots.
type Placement = readonly [number, readonly [number, number, number, number]]
const placements: Record<Series, Placement[]> = {
  vitesse: [
    [1, [0.824, 0.305, 0.069, 0]],
    [2, [0.054, 0.708, 0.051, -6]],
  ],
  aerosol: [
    [0, [0.051, 0.68, 0.051, -19]],
    [1, [0.824, 0.301, 0.072, -7]],
  ],
  iris: [[1, [0.053, 0.677, 0.05, -12]]],
  vectoring: [
    [0, [0.054, 0.68, 0.042, 1]],
    [3, [0.91, 0.68, 0.042, -3]],
  ],
  estuary: [[3, [0.054, 0.695, 0.053, -3]]],
  herbarium: [[2, [0.041, 0.675, 0.044, -39]]],
  transit: [[2, [0.054, 0.689, 0.045, -4]]],
  metropolis: [[3, [0.05, 0.681, 0.042, 0]]],
}
export function atelierAccents(id: string | undefined, face: Face): ReadonlyArray<Placement> | undefined {
  const key = id && index.get(id)
  if (!key) return
  return face === 'left' || face === 'right' ? placements[key] : []
}

// Look along the same fender, keeping the badge large if the car allows it.
// A short overhang or a fuel door may only leave a narrow strip of paint.
export function atelierCandidates(d: Decal) {
  const high = d.y < 0.5
  const xs = high
    ? [d.x, 0.7, 0.723, 0.749, 0.77, 0.79, 0.81, 0.84, 0.86, 0.88, 0.905, 0.927]
    : [0.036, 0.049, 0.063, 0.078, 0.098, 0.126].map((x) => (d.x > 0.5 ? 1 - x : x))
  const ys = high
    ? [d.y, 0.145, 0.188, 0.216, 0.263, 0.341, 0.388, 0.45, 0.516, 0.583]
    : [d.y, 0.319, 0.368, 0.422, 0.474, 0.527, 0.582, 0.623, 0.726, 0.762, 0.815]
  const candidates = [d]
  for (const k of [1, 0.84, 0.68, 0.56])
    for (const x of xs)
      for (const y of ys) {
        candidates.push({ ...d, x, y, width: d.width * k })
      }
  if (!high && d.x < 0.5) {
    // Trucks with a separate bumper may start above or behind the wheel.
    for (const k of [0.8, 0.64, 0.54])
      for (const x of [0.117, 0.168, 0.218, 0.25, 0.27])
        for (const y of [0.116, 0.18, 0.246, 0.31, 0.374, 0.43]) {
          candidates.push({ ...d, x, y, width: d.width * k })
        }
  }
  return candidates
}
