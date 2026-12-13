import type * as T from 'three'
import { Block, type P } from './geometry'
import { concrete, grille, room, trim } from './atlas'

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

function trainCar(t: Block, cx: number, accent: number) {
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
        0.984,
        room(i % 4 === 2 ? 3 : 0),
      )
      if (isDoor) m.front(x, 1.595, z + s * 0.037, 0.033 * s, 2.083, iron, 0.105)
    }
    m.end(5.538 * s, 2.222, 0, s * 2.193, 0.867, 0x36456a, 0.49)
    m.rod([3.59 * s, 0.24, -1.168], [3.59 * s, 0.24, 1.168], 0.23, 0.23, iron, 0.125, 8)
    for (const q of [-1, 1])
      m.end(s * 5.536, 0.99, 0.912 * q, s * 0.22, 0.126, s === 1 ? 0xe62813 : white, 2.36)
  }
}

export function elevatedRail(b: Block, material: T.Material) {
  railDeck(b)
  const t = new Block(b.style, b.index, 184)
  const accent = b.index === 2 ? 0x197f88 : 0x2b8cb8
  for (let j = -1; j <= 1; j++) trainCar(t, j * 11.223, accent)
  t.masonry.mesh(t.group, material, 'Elevated electric train', true, true)
  t.group.rotation.y = Math.PI * 0.5
  b.group.add(t.group)
  const sign = b.index === 2 ? 1 : -1
  // The wrap occurs behind the blocks, 45 m beyond the crossing.
  function update(seconds: number) {
    const elapsed = seconds + (sign === 1 ? 1.84 : 7.57)
    t.group.position.set(metroX, 6.362, sign * (((elapsed * 12.5) % 126) - 63))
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
