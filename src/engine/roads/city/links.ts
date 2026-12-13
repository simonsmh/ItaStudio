import type * as T from 'three'
import { Block, type P } from './geometry'
import { concrete, grille, carriageWindow, districtPanel, trim } from './atlas'

const iron = 0x353e47,
  girder = 0x457070,
  chrome = 0xb0bdc8,
  glass = 0x6397bd
const white = 0xdcf2ff,
  tungsten = 0xffbb64

export const metroX = 19.46
export const hasMetro = (index: number) => index === 2 || index === 6

function underpass(b: Block, x: number, z: number) {
  const m = b.masonry
  m.box(x, 5.44, z, 2.22, 0.113, 0.303, iron)
  m.box(x, 5.36, z, 2.118, 0.06, 0.236, tungsten, 2.18)
  b.glow(x, 5.274, z, 0.93, tungsten, 0.131)
  b.light(x, 5.275, z, tungsten, b.style.night ? 47 : 16, 11)
}

function railDeck(b: Block) {
  const m = b.at(metroX, -1, 0)
  m.box(0, 5.883, 0, 5.61, 0.69, 73, girder)
  for (const s of [-1, 1]) {
    m.box(0, 2.856, s * 7.43, 1.36, 5.677, 1.05, 0x7e8588)
    m.end(0.689, 2.84, s * 7.43, 1.04, 5.38, 0xd3d5dc, 0.12, concrete)
    m.end(-0.689, 2.84, s * 7.43, -1.04, 5.38, 0xd3d5dc, 0.12, concrete)
    m.box(0, 4.98, s * 7.43, 4.26, 0.402, 1.3, 0x8e9090)
    m.box(0, 5.327, s * 7.43, 5.04, 0.34, 1.48, iron)
    m.box(s * 2.71, 5.89, 0, 0.19, 0.91, 73, girder)
    for (const y of [5.484, 6.297]) m.box(s * 2.76, y, 0, 0.296, 0.092, 73, iron)
    m.box(s * 0.79, 6.285, 0, 0.146, 0.156, 73, chrome)
    m.box(s * 2.69, 7.167, 0, 0.088, 0.093, 73, chrome)
    m.box(s * 2.69, 6.79, 0, 0.047, 0.052, 73, chrome)
    for (let i = -14; i <= 14; i++) {
      m.box(s * 2.828, 5.909, i * 1.18, 0.071, 0.808, 0.086, iron)
      m.box(s * 2.71, 6.741, i * 1.18, 0.05, 0.921, 0.056, chrome)
    }
    for (let i = 0; i < 5; i++)
      m.box(0, 0.36 + 0.29 * i, s * 6.89, 1.362, 0.092, 0.048, i % 2 === 0 ? 0xf0c244 : iron, 0.129)
    underpass(b, 0, 3.2 * s)
  }
  for (let z = -14; z <= 14; z += 1.109) m.box(0, 6.248, z, 2.03, 0.121, 0.232, iron)
  for (const y of [6.7, 7.07]) m.rod([-2.621, y, -23], [-2.621, y, 23], 0.012, 0.012, iron, 0, 3)
  // Power supports stand clear of the train and the traffic below.
  for (const s of [-1, 1]) {
    const z = 11 * s
    m.box(-2.25, 8.164, z, 0.106, 3.917, 0.106, metallic)
    m.box(-0.89, 10.054, z, 2.992, 0.086, 0.091, metallic)
    m.rod([-2.28, 9.074, z], [0, 10.03, z], 0.051, 0.052, metallic)
  }
  m.rod([0, 10.028, -35], [0, 10.028, 35], 0.02, 0.02, iron, 0, 4)
}
const metallic = 0x4f5b6d

/** Narrow flanged viaduct with cross ribs visible at the stop line. The
 * upper deck is 6.23 m high. Contact shoe and catenary meet at 10.03 m. */
function eastExit(b: Block) {
  const m = b.at(metroX, -1, 0)
  const l = b.style.night ? 1.63 : 0.38
  for (const s of [-1, 1]) {
    for (const u of [-1, 1]) {
      m.rod([s * 0.62, 4.11, u * 7.408], [s * 1.842, 4.805, u * 7.408], 0.204, 0.27, 0x687381, 0.1, 4)
      m.box(s * 1.783, 5.467, u * 3.22, 0.237, 0.234, 6.604, 0x35464c)
      m.end(s * 2.931, 5.879, u * 5.121, s * 2.31, 0.115, 0xffcc67, l * 0.65)
      m.end(s * 2.937, 5.642, u * 5.121, s * 2.32, 0.04, white, l * 0.22)
    }
    m.box(s * 2.932, 5.762, 0, 0.134, 1.131, 4.25, iron)
    m.end(s * 3.009, 5.762, 0, s * 4.096, 1.012, 0xffffff, l * 0.78, districtPanel('platform'))
    m.end(s * 3.011, 6.294, 0, s * 4.229, 0.051, 0xa7e764, l)
    b.glow(s * 3.024, 5.945, -1.432, 1.363, 0x8bea91, 0.095)
    const z = s * 16.1
    for (const k of [-1, 1]) {
      // Recessed platforms on both approaches; no piers on the running line.
      m.box(k * 3.456, 6.716, z, 1.295, 0.999, 8.677, 0x636c70, 0.061)
      m.box(k * 3.395, 9.838, z, 2.12, 0.193, 8.778, metallic)
      m.box(k * 2.57, 9.685, z, 0.078, 0.094, 8.437, white, l * 0.83)
      m.box(k * 2.738, 7.173, z, 0.092, 0.12, 8.61, 0xe8a93b, l * 0.42)
      for (const n of [-1, 1]) m.box(k * 3.795, 8.444, z + n * 3.089, 0.146, 2.72, 0.161, trimLight, 0.157)
      m.front(
        k * 3.384,
        8.847,
        z - s * 4.365,
        -1.317 * s,
        0.405,
        0xffffff,
        l * 0.687,
        districtPanel('platform'),
      )
    }
  }
  for (let i = -3; i <= 3; i++) {
    m.box(0, 5.472, i * 1.741, 5.504, 0.109, 0.133, 0x253540)
    m.box(0, 5.421, i * 1.741, 5.54, 0.051, 0.181, 0x51626d)
  }
  // Sagged messenger with very thin vertical droppers over the contact wire.
  for (let j = -3; j <= 2; j++) {
    const x = j * 3.67
    m.rod(
      [0, 10.181 + x * x * 0.0037, x],
      [0, 10.181 + (x + 3.67) ** 2 * 0.0037, x + 3.67],
      0.022,
      0.022,
      iron,
      0,
      3,
    )
    if (j !== -3) m.rod([0, 10.039, x], [0, 10.181 + x * x * 0.0037, x], 0.012, 0.012, iron, 0, 3)
  }
}
const trimLight = 0xb8c2cb

function cab(t: Block, s: number, heading: boolean, accent: number) {
  const m = t.masonry
  // Silver end cap, continuous black mask, amber LED destination, wipers.
  m.box(s * 5.56, 1.74, 0, 0.22, 2.377, 2.81, 0xd2d8db, 0.267)
  m.box(s * 5.627, 1.996, 0, 0.18, 1.873, 2.726, 0x142235, 0.167)
  m.end(s * 5.738, 2.067, 0, s * 2.5, 1.056, 0x42627e, 0.246)
  m.end(s * 5.745, 2.067, 0, s * 0.082, 1.074, iron, 0.137)
  m.end(s * 5.742, 1.252, 0, s * 2.725, 0.189, accent, 0.346)
  m.end(s * 5.686, 0.671, 0, s * 2.685, 0.189, iron)
  m.box(s * 5.75, 0.521, 0, 0.334, 0.267, 0.532, iron)
  m.end(
    s * 5.749,
    2.771,
    0,
    s * 1.163,
    0.291,
    0xffffff,
    t.style.night ? 1.81 : 0.594,
    districtPanel(t.index === 2 ? 'cab' : 'rapid'),
  )
  const beam = heading ? 0xfafbea : 0xff331a
  const l = t.style.night ? (heading ? 4.2 : 2.6) : 0.87
  for (const q of [-1, 1]) {
    const z = q * 0.998
    m.rod([5.76 * s, 1.546, z], [5.76 * s, 2.035, z - q * 0.526], 0.019, 0.016, iron, 0, 3)
    m.end(s * 5.747, 1.444, z, s * 0.431, 0.191, 0x080d19)
    m.end(s * 5.759, 1.444, z, s * 0.36, 0.118, beam, l)
    m.end(s * 5.752, 2.778, z, s * 0.164, 0.064, beam, l * 0.67)
    // Repeaters wrap round the corner, so rail lights remain visible when
    // the nose itself is hidden by the handrail from the lower carriageway.
    m.front(s * 5.406, 1.444, q * 1.493, q * 0.18, 0.108, beam, l * 0.788)
    t.glow(s * 5.804, 1.444, z, heading ? 1.195 : 0.665, beam, heading ? 0.24 : 0.14)
    t.glow(s * 5.449, 1.444, q * 1.531, 0.595, beam, 0.092)
  }
}

function trainCar(t: Block, cx: number, accent: number, heading: number) {
  const m = t.at(cx, -1, 0)
  m.box(0, 1.777, 0, 10.916, 2.574, 2.92, chrome, 0.167)
  m.box(0, 3.116, 0, 10.757, 0.18, 2.55, 0x939ea3, 0.126)
  m.box(0, 3.282, 0, 5.51, 0.212, 1.71, iron, 0.137)
  m.box(0, 0.363, 0, 9.56, 0.297, 2.39, iron)
  m.box(0, 1.889, 0, 11.059, 2.081, 2.359, iron, 0.097)
  for (const s of [-1, 1] as const) {
    const z = s * 1.461
    m.front(0, 0.911, z, s * 10.915, 0.257, accent, 0.372)
    m.front(0, 2.78, z, s * 10.915, 0.09, accent, 0.349)
    m.front(0, 1.971, z + s * 0.012, s * 10.91, 1.127, iron)
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 1.312
      const isDoor = i === 1 || i === 6
      if (isDoor) m.front(x, 1.593, z + s * 0.021, s * 1.341, 2.07, 0x74828f, 0.184)
      m.front(
        x,
        1.957,
        z + s * 0.029,
        (isDoor ? 0.83 : 1.146) * s,
        0.901,
        0xedf6f1,
        t.style.night ? (isDoor ? 0.76 : 1.22) : 0.384,
        carriageWindow(isDoor ? 1 : ([2, 0, 1, 3, 0, 2, 1, 3][i] + (cx > 0 ? 1 : cx < 0 ? 3 : 0)) % 4),
      )
      if (isDoor) {
        m.front(x, 1.595, z + s * 0.037, 0.033 * s, 2.083, iron, 0.105)
        m.front(x, 2.563, z + s * 0.042, s * 0.252, 0.047, 0xf7b548, t.style.night ? 1.804 : 0.288)
        m.front(x, 0.77, z + s * 0.046, s * 1.32, 0.079, accent, 0.309)
      } else if (i === 2)
        m.front(
          x,
          2.723,
          z + s * 0.042,
          s * 0.855,
          0.249,
          0xffffff,
          t.style.night ? 1.88 : 0.56,
          districtPanel(t.index === 2 ? 'cab' : 'rapid'),
        )
    }
    m.rod([3.59 * s, 0.24, -1.168], [3.59 * s, 0.24, 1.168], 0.23, 0.23, iron, 0.125, 8)
    m.front(0, 0.665, z + s * 0.016, s * 10.826, 0.077, iron, 0.175)
    if (cx === 0) {
      m.box(5.597 * s, 1.745, 0, 0.284, 2.244, 2.313, iron, 0.073)
      m.rod([3.176, 3.217, 0.322 * s], [4.253, 3.47, 0.322 * s], 0.036, 0.041, iron, 0.058, 4)
      m.rod([4.253, 3.47, 0.322 * s], [3.287, 3.641, 0.322 * s], 0.038, 0.031, iron, 0.058, 4)
    } else if (Math.sign(cx) === s) cab(t, s, s === heading, accent)
  }
  if (cx === 0) m.box(3.287, 3.637, 0, 0.124, 0.044, 1.842, iron)
}

export function elevatedRail(b: Block, material: T.Material, halo?: T.Material) {
  railDeck(b)
  eastExit(b)
  const t = new Block(b.style, b.index, 184)
  const accent = b.index === 2 ? 0x197f88 : 0x2b8cb8
  const sign = b.index === 2 ? 1 : -1
  // Positive local X points down the negative Z track after rotating the set.
  for (let j = -1; j <= 1; j++) trainCar(t, j * 11.223, accent, -sign)
  const source = { x: metroX, y: 7.806, z: 0, color: 0xffefce, power: b.style.night ? 48 : 5, radius: 13 }
  b.lights.push(source)
  if (halo) t.halos.mesh(t.group, halo, 'Light falloff')
  t.masonry.mesh(t.group, material, 'Elevated electric train', true, true)
  t.group.rotation.y = Math.PI * 0.5
  b.group.add(t.group)
  // The wrap occurs behind the blocks, 45 m beyond the crossing.
  function update(seconds: number) {
    const elapsed = seconds + (sign === 1 ? 0.86 : 6.97)
    t.group.position.set(metroX, 6.362, sign * (((elapsed * 12.5) % 126) - 63))
    source.z = t.group.position.z + sign * 17.462
  }
  update(0)
  return update
}

export function skybridge(b: Block) {
  const m = b.at(4.6, -1, 0)
  const c = b.style.night ? 0x77cfff : white
  for (const h of [5.676, 8.86]) m.box(0, h, 0, 3.65, 0.31, 28, iron)
  for (const s of [-1, 1]) {
    b.panes.end(s * 1.743, 7.27, 0, s * 27.6, 2.896, glass)
    for (let i = -5; i <= 5; i++) {
      const z = i * 2.4
      m.box(s * 1.746, 7.27, z, 0.116, 3.012, 0.173, chrome)
      m.rod([s * 1.746, 5.81, z - 1.19], [s * 1.746, 8.67, z + 1.19], 0.047, 0.047, chrome, 0.13, 4)
    }
    m.box(s * 1.461, 6.219, 0, 0.051, 0.059, 26, chrome)
    m.box(s * 1.82, 5.629, 0, 0.049, 0.079, 27, c, 1.33)
    underpass(b, 0, s * 2.915)
  }
  for (let z = -11.46; z < 12; z += 2.887) m.box(0, 8.654, z, 2.72, 0.069, 0.129, white, 1.43)
}

function taskLamp(b: Block, a: P) {
  const m = b.masonry
  const [x, y, z] = a
  m.rod([x, 8.12, z], [x, y + 0.082, z], 0.031, 0.03, iron)
  m.box(x, y, z, 2.14, 0.136, 0.54, 0x777b82)
  m.box(x, y - 0.086, z, 2.031, 0.045, 0.43, white, 1.93)
  b.glow(x, y - 0.132, z, 1.024, white, 0.136)
}

export function workshop(b: Block) {
  if (b.index === 2 || b.index === 6) return
  const m = b.at(0, -1, 0)
  const accent = b.index >= 4 ? 0xba2d25 : 0xe2aa31
  for (let i = 0; i < 6; i++) {
    const x = -20 + i * 8
    for (const s of [-1, 1]) {
      const z = s * 7.39
      m.box(x, 3.995, z, 0.439, 7.79, 0.469, 0x777d82)
      m.box(x, 0.729, z, 0.63, 1.207, 0.618, accent)
      for (let j = 0; j < 4; j++) m.box(x, 0.343 + j * 0.234, z, 0.637, 0.094, 0.627, iron)
      m.rod([x, 5.59, z], [x, 8.124, z - s * 2.486], 0.114, 0.11, iron, 0.066, 4)
      taskLamp(b, [x - 1.59, 6.89, s * 3.6])
      m.box(x, 7.96, s * 4.78, 7.996, 0.434, 0.25, metallic)
      m.box(x, 8.32, s * 7.666, 7.989, 0.17, 10.64, 0xb4b0a9)
      m.horizontal(x, 8.227, s * 7.666, 7.971, -10.637, 0xd5d2cd, 0.22, grille)
      m.horizontal(x, 8.25, s * 1.208, 7.981, -2.39, 0xb4dcff, b.style.night ? 0.073 : 0.801, trim)
    }
    m.box(x, 8.043, 0, 0.194, 0.333, 25.65, iron)
    m.box(x, 7.15, 0, 0.194, 0.193, 22, iron)
    m.rod([x, 7.403, -11.4], [x, 7.403, 11.4], 0.082, 0.082, accent)
    for (let j = 0; j < 18; j++) {
      const a = [7.23, 7.936]
      const z = j * 1.2 - 10.8
      m.rod([x, a[j % 2], z], [x, a[(j + 1) % 2], z + 1.2], 0.039, 0.039, iron, 0.047, 4)
    }
    b.light(x - 1.59, 6.75, 0, white, b.style.night ? 63 : 31, 11)
  }
}
