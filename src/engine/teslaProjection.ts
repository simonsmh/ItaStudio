import { inflateSync } from 'fflate'
import { clamp, type Face } from '../studio/types'

export const atlasWidth = 1024
export type Sample = { x: number; y: number; face: Face | null }
type Projector = (pixelX: number, pixelY: number, point: Sample) => void
type Panel =
  | 'front'
  | 'hood'
  | 'deck'
  | 'tail'
  | 'bumper'
  | 'mirror'
  | 'fender'
  | 'door'
  | 'backDoor'
  | 'quarter'
  | 'rocker'
  | 'corner'
  | 'rail'
  | 'rearRail'
  | 'rockerQuarter'
  | 'truck'

// Island number = descending measured white area in the pinned template,
// independently labelled against Sketch, Vintage_Stripes and Divide. Left and
// right islands share the control net, not the art painted on the two sides.
// prettier-ignore
const pieces: Record<string, Panel[]> = {
  model3: [
    'front', 'hood', 'bumper', 'deck', 'rockerQuarter', 'rockerQuarter', 'door', 'door',
    'backDoor', 'backDoor', 'fender', 'fender', 'rail', 'rail', 'mirror', 'mirror',
  ],
  'model3-2024-base': [
    'front', 'hood', 'rockerQuarter', 'rockerQuarter', 'bumper', 'door', 'door', 'deck',
    'backDoor', 'backDoor', 'fender', 'fender', 'tail', 'rail', 'rail', 'mirror',
    'mirror',
  ],
  'model3-2024-performance': [
    'hood', 'bumper', 'front', 'rockerQuarter', 'rockerQuarter', 'door', 'door', 'deck',
    'backDoor', 'backDoor', 'fender', 'fender', 'tail', 'rail', 'rail', 'mirror',
    'mirror',
  ],
  modely: [
    'hood', 'front', 'deck', 'door', 'door', 'backDoor', 'backDoor', 'bumper',
    'fender', 'fender', 'quarter', 'quarter', 'rail', 'rail', 'mirror', 'mirror',
  ],
  'modely-2025-base': [
    'hood', 'door', 'door', 'front', 'backDoor', 'backDoor', 'deck', 'tail',
    'fender', 'fender', 'quarter', 'quarter', 'corner', 'corner', 'rail', 'rail',
    'mirror', 'mirror',
  ],
  'modely-2025-premium': [
    'hood', 'front', 'door', 'door', 'backDoor', 'backDoor', 'tail', 'fender',
    'fender', 'quarter', 'quarter', 'deck', 'corner', 'corner', 'rail', 'rail',
    'rearRail', 'rearRail', 'mirror', 'mirror',
  ],
  'modely-2025-performance': [
    'hood', 'front', 'door', 'door', 'backDoor', 'backDoor', 'tail', 'fender',
    'fender', 'quarter', 'quarter', 'deck', 'rail', 'rail', 'corner', 'corner',
    'rearRail', 'rearRail', 'corner', 'corner', 'mirror', 'mirror',
  ],
  'modely-l': [
    'hood', 'front', 'door', 'door', 'backDoor', 'backDoor', 'quarter', 'quarter',
    'tail', 'fender', 'fender', 'rail', 'rail', 'corner', 'corner', 'deck',
    'rearRail', 'rearRail', 'mirror', 'mirror',
  ],
  'models-2021': [
    'hood', 'front', 'bumper', 'door', 'door', 'deck', 'quarter', 'quarter',
    'backDoor', 'backDoor', 'fender', 'fender', 'tail', 'rocker', 'rocker', 'rail',
    'rail', 'mirror', 'mirror',
  ],
  'models-2025-plaid': [
    'hood', 'bumper', 'front', 'door', 'door', 'deck', 'quarter', 'quarter',
    'backDoor', 'backDoor', 'fender', 'fender', 'tail', 'rocker', 'rocker', 'rail',
    'rail', 'mirror', 'mirror',
  ],
  'modelx-2021': [
    'hood', 'front', 'door', 'door', 'backDoor', 'backDoor', 'bumper', 'quarter',
    'quarter', 'deck', 'tail', 'fender', 'fender', 'rail', 'tail', 'rail',
    'rail', 'mirror', 'mirror',
  ],
  cybertruck: [
    'truck', 'truck', 'hood', 'tail', 'front',
  ],
}

export function sideIndices(id: string) {
  const sides = new Set<Panel>([
    'fender',
    'door',
    'backDoor',
    'quarter',
    'rocker',
    'corner',
    'rockerQuarter',
    'truck',
  ])
  return [false, ...pieces[id].map((part) => sides.has(part))]
}

export async function fetchMask(id: string, signal?: AbortSignal) {
  signal?.throwIfAborted()
  if (!Object.hasOwn(pieces, id)) throw Error('未知的 Tesla 车衣模板')
  const res = await fetch('./tesla/' + id + '.deflate', { signal })
  if (!res.ok) throw Error('无法读取 Tesla 车衣模板')
  const data = await res.arrayBuffer()
  signal?.throwIfAborted()
  const mask = inflateSync(new Uint8Array(data))
  if (mask.length !== atlasWidth * (id === 'cybertruck' ? 768 : 1024)) throw Error('车衣模板尺寸不正确')
  return mask
}

type Bounds = {
  left: number
  right: number
  top: number
  bottom: number
  rows?: { left: Uint16Array; right: Uint16Array }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// A door is an unwrapped curved sheet. Its edge starts and ends at different
// heights, and the rear wheel arch cuts away the bottom outer corner. Use the
// extrapolated lower edge, never stretch that cut-out back into a rectangle.
// Each set of four values describes x at the top/bottom of the two door seams
// in a local, left-side chart. The last four give their longitudinal y values.
type Net = [number, number, number, number, number, number, number, number]
type Doors = { door: Net; backDoor: Net }
const model3: Doors = {
  door: [1, 0.065, 0.99, 0, 0.029, 0.008, 1, 0.933],
  backDoor: [0.924, 0.018, 1, -0.023, 0.081, 0.003, 1, 0.937],
}
const refresh: Doors = {
  door: [0.973, 0.045, 1, -0.006, 0.03, 0.003, 1, 0.943],
  backDoor: [0.9, 0.018, 0.99, -0.03, 0.073, 0.005, 1, 0.924],
}
const modelY: Doors = {
  door: [0.966, 0.023, 1, 0, 0.045, 0.014, 1, 0.926],
  backDoor: [0.891, 0.012, 1, -0.01, 0.103, 0.006, 1, 0.91],
}
const juniper: Doors = {
  door: [1, 0.146, 0.875, -0.008, 0.069, -0.009, 1, 0.863],
  backDoor: [1, 0.07, 0.985, -0.074, 0.119, -0.01, 1, 0.916],
}
const modelS: Doors = {
  door: [0.973, 0.01, 1, 0, 0.043, 0.018, 1, 0.965],
  backDoor: [0.85, 0, 1, 0, 0.043, 0.014, 1, 0.934],
}
const modelX: Doors = {
  door: [0.925, 0, 1, 0.011, 0.05, 0.014, 1, 0.938],
  backDoor: [0.854, 0.001, 0.98, 0.046, 0.092, 0, 1, 0.95],
}
function doorNet(id: string, rear: boolean) {
  const nets =
    id === 'model3'
      ? model3
      : id.startsWith('model3-')
        ? refresh
        : id.startsWith('models-')
          ? modelS
          : id === 'modelx-2021'
            ? modelX
            : id === 'modely-2025-performance' || id === 'modely-2025-premium'
              ? juniper
              : modelY
  return rear ? nets.backDoor : nets.door
}

// Measured in the editor's normalized projectPoint coordinates, from the front
// door hinge to the B pillar and rear arch. Each landmark is [uTop,uBottom,
// vTop,vBottom]. The original Model 3 front door spans u=.2777–.5285, the
// rear u=.5184–.7622. Handles provide two independent higher precision anchors.
type Landmark = [number, number, number, number]
type Geometry = {
  joints: [Landmark, Landmark, Landmark]
  hood: [number, number, number]
  nose: [number, number]
  tail: [number, number]
  // Centerline of the left roof rail, measured at 10% stations on the same
  // orthographic GLB projection as the editor. Right side is its reflection.
  rail: number[]
  fender?: Landmark[]
  quarter?: Landmark[]
}
const families: Record<string, Geometry> = {
  model3: {
    joints: [
      [0.286, 0.281, 0.274, 0.804],
      [0.528, 0.519, 0.222, 0.794],
      [0.761, 0.751, 0.152, 0.786],
    ],
    hood: [0.754, 0.193, 0.992],
    nose: [0.437, 0.845],
    tail: [0.391, 0.734],
    rail: [0.866, 0.87, 0.873, 0.875, 0.879, 0.885, 0.893, 0.904, 0.918, 0.938, 0.955],
  },
  modely: {
    joints: [
      [0.307, 0.308, 0.169, 0.804],
      [0.551, 0.55, 0.125, 0.792],
      [0.773, 0.759, 0.12, 0.781],
    ],
    hood: [0.79, 0.145, 0.997],
    nose: [0.313, 0.79],
    tail: [0.285, 0.56],
    rail: [0.817, 0.822, 0.826, 0.834, 0.84, 0.846, 0.855, 0.861, 0.869, 0.887, 0.906],
    // [longitudinal station on the flattened panel, x in the side view,
    // upper and lower contour y]. The Model Y has a particularly narrow
    // strip above the wheel because its front wing rolls into the hood.
    fender: [
      [0, 0.074, 0.44, 0.59],
      [0.15, 0.108, 0.407, 0.529],
      [0.3, 0.145, 0.344, 0.39],
      [0.46, 0.181, 0.311, 0.341],
      [0.6, 0.215, 0.317, 0.35],
      [0.7, 0.239, 0.34, 0.388],
      [0.8, 0.264, 0.27, 0.45],
      [0.88, 0.283, 0.25, 0.59],
      [0.95, 0.3, 0.205, 0.803],
      [1, 0.308, 0.169, 0.804],
    ],
    quarter: [
      [0, 0.767, 0.125, 0.36],
      [0.29, 0.814, 0.12, 0.35],
      [0.5, 0.853, 0.119, 0.408],
      [0.67, 0.883, 0.13, 0.509],
      [0.83, 0.909, 0.18, 0.685],
      [1, 0.938, 0.245, 0.686],
    ],
  },
  models: {
    joints: [
      [0.321, 0.32, 0.26, 0.81],
      [0.542, 0.537, 0.204, 0.807],
      [0.756, 0.753, 0.117, 0.796],
    ],
    hood: [0.736, 0.056, 0.963],
    nose: [0.332, 0.786],
    tail: [0.37, 0.625],
    rail: [0.878, 0.878, 0.885, 0.889, 0.893, 0.895, 0.899, 0.907, 0.93, 0.955, 0.965],
    fender: [
      [0, 0.084, 0.485, 0.557],
      [0.18, 0.132, 0.438, 0.492],
      [0.36, 0.177, 0.364, 0.425],
      [0.58, 0.224, 0.369, 0.442],
      [0.68, 0.245, 0.361, 0.52],
      [0.81, 0.278, 0.305, 0.801],
      [1, 0.319, 0.26, 0.81],
    ],
  },
  modelx: {
    joints: [
      [0.308, 0.308, 0.16, 0.768],
      [0.554, 0.537, 0.114, 0.756],
      [0.797, 0.789, 0.042, 0.76],
    ],
    hood: [0.795, 0.162, 0.948],
    nose: [0.23, 0.656],
    tail: [0.31, 0.539],
    rail: [0.866, 0.866, 0.883, 0.887, 0.885, 0.889, 0.9, 0.912, 0.924, 0.942, 0.961],
    fender: [
      [0, 0.069, 0.423, 0.515],
      [0.21, 0.125, 0.278, 0.523],
      [0.39, 0.168, 0.302, 0.37],
      [0.58, 0.209, 0.311, 0.348],
      [0.71, 0.239, 0.284, 0.374],
      [0.86, 0.274, 0.16, 0.492],
      [1, 0.308, 0.16, 0.765],
    ],
    quarter: [
      [0, 0.79, 0.046, 0.347],
      [0.28, 0.836, 0.092, 0.411],
      [0.5, 0.869, 0.117, 0.56],
      [0.64, 0.889, 0.119, 0.72],
      [0.79, 0.916, 0.205, 0.643],
      [1, 0.963, 0.262, 0.63],
    ],
  },
}

// A separable smooth pin at a measured handle/repeater location. Its
// influence vanishes at every panel edge, keeping adjacent seams aligned.
function influence(x: number, anchor: number) {
  const a = x < anchor ? x / anchor : (1 - x) / (1 - anchor)
  return a * a * (3 - 2 * a)
}

function crossSection(
  stations: Landmark[],
  bounds: Bounds,
  x: number,
  y: number,
  t: number,
  opposite: boolean,
  out: Sample,
) {
  const row = y | 0
  const lines = bounds.rows!
  const first = Math.max(bounds.top, row - 2)
  const last = Math.min(bounds.bottom - 1, row + 2)
  const left = Math.min(lines.left[first], lines.left[row], lines.left[last])
  const right = Math.max(lines.right[first], lines.right[row], lines.right[last])
  const down = opposite ? (x - left) / (right - left) : (right - x) / (right - left)
  let k = 1
  while (stations[k][0] < t) k++
  const a = stations[k - 1],
    b = stations[k]
  const f = (t - a[0]) / (b[0] - a[0])
  out.x = lerp(a[1], b[1], f)
  out.y = lerp(lerp(a[2], b[2], f), lerp(a[3], b[3], f), down)
}
function doorPoint(net: Net, a: Landmark, b: Landmark, s: number, t: number, out: Sample) {
  // Invert the two bilinear seam curves. Three passes are ample for the
  // maximum shear in these templates (below 0.16 of the panel width).
  let along = t,
    down = 1 - s
  for (let i = 0; i < 3; i++) {
    const upper = lerp(net[0], net[2], along)
    down = (upper - s) / (upper - lerp(net[1], net[3], along))
    const start = lerp(net[4], net[5], down)
    along = (t - start) / (lerp(net[6], net[7], down) - start)
  }
  // Deviation of curved sheet metal from a flat quad near the belt line.
  const curve = down * (1 - down)
  out.x = lerp(lerp(a[0], a[1], down), lerp(b[0], b[1], down), along) - 0.017 * curve
  out.y = lerp(lerp(a[2], b[2], along), lerp(a[3], b[3], along), down) - 0.043 * curve
}

function panelProjector(id: string, part: Panel, box: Bounds): Projector {
  const { left, top, right, bottom } = box
  const w = right - left,
    h = bottom - top
  const opposite = left + right > atlasWidth
  const geo = families[id.split('-')[0]] ?? families.model3
  const [hinge, pillar, arch] = geo.joints
  const net = doorNet(id, part === 'backDoor')
  const refreshed = id.startsWith('model3-')
  const railSplit = id.startsWith('modely-') && id !== 'modely-2025-base'
  // Atlas conventions differ from the editor. Car faces the top of the page
  // in all passenger templates. Lift the left door by rotating it 90° CCW to
  // read it upright. Front/hood rotate 180°, tail remains upright.
  return (x, y, out) => {
    const u = (x - left) / w,
      t = (y - top) / h
    const s = opposite ? 1 - u : u
    out.face = null
    out.x = out.y = 0
    if (part === 'mirror') return // mirrors have plain paint in surfaces.ts
    if (id === 'cybertruck') {
      truckPoint(part, u, t, x, y, out)
      return
    }
    switch (part) {
      case 'hood': {
        const [span, back, nose] = geo.hood
        const d = (0.5 - u) * 2
        // The cowl follows a bowed line, not a horizontal crop.
        out.face = 'hood'
        out.x = 0.5 + d * 0.5 * span
        out.y = lerp(nose, back, t) + (0.024 - 0.023 * d * d) * t * t
        return
      }
      case 'front': {
        const delta = 0.5 - u,
          d = Math.abs(delta)
        const edge = id === 'model3' ? 0.244 : 0.249
        const [upper, lower] = geo.nose
        // On the pre-refresh Sketch, the central grille extends from y=63
        // to 94. It projects to v=.797–.699 on the measured bumper.
        const v =
          id === 'model3'
            ? y < 63
              ? lerp(0.84, 0.797, (y - 25) / 38)
              : lerp(0.797, 0.44, (y - 63) / 103)
            : lerp(lower, upper, t)
        if (d < edge) {
          out.face = 'front'
          out.x = 0.5 + delta * (0.3 / edge)
          out.y = v
        } else {
          // Outer corners wrap around to the side projection in the editor.
          const a = (d - edge) / (0.5 - edge)
          out.face = u < 0.5 ? 'left' : 'right'
          const q = 0.012 + 0.078 * a
          out.x = u < 0.5 ? q : 1 - q
          out.y = 0.148 + 0.852 * v
        }
        return
      }
      case 'deck':
      case 'tail':
      case 'bumper': {
        projectRear(id, part, x, y, u, t, geo, out)
        return
      }
      case 'rail':
      case 'rearRail': {
        out.face = 'roof'
        let v = 1 - t
        if (railSplit) v = part === 'rail' ? 1 - 0.83 * t : 0.17 * (1 - t)
        if (id === 'modelx-2021') v = clamp(1 - (y - 270) / 446)
        // Narrow pillars curve inwards towards the rear glass. A row sits
        // on one fixed longitudinal station, including the split Model X rail.
        const station = v * 10
        const k = Math.min(9, station | 0)
        const mid = lerp(geo.rail[k], geo.rail[k + 1], station - k)
        const strip = box.rows!
        const row = y | 0
        const fraction = (x - strip.left[row]) / (strip.right[row] - strip.left[row])
        const half = geo === families.modelx ? 0.009 : geo === families.modely ? 0.012 : 0.016
        const z = mid + half * (1 - 2 * (opposite ? 1 - fraction : fraction))
        out.x = opposite ? 1 - z : z
        out.y = v
        return
      }
      case 'door':
        doorPoint(net, hinge, pillar, s, t, out)
        if (id === 'model3') {
          const strength = influence(s, opposite ? 0.8004 : 0.8196) * influence(t, 0.819)
          out.x += (opposite ? 0.00689 : 0.00658) * strength
          out.y -= (opposite ? 0.01823 : 0.00772) * strength
        }
        break
      case 'backDoor':
        doorPoint(net, pillar, arch, s, t, out)
        if (id === 'model3') {
          const strength = influence(s, 0.739) * influence(t, 0.768)
          out.x += (opposite ? 0.00591 : 0.00541) * strength
          out.y -= 0.02796 * strength
        }
        break
      case 'fender': {
        if (geo.fender) {
          crossSection(geo.fender, box, x, y, t, opposite, out)
          break
        }
        out.x = hinge[1] - 0.258 * (1 - t) * (1 - 0.195 * t)
        const chord = refreshed ? 0.74 : 0.68
        const edge = chord + (1 - chord) * (1 - t) * (1 - t)
        // A fender curves away around the wheel. Its apparent height in the
        // orthographic source shrinks towards the headlamp, unlike a flat door.
        const depth = ((edge - s) * (hinge[3] - hinge[2])) / chord
        out.y = hinge[2] + (0.415 - hinge[2]) * (1 - t) * (1 - t) + depth * (0.405 + 0.595 * t * t)
        if (id === 'model3') {
          const strength = influence(s, 0.463) * influence(t, 0.843)
          out.x += 0.0024 * strength
          out.y -= (opposite ? 0.01055 : 0.00887) * strength
        }
        break
      }
      case 'rocker': {
        out.x = lerp(hinge[1], 0.699, t)
        out.y = pillar[3] + (0.886 - pillar[3]) * (1 - s)
        break
      }
      case 'rockerQuarter': {
        // In both Model 3 generations the sill, arch and C pillar are one
        // connected island. Avoid stretching the thin sill over the whole door.
        const seam = refreshed ? 0.354 : 0.349
        const archStart = refreshed ? 0.76 : 0.748
        out.x =
          t < seam
            ? lerp(hinge[1], pillar[1], t / seam)
            : t < archStart
              ? lerp(pillar[1], arch[0], (t - seam) / (archStart - seam))
              : lerp(arch[0], 0.955, (t - archStart) / (1 - archStart))
        const sill = refreshed ? lerp(0.271, 0.214, t / 0.58) : lerp(0.248, 0.175, t / 0.58)
        const floor = lerp(hinge[3], arch[3], t / archStart)
        const rocker = floor + (sill - s) * (s <= sill ? 0.552 : 0.89)
        const quarter = (refreshed ? 0.925 : 0.808) - s * (refreshed ? 0.86 : 0.737)
        out.y = lerp(rocker, quarter, clamp((t - 0.58) / 0.177))
        break
      }
      case 'quarter': {
        if (geo.quarter) {
          crossSection(geo.quarter, box, x, y, t, opposite, out)
        } else {
          out.x = lerp(0.673, 0.94, t)
          out.y = 0.852 - 0.766 * s
        }
        break
      }
      case 'corner': {
        out.x = 0.843 + 0.125 * t
        out.y = 0.453 + 0.297 * (1 - s)
        break
      }
      default:
        return
    }
    out.face = opposite ? 'right' : 'left'
    if (opposite) out.x = 1 - out.x
  }
}

function projectRear(
  id: string,
  part: Panel,
  x: number,
  y: number,
  u: number,
  t: number,
  geo: Geometry,
  out: Sample,
) {
  const [split, lower] = geo.tail
  out.face = 'rear'
  const center = (x - 512) / 1024
  if (part === 'bumper') {
    const d = Math.abs(u - 0.5)
    if (d > 0.31) {
      out.face = u < 0.5 ? 'left' : 'right'
      const edge = 0.95 - (d - 0.31) * 0.445
      out.x = u < 0.5 ? edge : 1 - edge
      out.y = 0.148 + 0.852 * lerp(split, lower, t)
      return
    }
    out.x = 0.5 + (u - 0.5) * 1.23
    out.y = id === 'model3' ? 0.397 + (y - 912) * 0.00448 : lerp(split - 0.062, lower + 0.043, t)
    return
  }
  const refreshedY = id.startsWith('modely-')
  out.x = 0.5 + center * (geo === families.model3 ? 2.61 : geo === families.modely ? 2.28 : 2.78)
  if (part === 'tail') {
    out.y = refreshedY ? lerp(0.18, 0.54, t) : lerp(split * 0.52, split, t)
    if (id === 'modelx-2021' && y < 900) out.y = 0.045 + 0.075 * t
  } else if (id === 'model3') {
    if (y < 746) {
      out.face = 'roof'
      out.y = (746 - y) / 590
    } else {
      // The shelf below the rear glass is folded at y=801 in Sketch.
      // Keep it attached to the rear print, not the center of the glass roof.
      out.y =
        y < 801
          ? (y - 746) * 0.00047
          : y < 849
            ? lerp(0.026, 0.202, (y - 801) / 48)
            : 0.202 + (y - 849) * 0.0041
    }
  } else if (id === 'modely') {
    out.y = (y - 776) * 0.0018
    if (out.y < 0) {
      out.face = 'roof'
      out.y = -out.y * 0.84
    }
  } else if (refreshedY) {
    out.y = lerp(0, 0.174, t)
    if (id === 'modely-2025-base' && t < 0.64) {
      out.face = 'roof'
      out.y = (0.64 - t) * 0.28
    }
  } else {
    const crease = id.startsWith('model3-') ? 0.51 : 0.58
    if (t < crease) {
      out.face = 'roof'
      out.y = (crease - t) * 0.28
    } else out.y = (split * 0.52 * (t - crease)) / (1 - crease)
  }
  // X points to the viewer's right at the tail but to vehicle left in a
  // roof view looking over the nose. Keep the roof bands continuous.
  if (out.face === 'roof') out.x = 0.5 - center * (geo === families.modely ? 2.28 : 3.05)
  // The old Model 3 studio mesh has an extra physical rear plate. Preserve the
  // corresponding keep-out even though Tesla's simplified trunk is solid.
  if (
    id === 'model3' &&
    out.face === 'rear' &&
    Math.abs(out.x - 0.5) < 0.052 / 0.426 &&
    out.y > 0.202 &&
    out.y < 0.362
  )
    out.face = null
}

// Cybertruck is the only landscape template. Nose points left, so the lower
// sheet is the left side and the upper sheet rotates by 180° (Rc_prototype).
function truckPoint(part: Panel, u: number, t: number, x: number, y: number, out: Sample) {
  if (part === 'hood' || part === 'front') {
    out.face = part
    out.x = 0.5 + (t - 0.5) * (part === 'hood' ? 0.78 : 0.62)
    out.y = part === 'hood' ? lerp(0.983, 0.248, u) : lerp(0.82, 0.355, u)
  } else if (part === 'tail') {
    out.face = 'rear'
    out.x = 0.5 - (t - 0.5) * 0.777
    out.y = lerp(0.065, 0.715, u)
  } else {
    const left = y > 384
    const top = left ? 768 - y : y
    const center = x < 394 ? 125 + 0.317 * x : 249 - 0.112 * (x - 394)
    const rail = Math.abs(top - center) < 17
    if (rail && x < 655) {
      out.face = 'roof'
      out.y = 1 - x / 655
      const z = 0.889 + 0.002 * (center - top)
      out.x = left ? z : 1 - z
    } else {
      out.face = left ? 'left' : 'right'
      out.x = left ? u : 1 - u
      out.y = 0.875 - top * 0.00408 + 0.096 * u
    }
  }
}

export function registerPanels(id: string, mask: Uint8Array): Projector[] {
  const names = pieces[id]
  if (!names) throw Error('找不到对应车衣分区')
  const boxes: Bounds[] = Array.from({ length: names.length + 1 }, (_, i) => ({
    left: atlasWidth,
    right: 0,
    top: 1024,
    bottom: 0,
    rows: ['rail', 'rearRail', 'quarter', 'fender'].includes(names[i - 1])
      ? { left: new Uint16Array(1024).fill(atlasWidth), right: new Uint16Array(1024) }
      : undefined,
  }))
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const b = boxes[mask[i]]
    if (!b) throw Error('车衣分区与模板版本不符')
    const x = i % atlasWidth,
      y = (i / atlasWidth) | 0
    b.left = Math.min(b.left, x)
    b.right = Math.max(b.right, x + 1)
    b.top = Math.min(b.top, y)
    b.bottom = Math.max(b.bottom, y + 1)
    if (b.rows) {
      b.rows.left[y] = Math.min(b.rows.left[y], x)
      b.rows.right[y] = x + 1
    }
  }
  const panels: Projector[] = []
  for (let i = 1; i < boxes.length; i++) {
    if (!boxes[i].right) throw Error('车衣分区缺失')
    panels[i] = panelProjector(id, names[i - 1], boxes[i])
  }
  return panels
}
