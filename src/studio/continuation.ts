import { panelWidth } from './inspection'
import { isSide, printRatios, type Decal, type Face } from './types'
import type { Guide } from '../engine/guides'

// In viewing order, x increases from front to rear on the left and rear
// to front on the right. Hood and front share a left-to-right z axis.
// There is no continuous paint seam across the windscreen or the backlight.
export const neighbors: Record<Face, readonly Face[]> = {
  left: ['front', 'rear'],
  right: ['front', 'rear'],
  front: ['left', 'right', 'hood'],
  rear: ['left', 'right'],
  hood: ['front'],
  roof: [],
}
const next: Partial<Record<Face, Face>> = {
  front: 'left',
  left: 'rear',
  rear: 'right',
  right: 'front',
  hood: 'front',
}
const span = (f: Face) => panelWidth[f] / printRatios[f]
type Point = { x: number; y: number }
type Edge = Point & { depth: number; run: number }

// Read actual end pixels of a scanline instead of using the rectangular
// print boundary. Mesh voids, bumper grilles and cut-outs can precede paint.
function edge(g: Guide, along: number, vertical: boolean, positive: boolean): Edge | undefined {
  const size = vertical ? g.h : g.w
  const line = Math.floor(along * (vertical ? g.w : g.h))
  if (along < 0 || along >= 1) return
  const step = (vertical ? g.w : 1) * (positive ? -1 : 1)
  const start = (vertical ? line : line * g.w) + (positive ? (size - 1) * -step : 0)
  for (let i = 0; i < size * 0.48; i++) {
    const k = start + step * i
    if (!g.data[k]) continue
    let run = 1
    while (run < 24 && g.data[k + run * step]) run++
    if (run < 2) continue
    const u = positive ? 1 - i / size : i / size
    return { ...(vertical ? { x: along, y: u } : { x: u, y: along }), depth: g.data[k] / 500, run }
  }
}
function passes(g: Guide, p: Point, vertical: boolean, positive: boolean) {
  const u = vertical ? p.x : p.y
  const k = edge(g, u, vertical, positive)
  return k && Math.abs(p.x - k.x) + Math.abs(p.y - k.y) < 0.000001
}

function findSeam(l: Decal, to: Face, fromMap: Guide, toMap: Guide, available: Guide, other: Guide) {
  const from = l.face,
    vertical = from === 'hood' || to === 'hood',
    positive = next[from] === to
  const shared = vertical ? Math.min(panelWidth[from], panelWidth[to]) : Math.min(span(from), span(to))
  const anchor = vertical ? (l.x - 0.5) * panelWidth[from] : (1 - l.y) * span(from)
  const count = vertical ? Math.max(fromMap.w, toMap.w) : Math.max(fromMap.h, toMap.h)
  let best: { source: Point; target: Point; error: number; score: number } | undefined
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) / count - (vertical ? 0.5 : 0)) * shared
    const line = (f: Face) => (vertical ? 0.5 + t / panelWidth[f] : 1 - t / span(f))
    const a = edge(fromMap, line(from), vertical, positive)
    const b = edge(toMap, line(to), vertical, !positive)
    if (!a || !b) continue
    if (available !== fromMap && !passes(available, a, vertical, positive)) continue
    if (other !== toMap && !passes(other, b, vertical, !positive)) continue
    // Reconstruct corresponding cross-section positions, in car lengths.
    // Prefer points which actually meet, with enough continuous ink area.
    let error: number
    if (vertical) {
      const hood = from === 'hood' ? a : b,
        bumper = from === 'hood' ? b : a
      error = Math.hypot(
        (1 - hood.y) * span('hood') - (0.5 - bumper.depth),
        hood.depth - (1 - bumper.y) * span('front'),
      )
    } else {
      const side = isSide(from) ? a : b,
        bumper = isSide(from) ? b : a
      const isFront = from === 'front' || to === 'front'
      const left = from === 'left' || to === 'left'
      const x = left ? side.x : 1 - side.x
      // See projectPoint: the first 39 mm per metre of the front quarter
      // are visually unfolded in the side view to reduce corner stretching.
      const wrap = isFront ? Math.min(0.039, Math.max(0, (0.19 - side.depth) * 0.55)) : 0
      error = Math.hypot(
        x + wrap - (isFront ? 0.5 - bumper.depth : 0.5 + bumper.depth),
        side.depth - Math.abs(bumper.x - 0.5) * panelWidth.front,
      )
    }
    if (error > 0.055) continue
    const score = Math.abs(t - anchor) + error * 0.85 + 0.001 * Math.max(0, 12 - Math.min(a.run, b.run))
    if (!best || score < best.score)
      best = { source: { x: a.x, y: a.y }, target: { x: b.x, y: b.y }, error, score }
  }
  if (!best) throw Error('交界处没有连续的可贴区域，请更换车面或检查保护区')
  return { source: best.source, target: best.target, vertical, positive, gap: best.error }
}

export function continueAcross(
  layer: Decal,
  to: Face,
  share: number,
  fromMap: Guide,
  toMap: Guide,
  available = fromMap,
  other = toMap,
) {
  if (!neighbors[layer.face].includes(to)) throw Error('请选择与当前车面相邻的区域')
  if (!Number.isFinite(share) || share < 0.1 || share > 0.9) throw Error('原面占比应为 10% 至 90%')
  if (layer.locked) throw Error('图层已锁定，请先解锁')
  if (layer.group) throw Error('跨面续贴前请先取消编组')
  if (!layer.visible || !layer.opacity) throw Error('请先显示图层并提高不透明度')
  const width = layer.width * panelWidth[layer.face]
  const seam = findSeam(layer, to, fromMap, toMap, available, other)
  const theta = (layer.rotation * Math.PI) / 180
  const c = Math.abs(Math.cos(theta)),
    s = Math.abs(Math.sin(theta))
  // Use the chord through the centre, not the rotated bounding box. The
  // latter can put a narrow stripe wholly on one face at nonzero angles.
  const chord = width / Math.max(seam.vertical ? s : c, (seam.vertical ? c : s) * layer.ratio)
  const offset = (seam.positive ? 1 : -1) * (0.5 - share) * chord
  function position(face: Face, p: Point) {
    const w = width / panelWidth[face]
    const x = p.x + (seam.vertical ? 0 : offset / panelWidth[face])
    const y = p.y + (seam.vertical ? offset / span(face) : 0)
    if (w < 0.005 || w > 3 || x < -1 || x > 2 || y < -2 || y > 3)
      throw Error('图案超出相邻车面的尺寸范围，请调整宽度')
    return { x, y, width: w, face }
  }
  return { seam, source: position(layer.face, seam.source), target: position(to, seam.target) }
}
export type Continuation = ReturnType<typeof continueAcross>
