import { type Block, type Side, type P } from './geometry'
import { districtPanel, fascia, grille, product, pavers, traffic, wayfinding } from './atlas'

const metal = 0x42444f,
  iron = 0x2b2a35,
  gold = 0xbb9960
const orange = 0xffb565,
  cool = 0xbddfff

export function pavement(b: Block, side: Side) {
  const m = b.at(0, side, 6.6)
  const { night, water, office, garden } = b.style
  const width = water ? 6.4 : office ? 7.8 : 6
  m.box(0, 0.03, -width / 2, 48, 0.184, width, 0x58576a)
  for (let i = 0; i < 8; i++) {
    const x = -21 + i * 6
    m.horizontal(x, 0.124, -width * 0.5, 6, width, night ? 0xb8c2e2 : 0xd1dfff, 0.027, pavers)
    for (let j = 0; j < 4; j++) {
      const p = x - 2.25 + j * 1.5
      m.box(p, 0.049, -0.101, 1.488, 0.206, 0.202, j % 3 === 0 ? 0x9895a2 : 0xb4acac, 0.027)
      if (i % 2 === 0 && j === 0) m.horizontal(p, 0.136, -0.442, 0.65, 0.268, 0x424652, 0, grille)
    }
    if (!garden && !water && !office) {
      m.horizontal(x, 0.133, -2.372, 5.98, 0.249, 0xb28b39, 0.024, grille)
      for (const v of [-1, 1]) m.horizontal(x, 0.134, -2.372 + v * 0.118, 5.98, 0.023, 0xa78136)
    }
  }
}
export function bollard(b: Block) {
  const m = b.masonry
  m.rod([0, 0.13, 0], [0, 0.82, 0], 0.079, 0.066, metal, 0.08, 7)
  m.rod([0, 0.658, 0], [0, 0.733, 0], 0.073, 0.072, 0xffdf94, 0.49, 7)
  m.rod([0, 0.82, 0], [0, 0.866, 0], 0.069, 0.028, metal, 0.1, 7)
}

function vintage(b: Block) {
  const {
    masonry: m,
    style: { night },
  } = b
  m.rod([0, 0.12, 0], [0, 0.87, 0], 0.196, 0.126, iron, 0.08, 8)
  m.rod([0, 0.85, 0], [0, 4.21, 0], 0.1, 0.067, iron, 0.09, 8)
  for (const y of [0.98, 3.6, 4.16]) m.rod([0, y, 0], [0, y + 0.042, 0], 0.136, 0.136, gold, 0.18)
  const pair = b.style.neon ? 1 : 2
  for (let i = 0; i < pair; i++) {
    const x = pair === 2 ? i - 0.5 : 0
    m.rod([0, 3.68, 0], [x, 4.11, 0], 0.058, 0.038, iron)
    m.rod([x, 4.11, 0], [x, 4.23, 0], 0.091, 0.18, iron)
    m.rod([x, 4.23, 0], [x, 4.677, 0], 0.134, 0.207, 0xffcf80, night ? 2.92 : 0.17, 8)
    m.rod([x, 4.677, 0], [x, 4.9, 0], 0.286, 0.036, iron, 0.079, 8)
    for (let k = 0; k < 4; k++) {
      const r = (k * Math.PI) / 2,
        dx = Math.cos(r),
        dz = Math.sin(r)
      m.rod(
        [x + dx * 0.136, 4.19, dz * 0.136],
        [x + dx * 0.215, 4.69, dz * 0.215],
        0.017,
        0.019,
        iron,
        0,
        4,
      )
    }
    b.glow(x, 4.45, 0.214, 1.85, orange, 0.31)
  }
  b.light(0, 4.31, 0.59, orange, night ? 44 : 3, 13)
}

export function streetlight(b: Block, classic: boolean) {
  if (classic) {
    vintage(b)
    return
  }
  const {
    masonry: m,
    style: { night },
  } = b
  const y = 6.12
  m.rod([0, 0.13, 0], [0, 0.9, 0], 0.157, 0.111, metal)
  m.rod([0, 0.88, 0], [0, y, 0], 0.088, 0.061, metal, 0.037, 8)
  m.rod([0, y - 0.153, 0], [0, y + 0.55, 0.86], 0.077, 0.062, metal, 0.12)
  m.rod([0, y + 0.55, 0.86], [0, y + 0.7, 2.48], 0.062, 0.059, metal, 0.12)
  m.rod([0, y - 0.567, 0], [0, y + 0.57, 1.32], 0.025, 0.025, metal)
  m.box(0, y + 0.66, 2.4, 0.369, 0.17, 1.087, iron)
  m.box(0, y + 0.56, 2.4, 0.299, 0.061, 0.879, 0xe2f5ff, night ? 2.9 : 0.42)
  m.rod([0, 0.79, 0], [0, 0.85, 0], 0.121, 0.113, 0xdac683, 0.22)
  m.box(0.12, 1.373, 0, 0.176, 0.526, 0.317, 0x646973)
  b.glow(0, y + 0.49, 2.4, 2.4, cool, 0.23)
  b.light(0, y + 0.42, 2.44, cool, night ? 64 : 7, 15)
}

export function vendor(b: Block, index: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  const tokyo = b.style.id === 'neon'
  const lacquer = tokyo ? [0xc62737, 0x174ba1, 0xd8d9d9, 0xe04b25][(index + b.index) % 4] : 0xaa2839
  m.box(0, 1.086, 0, 1.154, 1.919, 0.734, lacquer, tokyo ? 0.257 : 0.087)
  if (tokyo) {
    m.front(0, 1.398, 0.378, 1.027, 0.972, 0xffffff, night ? 1.51 : 0.43, districtPanel('machine'))
    for (let j = 0; j < 3; j++) {
      const y = 0.953 + j * 0.318
      m.horizontal(0, y, 0.397, 1.018, 0.055, metal, 0.236)
      m.front(0, y + 0.039, 0.411, 1.006, 0.012, 0x8beafd, night ? 1.51 : 0.32)
    }
    for (const s of [-1, 1]) {
      m.end(s * 0.581, 1.464, 0, s * 0.603, 0.897, 0xffffff, night ? 0.49 : 0.28, districtPanel('poster'))
      m.box(s * 0.298, 0.212, 0.182, 0.215, 0.167, 0.422, iron)
    }
    m.box(-0.14, 0.587, 0.405, 0.701, 0.039, 0.084, iron, 0.15)
    m.front(0.328, 0.682, 0.401, 0.143, 0.036, 0xff8414, 0.838)
    m.front(0.299, 0.61, 0.402, 0.049, 0.043, 0xfedd90, 0.93)
    b.light(0, 1.413, 0.556, 0xa4d9ff, night ? 8 : 1, 5)
  } else m.front(0, 1.42, 0.373, 1.027, 0.982, 0xffffff, night ? 1.08 : 0.29, product(2))
  m.front(0, tokyo ? 1.949 : 1.902, 0.381, 1.043, 0.111, 0xffffff, night ? 1.13 : 0.43, fascia(index))
  m.box(0.33, 0.723, 0.354, 0.203, 0.332, 0.072, iron)
  m.front(0.33, 0.789, 0.396, 0.143, 0.079, 0x64ddeb, 1.7)
  m.front(-0.139, 0.463, 0.381, 0.679, 0.176, 0x181c2d)
  m.front(-0.139, 0.315, 0.382, 0.679, 0.064, 0x373343, 0.029, grille)
  m.box(-0.796, 0.484, 0.166, 0.352, 0.723, 0.359, 0x636477)
  m.front(-0.796, 0.713, 0.353, 0.29, 0.109, 0x252434)
  b.glow(0, 1.54, 0.4, 1.13, 0xa4ddff, 0.054)
}

export function trafficPole(b: Block, side: Side, signal: boolean) {
  const m = b.masonry
  const s = -side
  m.rod([0, 0.12, 0], [0, 6.44, 0], 0.122, 0.08, metal)
  if (signal) {
    // A cantilever places the head over a lane while maintaining 5m
    // vertical clearance. Green faces the uninterrupted through street.
    m.rod([0, 6.36, 0], [0, 6.36, 5.44], 0.062, 0.062, metal)
    m.rod([0, 5.74, 0], [0, 6.33, 2.51], 0.048, 0.048, metal)
    m.box(0, 5.92, 4.76, 0.325, 0.612, 1.55, 0x20232b)
    for (let k = 0; k < 3; k++) {
      const z = 5.217 - k * 0.46
      const green = k === 0
      m.rod([0, 5.919, z], [0.226 * s, 5.919, z], 0.189, 0.19, iron, 0, 10)
      const c = green ? 0x11ffac : k === 1 ? 0x725233 : 0x6a2229
      m.rod([s * 0.221, 5.919, z], [s * 0.256, 5.919, z], 0.159, 0.049, c, green ? 2.1 : 0.12, 12)
      if (green) b.glow(0.301 * s, 5.918, z, 0.964, c, 0.39)
    }
  } else {
    m.rod([0, 6.31, 0], [0, 6.31, 3.129], 0.067, 0.067, metal)
    m.rod([0, 5.1, 0], [0, 5.1, 3.129], 0.039, 0.039, metal)
    m.box(0, 5.702, 2.14, 0.134, 1.664, 2.61, 0x555661)
    m.end(0.073 * s, 5.702, 2.14, s * 2.54, 1.607, 0xffffff, b.style.night ? 0.41 : 0.11, wayfinding)
    for (let i = 0; i < 3; i++) m.box(-0.088 * s, 5.702, 1.13 + i, 0.039, 1.638, 0.058, metal)
  }
  m.rod([0, 2.74, 0], [0, 2.74, 0.611], 0.029, 0.029, slate)
  m.rod([-0.031, 2.74, 0.607], [0.031, 2.74, 0.607], 0.354, 0.354, metal, 0.07, 18)
  m.plate(0.033 * s, 2.74, 0.607, 0.346 * s, 0xffffff, 0.214, traffic)
  m.plate(-0.033 * s, 2.74, 0.607, -0.347 * s, metal, 0.024)
}
const slate = 0x636570

export function wires(b: Block, side: Side) {
  const m = b.at(0, side, 8.73)
  for (const x of [-12, 12]) {
    m.rod([x, 0.132, 0], [x, 9.13, 0], 0.117, 0.084, slate)
    for (let k = 0; k < 2; k++) m.box(x, 8.118 + k * 0.72, 0, 0.111, 0.098, 1.422, iron)
    m.box(x + 0.248, 7.34, 0.03, 0.381, 0.71, 0.47, metal)
  }
  for (let cable = 0; cable < 4; cable++) {
    const depth = ((cable % 2) - 0.5) * 1.09
    let p: P | undefined
    for (let j = 0; j <= 16; j++) {
      const x = j * 3 - 24
      const sink = (0.52 + 0.074 * cable) * Math.pow(Math.cos((Math.PI * x) / 24), 2)
      const q: P = [x, 8.22 + Math.floor(cable / 2) * 0.72 - sink, depth]
      if (p) m.rod(p, q, 0.018, 0.018, 0x201f29, 0, 3)
      p = q
    }
  }
}
