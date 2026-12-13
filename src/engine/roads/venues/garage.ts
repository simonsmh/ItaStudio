import {
  aluminium,
  badge,
  feature,
  fins,
  floor,
  hazard,
  ink,
  mesh,
  motif,
  panel,
  sign,
  slab,
  steel,
  zones,
} from './atlas'
import { Bay, columnGuard, cone, lip, pearl, signBox, tube } from './builder'
import type { Batch, Side } from '../city/geometry'

const concrete = 0xb1b9be,
  cyan = 0x78f5d4,
  ice = 0xc7eaff,
  fire = 0xc93e2c
const radius = 6.37

function charger(b: Bay, x: number, z: number) {
  const m = b.solid
  m.box(x, 0.09, z, 0.96, 0.18, 0.72, ink)
  m.box(x, 1.14, z, 0.78, 1.94, 0.53, 0xd7e0e2, 0.12)
  m.front(x, 1.146, z + 0.273, 0.676, 1.836, 0x132731, 0.22)
  m.front(x, 1.41, z + 0.28, 0.57, 0.53, pearl, 1.23, badge(13))
  m.front(x, 0.62, z + 0.279, 0.52, 0.48, 0xebf0f4, 0.18, mesh)
  m.box(x, 2.08, z, 0.8, 0.05, 0.555, cyan, 2.25)
  m.box(x + 0.432, 1.008, z + 0.12, 0.105, 0.28, 0.178, steel)
  tube(
    m,
    [
      [x + 0.368, 1.76, z + 0.21],
      [x + 0.668, 1.62, z + 0.25],
      [x + 0.756, 0.78, z + 0.38],
      [x + 0.625, 0.462, z + 0.51],
      [x + 0.439, 0.55, z + 0.416],
      [x + 0.45, 0.93, z + 0.22],
    ],
    0.025,
    ink,
  )
  b.led(x, 2.08, z + 0.29, 0.6, cyan, 0.16)
}

function service(b: Bay, x: number, side: Side, zone: number, lift: boolean) {
  const m = b.at(x, side, 12.35)
  const accent = zones[zone]
  if (lift) {
    m.box(0, 2.03, 0, 5.43, 4.06, 0.7, 0x343e48, 0.07)
    for (const d of [-1, 1]) {
      m.front(d * 0.613, 1.24, 0.369, 1.21, 2.48, aluminium, 0.35, panel)
      m.box(d * 1.29, 1.36, 0.39, 0.128, 2.72, 0.12, 0x84969a, 0.15)
      m.box(d * 1.96, 1.93, 0.4, 0.08, 3.46, 0.098, ice, 2.07)
    }
    signBox(m, 0, 3.19, 0.403, 3.7, 0.78, sign(1), 1.65)
    m.box(1.62, 1.322, 0.41, 0.2, 0.5, 0.05, ink)
    m.front(1.62, 1.45, 0.45, 0.11, 0.07, cyan, 2.3)
    m.horizontal(0, 0.049, 1.11, 4.43, 1.57, 0x425157, 0.05, mesh)
    columnGuard(m, -2.46, 2.12, accent)
    columnGuard(m, 2.46, 2.12, accent)
  } else {
    m.box(0, 1.815, 0, 4.75, 3.63, 0.73, steel)
    m.front(0, 1.53, 0.372, 4.31, 2.99, 0xa8b7c4, 0.08, fins)
    m.front(0, 3.311, 0.385, 2.4, 0.483, pearl, 0.74, sign(6))
    m.box(-2.18, 1.39, 0.49, 0.693, 1.07, 0.26, fire)
    m.front(-2.18, 1.39, 0.626, 0.63, 0.8, pearl, 0.57, badge(11))
    m.box(2.16, 2.02, 0.51, 0.12, 4.0, 0.12, fire)
    cone(m, 0.75, 1.715)
    cone(m, 1.57, 1.46)
  }
}

function column(b: Bay, x: number, side: Side, zone: number, k: number) {
  const m = b.at(x, side, 7.59),
    accent = zones[zone]
  m.box(0, 2.52, 0, 0.88, 5.04, 0.81, concrete, 0.03)
  m.front(0, 2.736, 0.415, 0.88, 3.685, pearl, 0.12, slab)
  m.box(0, 1.79, 0, 0.917, 2.29, 0.844, accent, 0.21)
  m.box(0, 0.401, 0, 0.995, 0.802, 0.91, 0x272e35, 0.055)
  m.box(0, 2.99, 0, 0.925, 0.116, 0.868, pearl, 0.34)
  if ((k + zone) % 3 === 0) m.front(0, 2.398, 0.429, 0.776, 0.719, pearl, 0.54, feature)
  else {
    m.front(0, 2.274, 0.433, 0.683, 0.024, pearl, 0.44)
    m.front(0, 2.514, 0.433, 0.683, 0.024, pearl, 0.44)
    for (const q of [-1, 1]) m.front(q * 0.283, 2.394, 0.435, 0.083, 0.179, pearl, 0.37)
  }
  b.number(0, 1.683, 0.429, k, 0.551, 0.474)
  m.front(0, 0.53, 0.464, 0.985, 0.368, pearl, 0.25, hazard)
  for (const s of [-1, 1]) {
    m.end(s * 0.506, 0.53, 0, s * 0.898, 0.355, pearl, 0.27, hazard)
    m.end(s * 0.47, 2.04, 0, s * 0.71, 0.674, pearl, 0.44, s === 1 ? feature : motif)
    m.box(s * 0.413, 0.856, 0.479, 0.077, 1.68, 0.069, ink)
  }
  m.box(0, 4.74, 0, 1.26, 0.57, 1.26, concrete, 0.12)
  m.box(0, 3.33, 0.445, 0.79, 0.161, 0.135, ink)
  m.box(0, 4.076, 0.459, 0.509, 0.331, 0.133, steel, 0.191)
  m.front(0, 4.076, 0.536, 0.495, 0.326, pearl, 0.413, k % 3 === 0 ? badge(12) : badge(15))
  const color = (k + b.index) % 5 === 0 ? 0xff552e : cyan
  m.front(0, 3.335, 0.523, 0.589, 0.067, color, 3.7)
  b.led(0, 3.318, 0.553, 0.65, color, 0.29)
  b.light(0, 2.87, 0.936, accent, b.night ? 12 : 8, 9)
}

function parking(b: Bay, side: Side, zone: number) {
  const accent = zones[zone]
  for (let j = 0; j < 8; j++) {
    const x = j * 6 - 21
    const m = b.at(x, side, 13.2)
    m.front(0, 2.861, 0, 6, 5.735, 0xc4cbd1, 0.136, slab)
    m.front(0, 1.295, 0.01, 6, 1.32, accent, 0.164)
    m.front(0, 0.282, 0.02, 6, 0.56, ink, 0.07)
    m.front(0, 3.9, 0.03, 5.64, 0.74, 0x8b969b, 0.09, mesh)
    m.box(0, 3.14, 0.19, 4.84, 0.09, 0.34, steel)
    m.horizontal(0, 3.079, 0.212, 4.65, -0.23, ice, 2.86)
    m.horizontal(0, 0.022, 3.415, 6, 6.83, 0xaeb7bd, 0.105, floor)
    const t = (j + zone * 3) % 8
    if (t === 2 || t === 6) service(b, x, side, zone, t === 2)
    else if (t === 0 || t === 5) {
      signBox(m, 0, 2.435, 0.11, 3.01, 0.738, sign(2), 1.32)
      charger(b, -1.32, 0.795)
      charger(b, 1.32, 0.795)
      m.horizontal(0, 0.029, 3.395, 5.8, 4.95, 0x278e80, 0.154, floor)
      b.light(0, 2.78, 1.31, cyan, 14, 9)
    } else if (j === 3) {
      m.front(0, 1.534, 0.043, 2.56, 2.62, pearl, 0.47, feature)
      m.front(2.024, 1.525, 0.047, 0.87, 0.94, pearl, 0.34, badge(12))
    } else if (j === 4 || t === 4) {
      // Service turn: a wayfinding plaque and a steel crash rail beyond
      // the wheel stops break up the raw concrete between charging points.
      m.front(-0.824, 1.693, 0.046, 2.726, 1.801, pearl, 0.61, motif)
      m.box(1.569, 1.554, 0.231, 0.966, 1.416, 0.451, 0xbdc6ca, 0.24)
      m.front(1.569, 1.933, 0.469, 0.801, 0.413, pearl, 0.215, mesh)
      m.front(1.567, 1.481, 0.468, 0.799, 0.153, pearl, 0.28, hazard)
      for (const u of [1.344, 1.797])
        m.rod([u, 0.005, 0.158], [u, 1.2, 0.158], 0.055, 0.055, 0x6e8089, 0.08, 5)
      for (const u of [-2.218, 2.218]) m.box(u, 0.394, 0.783, 0.072, 0.778, 0.072, 0xceb058, 0.127)
      m.box(0, 0.735, 0.783, 4.515, 0.126, 0.077, 0xecbd43, 0.23)
    } else {
      signBox(m, 0, 1.554, 0.143, 4.08, 0.927, sign(t === 7 ? 5 : 8 + zone), 0.84)
    }
  }
  for (let j = 0; j < 6; j++) {
    const x = j * 8 - 20
    column(b, x, side, zone, 1 + j + 6 * b.index)
    const m = b.at(x, side, radius)
    // Wheel stops with yellow inserts and inlaid parking bay markers.
    for (let k = -1; k <= 1; k++) {
      const u = k * 2.6667
      m.horizontal(u - 1.297, 0.038, -2.812, 0.067, 5.61, 0xebeff0, 0.19)
      m.horizontal(u, 0.04, -0.824, 2.576, 0.075, pearl, 0.21)
      // A small reflective insert at the entrance to each bay.
      if (k !== 0)
        for (const d of [-1, 1]) m.horizontal(u + d * 0.735, 0.043, -0.601, 0.432, 0.067, accent, 0.224)
      m.box(u, 0.102, -4.005, 1.46, 0.165, 0.19, ink)
      m.horizontal(u, 0.034, -4.035, 1.539, 0.297, 0x39444b, 0.038)
      for (const t of [-0.474, 0.474]) m.box(u + t, 0.108, -4.001, 0.245, 0.168, 0.201, 0xffb329, 0.26)
    }
    const a = j % 2 ? ice : 0xffdfa3
    m.box(0, 4.27, -2.93, 3.65, 0.12, 0.413, steel, 0.16)
    m.horizontal(0, 4.196, -2.93, 3.49, -0.326, a, 2.5)
    if ((j + b.index) % 3 === 1) {
      m.box(2.33, 1.32, -0.87, 0.36, 2.56, 0.27, ink)
      m.front(2.33, 1.66, -0.727, 0.333, 0.55, pearl, 0.85, badge(13))
      m.front(2.33, 2.46, -0.726, 0.346, 0.069, accent, 1.23)
      columnGuard(m, 1.82, -0.94, 0xffc62f)
    }
  }
}

function pipe(m: Batch, y: number, z: number, r: number, col: number) {
  m.rod([-24, y, z], [24, y, z], r, r, col, 0.165, 10)
  for (let j = -22; j < 24; j += 4)
    m.rod([j - 0.041, y, z], [j + 0.041, y, z], r + 0.024, r + 0.024, steel, 0.14, 8)
}
export function garage(b: Bay) {
  for (const side of [-1, 1] as const) parking(b, side, (b.index + (side === 1 ? 1 : 0)) % 8)
  b.global()
  const m = b.roof
  for (let j = 0; j < 8; j++) {
    const x = j * 6 - 21
    for (const z of [-9.9, -3.3, 3.3, 9.9]) m.horizontal(x, 5.73, z, 6, -6.6, 0x9fa9b5, 0.119, slab)
    lip(m, x, 5.147, 0, 5.979, 0.55, 1.621, 0x778291, 0.152)
    m.horizontal(x, 4.866, 0, 2.36, -0.91, 0xa6b3c5, 0.156, mesh)
    for (const d of [-1, 1]) m.horizontal(x + d * 2.897, 4.86, 0, 0.124, -1.8, 0x374350, 0.12)
  }
  for (const side of [-1, 1]) {
    pipe(m, 4.62, side * 3.57, 0.094, fire)
    pipe(m, 4.68, side * 3.91, 0.056, 0x917169)
    pipe(m, 4.77, side * 5.19, 0.153, steel)
  }
  for (let j = 0; j < 6; j++) {
    const x = j * 8 - 20
    for (const d of [-1, 1]) {
      lip(m, x, 5.339, d * 6.93, 0.532, 0.744, 12.59, concrete, 0.13)
      const color = d < 0 ? 0xd9f4ff : 0xd5e4ff
      lip(m, x, 4.46, d * 2.343, 4.326, 0.184, 0.47, 0x354656, 0.13)
      for (const k of [-1, 1])
        m.horizontal(x, 4.349, d * 2.343 + k * 0.107, 4.2, -0.126, color, b.night ? 4.96 : 3.32)
      b.light(x, 4.279, d * 2.343, color, b.night ? 26 : 21, 10.6)
      b.led(x, 4.286, d * 2.343, 1.306, color, 0.119)
      for (const a of [-1, 1])
        m.rod([x + a * 1.764, 4.55, d * 2.343], [x + a * 1.764, 5.304, d * 2.343], 0.018, 0.018, ink, 0, 4)
      m.horizontal(x, 4.476, d * 3.72, 0.13, -0.86, steel)
    }
  }
  // Back-to-back signs keep the exit copy upright in both directions.
  const signX = -8.02
  lip(m, signX, 4.205, 0, 0.238, 1.06, 5.96, ink, 0.14)
  m.end(signX + 0.138, 4.2, 1.23, 3.4, 0.878, pearl, 1.43, sign(0))
  m.end(signX + 0.138, 4.2, -1.51, 1.96, 0.87, pearl, 1.23, sign(8 + b.index))
  m.end(signX - 0.139, 4.2, -0.825, -3.77, 0.85, pearl, 1.35, sign(1))
  m.plate(signX - 0.14, 4.2, 1.8, -0.433, pearl, 0.97, badge(10))
  for (const d of [-1, 1])
    m.rod([signX, 4.733, d * 2.51], [signX, 5.702, d * 2.51], 0.026, 0.026, steel, 0.12, 5)
  const paint = b.decals
  for (const d of [-1, 1]) {
    paint.horizontal(0, 0.012, d * 5.989, 48, 0.117, 0xe6b445, 0.21)
    for (let j = 0; j < 6; j++) {
      const x = j * 8 - 20
      paint.horizontal(x, 0.015, d * 5.75, 1.532, 0.069, pearl, 0.21)
    }
    b.arrow(d * 8, d * 2.14, 0xe1e8e9)
  }
  for (const x of [-21, -15, -9, -3, 3, 9, 15, 21]) paint.horizontal(x, 0.013, 0, 2.89, 0.096, pearl, 0.235)
  if (b.index % 2 === 1) {
    for (let i = -6; i <= 6; i++) paint.horizontal(12, 0.015, i * 0.832, 2.78, 0.38, 0xeee7d0, 0.19)
  }
}
