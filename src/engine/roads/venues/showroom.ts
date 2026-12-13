import type { Batch, P, Side } from '../city/geometry'
import { badge, feature, fins, floor, ink, motif, panel, sign, slab, wash } from './atlas'
import { Bay, displayWheel, lip, pearl, platform, signBox } from './builder'
const champagne = 0xd9ad73,
  black = 0x252823,
  warm = 0xffdfab,
  ivory = 0xf6efdb,
  dark = 0x30291f
const tan = 0xbb885e
const swatches = [0xc6d6d5, 0x3e5f5c, 0x9c362b, 0xd5b280, 0x43464b, 0x696e61, 0x563648, 0x224557]

function foliage(m: Batch, x: number, z: number, seed: number) {
  m.rod([x, 0.042, z], [x, 0.627, z], 0.219, 0.316, 0x464942, 0.24, 16)
  platform(m, x, 0.606, z, 0.308, 0.034, champagne, 16)
  for (let l = 0; l < 15; l++) {
    const a = seed + l * 2.399963,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const length = 0.78 + 0.86 * (0.5 + 0.5 * Math.sin(l * 53.9))
    const w = 0.316 + 0.549 * (1.62 - length)
    const point = (t: number, s: number): P => {
      const u = w * t * t,
        v = 0.069 * Math.sin(0.15 + t * 2.93) * s
      return [x + dx * u - dz * v, 0.622 + length * (1.83 * t - t * t), z + dz * u + dx * v]
    }
    for (let j = 0; j < 3; j++) {
      const u = j / 3,
        v = (j + 1) / 3
      m.quad(point(u, -1), point(v, -1), point(v, 1), point(u, 1), [0x213733, 0x4b6453, 0x798763][j], 0.124)
      m.quad(point(u, 1), point(v, 1), point(v, -1), point(u, -1), [0x365948, 0x445f4e, 0x627a59][j], 0.104)
    }
  }
}

function lounge(b: Bay) {
  const m = b.solid
  m.front(0, 2.16, 0, 9.88, 4.13, 0xdac3ab, 0.31, fins)
  m.front(1.43, 2.44, 0.041, 3.45, 3.36, pearl, 0.87, feature)
  m.box(-2.13, 0.54, 2.035, 3.79, 1, 0.879, 0x574638, 0.2)
  m.front(-2.13, 0.58, 2.483, 3.73, 0.86, 0xefe0c3, 0.26, slab)
  m.box(-2.13, 1.067, 2.035, 4.007, 0.112, 1.011, 0xf2dfc5, 0.16)
  m.front(-2.13, 0.105, 2.495, 3.62, 0.039, warm, 2.56)
  m.box(-2.67, 1.355, 2.146, 0.07, 0.485, 0.086, black)
  m.box(-2.67, 1.529, 2.152, 0.669, 0.392, 0.07, black)
  m.front(-2.67, 1.529, 2.199, 0.632, 0.355, 0x8aa1af, 0.45, panel)
  signBox(m, -2.23, 2.784, 0.113, 3.95, 0.985, sign(4), 1.97)
  for (let j = 0; j < 3; j++) {
    const x = 1.98 + j * 0.847
    m.box(x, 0.206, 3.316, 0.841, 0.222, 0.946, 0x604338, 0.04)
    m.box(x, 0.406, 3.316, 0.82, 0.211, 0.916, tan, 0.28)
    m.box(x, 0.681, 2.962, 0.82, 0.383, 0.246, tan, 0.19)
  }
  platform(m, 2.74, 0.08, 4.521, 0.141, 0.371, dark, 16)
  platform(m, 2.74, 0.451, 4.521, 0.552, 0.068, ivory, 24)
  foliage(m, -4.51, 2.979, 2.5)
}

function colourLab(b: Bay, index: number) {
  const m = b.solid
  m.front(0, 2.23, 0, 11.7, 4.37, 0xaca59c, 0.28, wash)
  signBox(m, 0, 3.577, 0.135, 4.363, 0.829, sign(2), 1.98)
  for (let i = -4; i <= 4; i++) {
    m.box(i, 0.448, 0.416, 0.994, 0.832, 0.808, 0x4a3829, 0.174)
    m.box(i, 0.901, 0.451, 0.991, 0.05, 0.966, ivory, 0.35)
    for (let j = 0; j < 3; j++) {
      const col = swatches[(i + 10 * j + index + 8) % 8]
      m.box(i, 1.408 + j * 0.61, 0.065, 0.832, 0.493, 0.118, col, 0.334)
      m.front(i, 1.603 + j * 0.61, 0.134, 0.766, 0.009, pearl, 0.35)
      m.front(i, 1.113 + j * 0.61, 0.156, 0.367, 0.041, 0xc7c0ab, 0.38)
    }
    m.front(i, 0.985, 0.283, 0.987, 0.038, warm, 2.33)
  }
  m.box(0, 0.503, 3.385, 5.2, 0.891, 1.13, 0x3f382f, 0.13)
  m.front(0, 0.499, 3.96, 5.124, 0.779, 0xefdeba, 0.19, fins)
  m.box(0, 0.976, 3.395, 5.53, 0.071, 1.413, ivory, 0.32)
  for (let i = -2; i <= 2; i++)
    m.box(i, 1.069, 3.474, 0.627, 0.098, 0.517, swatches[(i + index + 9) % 8], 0.24)
}

function atelier(b: Bay, index: number) {
  const m = b.solid
  m.front(0, 2.206, 0, 11.97, 4.387, 0x454742, 0.361, fins)
  m.front(0, 2.35, 0.028, 4.021, 3.98, pearl, 0.93, feature)
  for (const d of [-1, 1]) {
    m.box(d * 3.89, 0.278, 2.33, 2.653, 0.506, 1.67, 0xb7b7aa, 0.42)
    m.front(d * 3.89, 0.206, 3.18, 2.413, 0.031, champagne, 1.65)
    m.box(d * 3.89, 0.884, 2.36, 0.061, 1.173, 0.09, ink)
    displayWheel(m, d * 3.89, 1.544, 2.495, 0.883, d === 1 ? champagne : 0xe6e8e6)
    m.front(d * 3.89, 3.551, 0.114, 3.184, 0.551, pearl, 1.223, sign(8 + ((index + (d === 1 ? 1 : 0)) % 8)))
  }
}

function gallery(b: Bay, index: number) {
  const m = b.solid
  m.front(0, 2.619, 0, 11.517, 5.2, 0x365b54, 0.514, wash)
  m.front(0, 3.437, 0.024, 5.12, 1.242, 0xfff4ed, 1.89, sign(0))
  // A folded metallic ribbon on a stone plinth. The swept section has real
  // depth; passing under a luminaire changes its facets and its silhouette.
  platform(m, 0, 0.05, 2.621, 1.717, 0.275, black)
  platform(m, 0, 0.325, 2.621, 1.683, 0.033, warm, 24, 1.22)
  platform(m, 0, 0.358, 2.621, 1.702, 0.122, 0xddd2b8)
  const path = (a: number, k: number): P => {
    const r = 1.39 + 0.26 * Math.cos(3 * a) + Math.sin(a) * k * 0.235
    return [
      Math.cos(a) * r,
      1.61 + 0.857 * Math.sin(2 * a) + k * 0.218 * Math.cos(a),
      2.621 + Math.sin(a) * r * 0.8,
    ]
  }
  for (const angle of [-Math.PI / 4, (3 * Math.PI) / 4]) {
    const end = path(angle, 0)
    m.rod([end[0], 0.476, end[2]], end, 0.047, 0.033, champagne, 0.17, 6)
  }
  for (let i = 0; i < 56; i++) {
    const a = (i * Math.PI) / 28,
      d = a + Math.PI / 28
    const c = index % 2 ? 0xeec485 : 0xb5d3d2
    m.quad(path(a, -1), path(d, -1), path(d, 1), path(a, 1), c, 0.335)
    m.quad(path(a, 1), path(d, 1), path(d, -1), path(a, -1), 0xb28c58, 0.125)
    if (i % 3 === 0) m.rod(path(a, -1), path(a, 1), 0.012, 0.012, pearl, 0.268, 4)
  }
  for (const d of [-1, 1]) {
    m.front(d * 4.74, 2.365, 0.025, 1.514, 4.238, 0xf7dbc1, 0.24, fins)
    m.front(d * 3.25, 2.373, 0.048, 0.856, 3.987, 0xf0d6ad, 0.326, wash)
    for (let k = 0; k < 4; k++) {
      const h = 0.943 + 0.92 * k
      m.box(d * 3.242, h, 0.215, 0.735, 0.693, 0.096, swatches[(index + k + (d > 0 ? 1 : 3)) % 8], 0.415)
      m.front(d * 3.242, h - 0.233, 0.267, 0.67, 0.016, champagne, 0.831)
    }
    m.box(d * 3.78, 2.376, 0.073, 0.043, 4.034, 0.055, warm, 1.95)
    if (d < 0) foliage(m, d * 4.378, 2.361, index)
    else {
      m.box(4.59, 0.318, 3.138, 2.123, 0.524, 1.158, 0x8b7765, 0.253)
      m.front(4.59, 0.328, 3.725, 2.102, 0.48, ivory, 0.32, slab)
      m.front(4.59, 0.433, 3.739, 2.079, 0.027, champagne, 1.664)
      m.box(4.59, 0.626, 3.152, 2.233, 0.107, 1.295, black, 0.157)
      m.box(4.59, 1.086, 3.115, 0.085, 0.831, 0.088, ink)
      displayWheel(m, 4.59, 1.627, 3.269, 0.815, 0xe1d5c1)
      signBox(m, 4.59, 2.989, 3.08, 2.001, 0.504, sign(3), 1.372)
      for (const q of [-1, 1])
        m.rod(
          [4.59 + q * 0.823, 3.253, 3.08],
          [4.59 + q * 0.823, 4.921, 3.08],
          0.013,
          0.013,
          black,
          0.12,
          4,
        )
    }
  }
}

function showroomBay(b: Bay, x: number, side: Side, i: number) {
  const depth = 14.31
  const m = b.at(x, side, depth)
  const theme = (b.index * 3 + i + (side === 1 ? 2 : 0)) % 4
  for (const d of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      m.horizontal(d * 4, 0.027, 1.981 + 3.962 * j, 8, 3.962, 0xccc6b4, 0.184, floor)
      m.front(d * (2 + 4 * j), 6.8, -0.29, 4, 5.596, 0xe3dac9, 0.264, slab)
    }
    m.front(d * 7, 2.63, -0.052, 2, 5.254, 0xa98867, 0.259, fins)
    m.box(d * 5.911, 2.393, 0.118, 0.11, 4.702, 0.28, champagne, 0.207)
    m.front(d * 5.704, 2.386, 0.21, 0.041, 4.653, 0xffe3b1, 2.37)
    // A translucent side screen, with the bronze lattice set clear of
    // the wall. Passing the bay reveals the display through the louvers.
    m.box(d * 6.775, 2.366, 1.167, 0.17, 4.68, 2.314, 0x615040, 0.18)
    for (const h of [-1, 1]) {
      m.end(d * 6.775 + h * 0.09, 2.38, 1.192, h * 2.286, 4.567, ivory, 0.285, fins)
      b.glazing.end(d * 6.775 + h * 0.041, 2.391, 4.118, h * 3.467, 4.52, 0xc6dcd6)
    }
    for (let k = 0; k < 9; k++) {
      const z = 2.399 + k * 0.422
      m.box(d * 6.775, 2.361, z, 0.124, 4.664, 0.04, k % 3 === 0 ? champagne : 0x755536, 0.236)
    }
    m.box(d * 6.792, 2.366, 5.962, 0.211, 4.677, 0.142, 0x6a5646, 0.201)
    m.front(d * 6.793, 2.366, 6.041, 0.067, 4.638, champagne, 1.66)
    m.box(d * 6.795, 2.469, 6.087, 0.896, 0.983, 0.088, black, 0.174)
    m.front(
      d * 6.795,
      2.469,
      6.136,
      0.837,
      0.928,
      pearl,
      0.869,
      d === 1 ? motif : badge(((i + 3 * b.index) % 8) + 1),
    )
    m.box(d * 6.782, 0.143, 4.072, 0.186, 0.237, 3.704, black, 0.172)
    m.box(d * 6.782, 0.197, 4.072, 0.206, 0.047, 3.714, warm, 1.021)
    // A lit study etched into the gallery mezzanine.
    if (d < 0 && theme === 0) {
      m.front(d * 4.316, 6.768, 0.068, 3.319, 2.447, pearl, 0.686, motif)
    }
    m.front(d * 4.43, 6.851, -0.25, 5.342, 2.504, 0xf5e8cd, 0.541, wash)
    for (let k = 0; k < 7; k++) {
      const u = d * (1.981 + 0.812 * k)
      m.box(u, 6.802, 2.564, 0.068, 3.48, 0.151, black, 0.12)
      b.glazing.front(u - d * 0.406, 6.835, 2.561, 0.76, 3.27, 0xc5eaf0)
    }
    m.box(d * 3.97, 5.036, 1.867, 8.028, 0.342, 4.274, dark, 0.161)
    m.box(d * 3.97, 4.883, 4.017, 7.986, 0.07, 0.055, warm, 2.35)
    m.box(d * 6.004, 2.354, 4.866, 0.044, 4.578, 0.05, black)
    b.glazing.front(d * 4.674, 2.349, 4.855, 2.667, 4.573, 0xb8dbdd)
  }
  m.front(0, 2.367, -0.13, 12.132, 4.82, 0x36312f, 0.162, panel)
  if (theme === 0) gallery(b, i)
  else if (theme === 1) colourLab(b, i)
  else if (theme === 2) lounge(b)
  else atelier(b, i)
  m.box(0, 4.581, 2.467, 11.794, 0.109, 0.085, 0x302d27, 0.18)
  for (const u of [-4.5, -2.5, 0, 2.5, 4.5]) {
    m.rod([u, 4.538, 2.467], [u, 4.273, 2.392], 0.121, 0.112, black, 0.21, 8)
    m.horizontal(u, 4.262, 2.39, 0.151, -0.151, warm, 2.57)
  }
  // Recessed floor light and adjacent registration marks sit outside the
  // drivable width so the leading edge catches the wheel-arch highlights.
  for (const d of [-1, 1]) {
    m.horizontal(d * 4.79, 0.037, 6.107, 3.432, 0.092, 0x363533, 0.127)
    m.horizontal(d * 4.79, 0.043, 6.107, 3.36, 0.051, warm, 1.898)
    m.horizontal(d * 4.79, 0.039, 5.856, 3.44, 0.055, champagne, 0.291)
  }
  m.horizontal(0, 0.034, 6.47, 16, 0.046, champagne, 0.345)
  m.horizontal(0, 0.034, 7.806, 16, 0.081, 0x423629, 0.166)
  b.light(0, 3.7, 4.701, warm, b.night ? 47 : 37, 11)
}

function pendant(
  m: Batch,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  width: number,
  c: number,
  segments = 48,
) {
  const p = (a: number, w: number, h: number): P => [
    x + (rx + w) * Math.cos(a),
    y + h,
    z + (rz + w) * Math.sin(a),
  ]
  for (let j = 0; j < segments; j++) {
    const a = (j * 2 * Math.PI) / segments,
      d = ((j + 1) * 2 * Math.PI) / segments
    m.quad(p(a, 0, 0), p(d, 0, 0), p(d, -width, 0), p(a, -width, 0), c, 2.93)
    m.quad(p(a, 0, 0), p(a, 0, 0.153), p(d, 0, 0.153), p(d, 0, 0), champagne, 0.326)
    m.quad(p(a, -width, 0), p(d, -width, 0), p(d, -width, 0.153), p(a, -width, 0.153), 0x524632, 0.137)
    if (j % (segments / 4) === 0)
      m.rod(p(a, -width / 2, 0.155), p(a, -width / 2, 9.52 - y), 0.017, 0.015, dark, 0.147, 4)
  }
}

function rib(b: Bay, x: number) {
  // Bent warm-metal frames emerge from fluted stone piers. Cross-sections
  // are kept below the ceiling and open on top for elevated editor views.
  for (const side of [-1, 1] as const) {
    const m = b.at(x, side, 7.538)
    m.box(0, 2.881, 0, 0.839, 5.756, 0.852, 0x8a8171, 0.197)
    m.front(0, 2.87, 0.437, 0.84, 5.724, ivory, 0.261, slab)
    m.box(0, 0.236, 0, 0.882, 0.432, 0.893, dark, 0.15)
    for (const d of [-1, 1]) {
      m.box(d * 0.354, 2.853, 0.469, 0.036, 5.635, 0.05, warm, 1.41)
      m.end(d * 0.423, 2.931, 0, d * 0.818, 5.314, ivory, 0.232, slab)
    }
    m.front(0, 1.934, 0.469, 0.467, 0.459, pearl, 0.647, motif)
    m.front(0, 1.652, 0.469, 0.457, 0.023, champagne, 0.681)
    const pt = (angle: number, q: number, w: number): P => [
      w,
      5.7 + Math.sin(angle) * (3.02 + q),
      3.02 - Math.cos(angle) * (3.02 + q),
    ]
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 24,
        d = ((i + 1) * Math.PI) / 24
      b.roof.quad(
        pt(a, -0.36, -0.39),
        pt(a, -0.36, 0.39),
        pt(d, -0.36, 0.39),
        pt(d, -0.36, -0.39),
        ivory,
        0.25,
      )
      for (const s of [-1, 1]) {
        const w = s * 0.389
        if (s < 0)
          b.roof.quad(pt(a, 0.31, w), pt(d, 0.31, w), pt(d, -0.36, w), pt(a, -0.36, w), champagne, 0.199)
        else b.roof.quad(pt(a, 0.31, w), pt(a, -0.36, w), pt(d, -0.36, w), pt(d, 0.31, w), champagne, 0.199)
        b.roof.quad(
          pt(a, -0.373, w - 0.039),
          pt(a, -0.373, w + 0.039),
          pt(d, -0.373, w + 0.039),
          pt(d, -0.373, w - 0.039),
          warm,
          1.91,
        )
      }
    }
  }
  b.global()
  lip(b.roof, x, 8.701, 0, 0.778, 0.669, 9.05, 0xc8ac86, 0.25)
  b.roof.horizontal(x, 8.352, 0, 0.559, -9.044, ivory, 0.457)
}

export function showroom(b: Bay) {
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 16
    for (const side of [-1, 1] as const) showroomBay(b, x, side, i + 3)
    rib(b, x - 7.51)
    const m = b.roof
    for (const z of [-11.175, -3.725, 3.725, 11.175])
      m.horizontal(x, 9.55, z, 16, -7.45, 0xb9ac96, 0.276, slab)
    const tint = i === 1 ? 0xffefcf : 0xedf6ff
    pendant(m, x, 6.56, 0, 5.981, 4.115, 0.335, tint)
    pendant(m, x, 6.812, 0, 4.936, 3.19, 0.134, tint, 32)
    for (const d of [-1, 1]) {
      b.light(x, 6.31, d * 3.968, tint, b.night ? 53 : 46, 14)
      b.light(x + d * 5.63, 6.286, 0, tint, b.night ? 43 : 37, 13)
      b.led(x, 6.416, d * 3.965, 1.418, tint, 0.126)
      m.horizontal(x, 9.32, d * 6.216, 15.97, -1.34, 0xffedcc, 1.34)
      b.decals.horizontal(x, 0.012, d * 5.94, 16, 0.048, 0xcca776, 0.284)
      for (let k = 0; k < 6; k++)
        b.decals.horizontal(x - 6.68 + k * 2.667, 0.012, d * 5.757, 0.413, 0.04, 0xd5be8a, 0.24)
    }
    // Quiet brass expansion joints and inlaid alignment guides, no street paint.
    b.decals.horizontal(x - 7.731, 0.009, 0, 0.021, 11.837, 0x776c60, 0.085)
  }
}
