import { districtPanel, grille, limestone, oak, room, trim } from './atlas'
import type { Block, P } from './geometry'

const brass = 0xac845c,
  marble = 0xe6dac2,
  bronze = 0x41362e,
  warm = 0xffc26a
const iron = 0x293133,
  cream = 0xffefd1,
  green = 0x134c46

function clockTower(b: Block, base: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  const z = -2.135
  const l = night ? 1.59 : 0.146
  // Heavy limestone lower storeys, a lighter clock stage, louvred belfry
  // and a short flagstaff. The dials face the river and both approaches.
  for (const [y, w, h, c] of [
    [2.076, 6.13, 4.201, marble],
    [4.174, 6.47, 0.355, brass],
    [4.433, 5.892, 0.212, marble],
    [6.866, 5.417, 4.71, marble],
    [9.337, 5.831, 0.274, brass],
    [9.599, 5.47, 0.264, marble],
    [10.611, 4.637, 1.846, 0xceba91],
    [11.673, 4.88, 0.321, marble],
    [12.004, 4.323, 0.392, brass],
    [12.399, 3.903, 0.414, marble],
  ])
    m.box(0, base + y, z, w, h, w, c, night ? 0.316 : 0.061)
  const y = base + 6.838
  for (const s of [-1, 1]) {
    m.front(0, y, z + s * 2.729, s * 4.191, 4.171, 0xffffff, night ? 1.358 : 0.298, districtPanel('dial'))
    m.end(s * 2.729, y, z, s * 4.191, 4.171, 0xffffff, night ? 1.358 : 0.298, districtPanel('dial'))
    for (const q of [-1, 1]) {
      m.box(2.556 * s, y, z + 2.556 * q, 0.476, 4.788, 0.476, marble, 0.392)
      m.front(2.574 * s, y, z + q * 2.806, 0.089 * q, 4.463, warm, l)
      m.end(s * 2.806, y, z + q * 2.574, 0.089 * s, 4.463, warm, l)
    }
    m.front(0, base + 2.124, z + 3.073 * s, 5.92 * s, 3.912, 0xffefcc, 0.297, limestone)
    m.end(s * 3.073, base + 2.124, z, 5.92 * s, 3.912, 0xffefcc, 0.297, limestone)
    for (let i = -2; i <= 2; i++) {
      m.front(i * 1.109, base + 2.668, z + 3.085 * s, 0.458 * s, 2.197, 0xbf9063, 0.51, grille)
      m.front(i * 1.109, base + 2.669, z + 3.093 * s, 0.046 * s, 2.201, warm, 0.71)
      m.front(i * 1.109, base + 2.421, z + 3.101 * s, 0.551 * s, 0.046, brass, 0.537)
      m.box(i * 1.109, base + 1.409, z + 3.081 * s, 0.666, 0.102, 0.201, brass, 0.337, false)
      m.front(i * 0.842, base + 10.64, z + 2.331 * s, 0.437 * s, 1.302, bronze, 0.191, grille)
      m.end(s * 2.331, base + 10.64, z + i * 0.842, 0.437 * s, 1.302, bronze, 0.191, grille)
      m.front(i * 1.109, base + 2.657, z + 3.079 * s, 0.557 * s, 2.417, bronze, 0.279, trim)
      m.end(s * 3.079, base + 2.657, z + i * 1.109, 0.557 * s, 2.417, bronze, 0.279, trim)
    }
    for (const [dy, w] of [
      [4.294, 6.51],
      [9.271, 5.896],
      [11.784, 4.94],
    ]) {
      m.front(0, base + dy, z + s * w * 0.5, s * w, 0.063, warm, l)
      m.end(s * w * 0.5, base + dy, z, s * w, 0.063, warm, l)
    }
  }
  m.rod([0, base + 12.487, z], [0, base + 16.186, z], 0.074, 0.039, bronze, 0.434, 6)
  m.box(0, base + 16.224, z, 0.133, 0.158, 0.132, 0xff4c3a, l)
  b.glow(0, y, 0.672, 3.47, warm, 0.102)
}

function copperRoof(b: Block, base: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  const z = -3.114
  const l = night ? 1.35 : 0.116
  m.box(0, base + 1.944, z, 7.105, 3.986, 7.054, marble, 0.304)
  m.box(0, base + 4.024, z, 7.628, 0.232, 7.683, brass, 0.277)
  for (const s of [-1, 1]) {
    // The copper pyramid is divided into standing-seam panels, alternating
    // rough green and teal facets under the existing daylight and road rig.
    const point = (t: number, roof: number, side: boolean): P => {
      const action = s * (roof ? 0.485 : 3.781)
      return [side ? action : -t * action, base + 4.186 + roof * 5.317, z + (side ? action * t : action)]
    }
    for (const side of [true, false]) {
      for (let i = -3; i < 3; i++) {
        const u = -i / 3,
          v = -(i + 1) / 3
        const a = point(u, 0, side),
          d = point(u, 1, side)
        m.quad(
          a,
          point(v, 0, side),
          point(v, 1, side),
          d,
          i % 2 ? 0x265947 : 0x226247,
          night ? 0.583 : 0.108,
          trim,
        )
        m.rod(a, d, i === -3 ? 0.081 : 0.034, 0.016, i === -3 ? warm : green, i === -3 ? l : 0.311, 4)
      }
    }
    m.front(0, base + 4.034, z + s * 3.852, 7.663 * s, 0.122, warm, l)
    m.end(s * 3.827, base + 4.034, z, 7.671 * s, 0.122, warm, l)
    m.front(0, base + 2.125, z + s * 3.534, s * 6.995, 3.517, 0xf0d5b6, 0.268, limestone)
    for (let k = -2; k <= 2; k++) {
      m.front(k * 1.246, base + 1.733, z + s * 3.559, 0.861 * s, 0.097, brass, 0.463)
      m.front(k * 1.246, base + 2.717, z + s * 3.544, 0.665 * s, 1.744, 0x823d24, 0.61, trim)
      m.front(k * 1.246, base + 2.717, z + s * 3.552, 0.091 * s, 1.728, ivory, l)
      m.end(s * 3.568, base + 2.717, z + k * 1.246, 0.707 * s, 1.742, 0x58361e, 0.461, trim)
    }
  }
  m.box(0, base + 9.548, z, 1.143, 0.216, 1.143, brass, 0.604)
  m.rod([0, base + 9.613, z], [0, base + 11.822, z], 0.095, 0.024, cream, 0.483, 6)
}
const ivory = 0xffda90

export function heritageFront(b: Block, w: number, base: number, slot: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  const l = night ? 1.32 : 0.148
  const palace = b.index === 0 && slot === 1
  const customs = b.index === 0 && slot === 2
  if (palace) copperRoof(b, base + 3 * 3.94)
  if (customs) clockTower(b, base + 3 * 3.94)
  const piers = palace || customs || (b.index + slot) % 5 === 2
  for (const s of [-1, 1]) {
    const x = s * (w * 0.5 - 0.433)
    m.front(x, base + 5.812, 0.497, 0.081, 11.611, warm, l * 0.88)
    m.box(x, base + 0.419, 0.213, 0.363, 0.56, 0.5, brass, 0.154, false)
    m.front(x, base + 0.398, 0.471, 0.291, 0.423, cream, l)
    if (piers) {
      const h = base * 2.44
      m.rod([s * w * 0.314, 0.125, 0.883], [s * w * 0.314, h, 0.883], 0.358, 0.267, marble, 0.212, 8)
      for (const [y, ww, hh] of [
        [0.414, 0.91, 0.571],
        [0.821, 0.81, 0.249],
        [h - 0.279, 0.716, 0.189],
        [h - 0.076, 0.882, 0.224],
      ]) {
        m.box(s * w * 0.314, y, 0.883, ww, hh, ww, marble, 0.226)
      }
      m.front(s * w * 0.314, h - 0.186, 1.326, 0.819, 0.049, warm, l)
    }
  }
  for (let j = 1; j <= 3; j++) {
    const y = base + j * 3.94
    m.front(0, y - 0.286, 0.377, w - 0.34, 0.037, warm, l * 0.873)
  }
  if (!piers) return
  const h = base * 2.44
  m.box(0, h + 0.279, 0.536, w * 0.855, 0.571, 1.752, marble, 0.297)
  m.box(0, h + 0.574, 0.596, w * 0.899, 0.185, 1.875, brass, 0.267)
  m.front(0, h + 0.604, 1.543, w * 0.893, 0.069, cream, l)
  const size = Math.min(4.89, w * 0.551)
  if (palace || customs) {
    m.box(0, base - 0.42, 0.593, size + 0.311, 1.096, 0.288, bronze, 0.187, false)
    m.front(
      0,
      base - 0.423,
      0.749,
      size,
      0.994,
      0xffffff,
      l * 0.928,
      districtPanel(customs ? 'customs' : 'hotel'),
    )
  } else {
    m.box(0, base + 0.614, 0.481, size + 0.311, 1.393, 0.325, bronze, 0.187, false)
    m.front(0, base + 0.61, 0.666, size, 1.207, 0xffffff, l * 0.861, districtPanel('passage'))
  }
  if (palace || customs) {
    for (let k = -3; k <= 3; k++) {
      const x = k * w * 0.075
      m.box(x, h + 0.217, 1.432, w * 0.058, 0.186, 0.137, cream, 0.431, false)
    }
    b.glow(0, base - 0.421, 0.781, 2.061, warm, 0.071)
    b.light(0, base + 0.296, 1.375, 0xffcc88, night ? 43 : 6, 11)
  }
}

function mapBoard(b: Block, x: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  const l = night ? 1.33 : 0.265
  const z = 1.031
  m.box(x, 1.437, z, 1.482, 2.634, 0.17, iron, 0.151)
  for (const s of [-1, 1]) {
    m.box(x + s * 0.757, 1.444, z, 0.052, 2.672, 0.194, brass, 0.244)
    m.front(x, 1.587, z + s * 0.096, 1.322 * s, 2.107, 0xffffff, l * 0.746, districtPanel('plan'))
  }
  m.box(x, 0.224, z, 1.689, 0.212, 0.476, bronze, 0.216)
  m.box(x, 2.817, z, 1.747, 0.124, 0.479, iron, 0.142)
  m.box(x, 2.731, z + 0.18, 1.49, 0.034, 0.061, cream, l)
  b.glow(x, 2.657, z + 0.276, 1.322, warm, 0.044)
  b.light(x, 1.7, z + 0.457, warm, night ? 9 : 1, 6)
}

export function embankment(b: Block) {
  const m = b.at(0, -1, 12.84)
  const l = b.style.night ? 1.403 : 0.178
  if (b.index === 0 || b.index === 3 || b.index === 6) mapBoard(b, b.index === 0 ? -3.82 : 4.259)
  if (b.index % 2 === 0) {
    const x = b.index === 0 ? 4.192 : -7.802
    m.box(x, 0.711, 0.14, 2.653, 0.677, 0.162, brass, 0.246)
    m.front(x, 0.711, 0.232, 2.571, 0.593, 0xffffff, l * 0.917, districtPanel('passage'))
  }
  if (b.index % 3 === 1 || b.index === 0) {
    const x = b.index === 0 ? -11.433 : 14.421
    m.box(x, 1.689, 3.649, 0.114, 3.113, 0.123, green, 0.17)
    m.box(x, 0.374, 3.649, 0.222, 0.513, 0.217, iron, 0.184)
    m.box(x, 3.093, 3.649, 2.547, 0.665, 0.173, green, 0.208)
    for (const s of [-1, 1])
      m.front(x, 3.093, 3.649 + s * 0.098, 2.472 * s, 0.581, 0xffffff, l * 0.686, districtPanel('bund'))
  }
  for (let i = 0; i < 12; i++) {
    const x = -21.796 + i * 4
    m.front(x, 0.916, 0.056, 3.568, 0.024, brass, 0.275)
    m.front(x, 0.399, 0.059, 3.565, 0.021, brass, 0.265)
    const u = x - 1.989
    m.front(u, 0.841, 0.181, 0.121, 0.37, bronze, 0.279, limestone)
    if (i % 3 === 0) {
      m.box(u, 1.336, 0, 0.267, 0.093, 0.265, bronze, 0.213)
      m.box(u, 1.498, 0, 0.185, 0.235, 0.186, cream, l)
      m.box(u, 1.641, 0, 0.26, 0.057, 0.259, brass, 0.231)
      b.glow(u, 1.49, 0.136, 0.72, warm, 0.111)
    }
  }
  for (const x of [-17, 10]) {
    // Cast metal ends, wood slats and the short warm underside of each seat.
    for (const s of [-1, 1]) {
      m.box(x + s * 0.978, 0.719, 1.54, 0.073, 0.318, 0.379, bronze, 0.144)
      m.front(x + s * 0.978, 0.901, 1.613, 0.081, 0.119, brass, 0.288)
    }
    m.front(x, 0.471, 1.856, 1.894, 0.037, warm, l * 0.881)
    m.front(x, 0.345, 1.812, 1.71, 0.184, 0x9e7054, 0.126, oak)
  }
}

/** A distinct entrance hall for the two landmarks. It replaces the normal
 * shop tenant, so no competing sign, merchandise or awning crosses a pier. */
export function entranceHall(b: Block, w: number, h: number, hotel: boolean) {
  const {
    masonry: m,
    style: { night },
  } = b
  const d = 3.46 + 0.287 * b.r()
  const l = night ? 1.32 : 0.19
  const enamel = hotel ? 0x5c3421 : 0x1d3432
  const tone = hotel ? 0xffcf92 : 0xffe5b1
  const bay = w * 0.189
  m.box(0, 0.214, -0.46, w, 0.18, 2.443, marble, 0.128)
  m.box(0, 0.312, -0.63, w - 0.24, 0.132, 1.972, marble, 0.152)
  m.box(0, 0.404, -0.834, w - 0.38, 0.081, 1.815, brass, 0.137)
  m.horizontal(0, 0.439, -d * 0.513, w, d, 0xdbbb98, 0.34, limestone)
  m.horizontal(0, h - 0.14, -d * 0.5, w, -d, bronze, 0.21, oak)
  m.box(0, h - 0.578, -d * 0.44, w, 1.139, d + 0.35, enamel, 0.239, false)
  m.front(0, h - 0.551, 0.433, w, 1.087, 0xd4b586, 0.224, limestone)
  for (let k = 0; k < 3; k++) m.front(0, h - 0.868 + 0.317 * k, 0.446, w, 0.037, bronze, 0.183)
  for (const s of [-1, 1]) {
    m.end(s * (w * 0.5 - 0.138), h * 0.472, -d * 0.48, -s * d, h * 0.883, 0xe6d3ad, 0.323, limestone)
    m.box(s * (w * 0.5 - 0.114), h * 0.5, -d * 0.433, 0.243, h, d + 0.18, marble, 0.183)
    const p = bay * 1.222 * s
    m.box(p, 2.17, 0.394, 0.28, 3.574, 0.331, bronze, 0.215)
    m.box(p, 2.11, 0.61, 0.166, 0.642, 0.117, cream, l * 1.1)
    m.box(p, 1.738, 0.601, 0.219, 0.063, 0.135, brass, 0.327)
    m.box(p, 2.473, 0.601, 0.221, 0.073, 0.135, brass, 0.327)
    b.glow(p, 2.11, 0.694, 0.897, warm, 0.093)
    m.box(0.108 * s, 1.74, 0.246, 0.043, 0.79, 0.089, brass, 0.681)
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * bay
    m.front(x, h * 0.479, -d, bay, h * 0.891, tone, night ? 1.42 : 0.384, room([0, 2, 3, 2, 0][i + 2]))
    m.box(x, 1.062, -2.433, bay - 0.053, 1.25, 0.546, 0x64412c, 0.302, false)
    m.front(x, 1.091, -2.14, bay - 0.157, 1.051, 0x9a714c, 0.39, oak)
    m.box(x, 1.711, -2.418, bay - 0.016, 0.096, 0.566, brass, 0.387)
    m.front(x, 1.637, -2.107, bay - 0.101, 0.034, cream, l)
    m.box(x, 3.617, -1.641, bay * 0.527, 0.054, 0.761, cream, l)
    b.panes.front(x, 2.078, 0.036, bay - 0.153, 3.267, 0x9eaabb)
    for (const s of [-1, 1]) {
      m.box(x + s * (bay - 0.127) * 0.5, 2.03, 0.082, 0.094, 3.218, 0.139, bronze, 0.245, false)
      m.front(x + s * (bay - 0.122) * 0.5, 2.03, 0.159, 0.024, 3.122, brass, 0.571)
      m.front(x, 2.089 + s * 1.276, 0.136, bay - 0.084, 0.086, enamel, 0.338)
      m.front(x, 2.09 + s * 1.277, 0.144, bay - 0.151, 0.014, brass, 0.61)
    }
    m.front(x, 2.083, 0.134, 0.039, 3.044, bronze, 0.251)
    m.front(x, 2.841, 0.134, bay - 0.093, 0.056, bronze, 0.352)
  }
  const span = Math.min(4.927, w * 0.473)
  m.box(0, 3.689, 0.668, span, 0.197, 1.973, enamel, 0.321)
  m.front(0, 3.711, 1.662, span, 0.032, brass, l * 0.937)
  m.front(0, 3.613, 1.662, span, 0.031, warm, l * 0.837)
  m.horizontal(0, 3.571, 0.884, span - 0.41, -0.452, cream, l * 0.936)
  for (const s of [-1, 1]) {
    const x = s * span * 0.481
    m.rod([x, 3.741, 1.514], [x, 3.955, 0.459], 0.035, 0.029, brass, 0.59, 5)
  }
}
