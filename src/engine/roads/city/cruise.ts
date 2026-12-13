import * as T from 'three'
import { cabinWindow, districtPanel, trim } from './atlas'
import { Block, type P } from './geometry'
import type { DistrictStyle } from './style'

const bronze = 0x795233,
  cream = 0xead9bd,
  navy = 0x102749,
  gold = 0xffae37
const red = 0x7e2231,
  mint = 0x58c6dd

function hull(b: Block) {
  const {
    masonry: m,
    style: { night },
  } = b
  const l = night ? 1.94 : 0.204
  // Bow points downriver (negative X). Each station is keel X, deck X,
  // half beam at the waterline, half beam on deck and sheer.
  const stations = [
    [-6.91, -8.31, 0.072, 0.095, 1.284],
    [-6.1, -6.802, 0.644, 1.051, 1.071],
    [-5.15, -5.432, 1.09, 1.376, 0.873],
    [5.87, 6.023, 1.104, 1.376, 0.873],
    [6.872, 7.152, 0.962, 1.192, 0.894],
  ] as const
  const sample = (i: number, h: number, s: number): P => {
    const [a, d, u, v, y] = stations[i]
    return [a + h * (d - a), -0.113 + (y + 0.113) * h, s * (u + h * (v - u))]
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const j = i + 1
    m.quad(sample(i, 1, 1), sample(j, 1, 1), sample(j, 1, -1), sample(i, 1, -1), bronze, 0.179)
    for (const s of [-1, 1]) {
      const u = s === 1 ? i : j,
        v = s === 1 ? j : i
      for (const [bottom, top, col, glow] of [
        [0.0, 0.367, navy, 0.213],
        [0.367, 0.441, 0x5099ff, l],
        [0.441, 0.738, red, 0.271],
        [0.738, 0.932, cream, 0.399],
        [0.932, 1, gold, l * 1.1],
      ]) {
        m.quad(sample(u, bottom, s), sample(v, bottom, s), sample(v, top, s), sample(u, top, s), col, glow)
      }
      if (i === 2) continue
      const rail = (k: number): P => {
        const [x, y, z] = sample(k, 1, s)
        return [x, y + 0.394, z]
      }
      m.rod(sample(i, 1, s), rail(i), 0.029, 0.027, cream, 0.49, 4)
      m.rod(rail(i), rail(j), 0.028, 0.029, cream, 0.643, 4)
    }
  }
  m.quad(sample(0, 0, -1), sample(0, 0, 1), sample(0, 1, 1), sample(0, 1, -1), red, l * 0.46)
  m.quad(sample(4, 0, 1), sample(4, 0, -1), sample(4, 1, -1), sample(4, 1, 1), cream, 0.388)
  for (let i = -4; i <= 4; i++) {
    m.front(i * 1.031, 0.521, 1.283, 0.469, 0.072, navy, 0.138)
    m.front(i * 1.031, 0.556, 1.291, 0.367, 0.044, 0xffdf85, l * 0.73)
  }
}

function promenadeDeck(b: Block, y: number, start: number, end: number, width: number, upper: boolean) {
  const {
    masonry: m,
    style: { night },
  } = b
  const l = night ? 1.483 : 0.205
  const h = upper ? 0.963 : 1.067
  const w = end - start,
    x = (start + end) * 0.5
  const count = upper ? 9 : 12
  const half = width * 0.5
  const overhang = upper ? 0.19 : 0.283
  m.box(x, y + h * 0.5, 0, w, h, width, cream, 0.135)
  m.box(x, y + h, 0, w + 0.511, 0.137, width + overhang, navy, 0.279)
  m.box(x, y + h + 0.079, 0, w + 0.546, 0.057, width + overhang + 0.026, upper ? gold : mint, l)
  for (const s of [-1, 1]) {
    const z = half * s
    m.front(x, y + h * 0.481, z + s * 0.018, s * w, 0.724, 0x13264c, 0.284)
    m.front(x, y + h * 0.527, z + s * 0.032, s * (w - 0.094), h * 0.561, 0x3b5c7c, l * 0.403, trim)
    m.front(x, y + h * 0.163, z + s * 0.047, s * w, 0.054, gold, l * 0.89)
    for (let i = 0; i < count; i++) {
      const u = start + ((i + 0.5) * w) / count
      const pane = (i * 7 + (i % 3) + (upper ? 1 : 3)) % 4
      const active = i !== 3 && i !== 7
      m.front(
        u,
        y + h * 0.499,
        z + s * 0.043,
        s * (w / count - 0.095),
        h * 0.643,
        upper ? 0xfff4ce : 0xc3e9ff,
        l * (active ? (upper ? 1.17 : 0.872) : 0.23),
        cabinWindow(pane),
      )
      m.front(u + (w / count) * 0.5, y + h * 0.499, z + s * 0.047, s * 0.071, h * 0.761, cream, 0.214)
      m.front(u, y + h * 0.472, z + s * 0.053, s * 0.033, 0.791, navy, 0.276)
      m.front(u + 0.024, y + h * 0.447, z + s * 0.058, s * 0.013, 0.726, cream, 0.38)
      if ((i + 2) % 4 === 0)
        m.front(u + 0.297, y + h * 0.478, z + s * 0.057, s * 0.079, 0.535, 0x534359, 0.173)
    }
    const toe = start - overhang
    m.quad(
      [s === 1 ? toe : start, y, z],
      [s === 1 ? start : toe, y, z],
      [s === 1 ? start : toe - 0.173, y + h, z],
      [s === 1 ? toe - 0.173 : start, y + h, z],
      cream,
      0.48,
    )
  }
  const a = start - overhang
  const glass = [a - 0.048, a - 0.149] as const
  m.quad([a, y, -half], [a, y, half], [a - 0.173, y + h, half], [a - 0.173, y + h, -half], cream, 0.379)
  m.quad(
    [glass[0], y + h * 0.244, -half],
    [glass[0], y + h * 0.244, half],
    [glass[1], y + h * 0.789, half],
    [glass[1], y + h * 0.789, -half],
    0x8bd5ef,
    l * 0.77,
    districtPanel('wheelhouse'),
  )
  m.end(end + 0.031, y + h * 0.499, 0, width * 0.914, h * 0.597, 0xffba85, l * 0.54, trim)
}

function excursion(b: Block) {
  const m = b.at(0, -1, 0)
  const l = b.style.night ? 2.02 : 0.228
  hull(b)
  promenadeDeck(b, 0.899, -5.066, 5.68, 2.379, false)
  promenadeDeck(b, 2.076, -4.691, 3.728, 2.032, true)
  // Forward wheelhouse with a visor; aft raised sun deck.
  m.box(-3.411, 3.437, 0, 1.899, 0.655, 1.602, cream, 0.438)
  m.box(-3.43, 3.8, 0, 2.084, 0.095, 1.731, navy, 0.314)
  m.end(-4.391, 3.515, 0, -1.548, 0.286, 0xd7ecff, l * 0.74, districtPanel('wheelhouse'))
  m.front(-3.411, 3.509, 0.821, 1.781, 0.277, 0xadcdff, l * 0.631, districtPanel('wheelhouse'))
  m.box(-3.436, 3.841, 0, 2.117, 0.063, 1.769, gold, l)
  for (const s of [-1, 1]) {
    m.box(-4.37, 3.674, s * 0.85, 0.114, 0.098, 0.167, s === 1 ? 0xdc211f : 0x37e296, l)
    for (let i = 0; i < 7; i++) m.front(i * 0.922 - 2.114, 3.368, s * 0.994, s * 0.036, 0.451, cream, 0.527)
    m.front(0.616, 3.583, s * 1.012, s * 5.663, 0.043, 0xffdea2, l * 0.769)
    m.front(4.834, 2.567, s * 0.982, s * 2.113, 0.916, navy, 0.264)
    m.front(4.834, 2.567, s * 0.997, s * 2.014, 0.721, 0xffffff, l * 0.81, districtPanel('ferry'))
  }
  m.box(4.828, 3.068, 0, 2.183, 0.103, 2.093, gold, l * 0.941)
  // Lifebelts, launch rail and open aft stairs.
  for (const x of [-4.872, 1.638, 4.993]) {
    for (let k = 0; k < 8; k++) {
      const hoop = (u: number): P => [
        x + 0.221 * Math.cos((u * Math.PI) / 4),
        1.341 + 0.221 * Math.sin((u * Math.PI) / 4),
        1.24,
      ]
      m.rod(hoop(k), hoop(k + 1), 0.058, 0.058, k % 2 ? 0xfc531e : cream, 0.62, 4)
    }
  }
  for (const s of [-1, 1]) {
    m.rod([5.647, 2.026, s * 0.876], [6.647, 0.953, s * 0.876], 0.034, 0.034, cream, 0.523, 4)
    m.rod([5.647, 2.451, s * 0.876], [6.647, 1.397, s * 0.876], 0.039, 0.039, cream, 0.584, 4)
    m.rod([6.647, 0.923, s * 0.876], [6.647, 1.397, s * 0.876], 0.033, 0.031, bronze, 0.421, 4)
  }
  for (let j = 0; j < 5; j++)
    m.horizontal(6.603 - j * 0.202, 1.034 + j * 0.205, 0, 0.23, 1.727, cream, 0.429)
  m.rod([0.044, 3.08, 0], [0.044, 4.422, 0], 0.079, 0.035, cream, 0.557, 6)
  m.rod([0.283, 3.166, 0], [0.044, 4.261, 0], 0.033, 0.032, cream, 0.37, 4)
  m.box(0.022, 4.451, 0, 0.12, 0.088, 0.145, 0xf22327, l * 1.82)
  m.box(0.044, 4.052, 0, 0.11, 0.083, 0.691, cream, 0.577)
  m.quad(
    [0.136, 3.943, 0.01],
    [0.881, 3.792, 0.01],
    [0.811, 4.184, 0.01],
    [0.079, 4.333, 0.01],
    0xda251e,
    l * 0.391,
  )
  // Small luminous festoons sagging from the mast to both deck ends.
  for (const end of [-2.531, 4.795]) {
    for (let i = 0; i < 13; i++) {
      const t = i / 12
      const y = 4.207 - t * (end > 0 ? 0.984 : 0.378) - Math.sin(t * Math.PI) * 0.211
      const x = 0.062 + (end - 0.062) * t
      m.front(x, y, 0.177, 0.06, 0.061, 0xffd486, l * 1.252)
    }
  }
  m.rod([2.23, 3.121, 0], [2.131, 3.78, 0], 0.338, 0.286, red, 0.418, 10)
  m.rod([2.132, 3.524, 0], [2.111, 3.592, 0], 0.326, 0.318, cream, 0.718, 10)
  // Port wake slivers stay visible through the same CPU geometry path.
  for (let i = 0; i < 3; i++) {
    const z = 1.16 + i * 0.203,
      x = 5.38 - i * 1.03
    m.quad(
      [x, 0.056, z + 0.104],
      [x + 5.44, 0.031, z + 1.43],
      [x + 4.09, 0.046, z + 0.993],
      [x + 0.83, 0.067, z + 0.091],
      0x7ba9b5,
      0.22,
    )
  }
}

export function buildCruise(style: DistrictStyle, seed: number, material: T.Material, level: number) {
  const b = new Block(style, 0, seed)
  excursion(b)
  const boat = b.masonry.mesh(b.group, material, 'Huangpu · river cruise')!
  // Reflect the 3-D vessel, including roll, across the horizontal surface.
  // One geometry buffer for both views. The CPU renderer handles det < 0.
  const reflection = new T.Mesh(boat.geometry, material)
  reflection.name = 'Huangpu · reflected cruise'
  reflection.scale.y = -1
  b.group.add(reflection)
  b.group.name = 'Huangpu · sightseeing route'
  const z = -38.85
  function update(seconds: number) {
    const x = 42.1 - (((seconds * 2.696 + 141) % 366) - 141)
    const heave = 0.034 * Math.sin(seconds * 1.17)
    const roll = 0.016 * Math.sin(seconds * 1.433)
    b.group.position.set(x, level, z)
    boat.position.y = heave
    boat.rotation.x = roll
    boat.updateMatrix()
    reflection.position.y = -heave
    reflection.rotation.x = -roll
    return x
  }
  update(0)
  return { group: b.group, update }
}
