import { buildCruise } from './cruise'
import { capsules, quayside, worldFinancialCenter } from './pudong'
import * as T from 'three'
import { Block, type P } from './geometry'
import { type DistrictStyle } from './style'
import { limestone, oak, officeGlass, trim, type UV } from './atlas'
import { curtainWall } from './facades'

const ivory = 0xd2ccb9,
  warm = 0xffbc65,
  metal = 0x505161,
  pink = 0xf8498c,
  blue = 0x4fe0ff
const waterLevel = -0.56

function pearl(b: Block, x: number) {
  b.at(x, -1, 56)
  const {
    masonry: m,
    style: { night },
  } = b
  const detailed = b.style.id === 'city'
  const led = night ? (detailed ? 2.04 : 1.27) : 0.072
  if (detailed) capsules(b)
  function column(x: number, z: number, a: number, h: number, r: number, color: number, power = 0, n = 12) {
    m.rod([x, a, z], [x, a + h, z], r, r, color, power, n)
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3
    const dx = Math.cos(a),
      dz = Math.sin(a)
    column(dx * 0.48, dz * 0.48, 0, 16, 0.211, ivory, 0.143)
    column(dx * 0.692, dz * 0.692, 0, 16, 0.057, blue, led * 0.98)
    m.rod([dx * 2.75, 0, dz * 2.75], [dx * 0.47, 5, dz * 0.47], 0.257, 0.19, ivory, 0.28)
    m.rod([dx * 2.89, 0.03, dz * 2.89], [dx * 0.68, 5, dz * 0.68], 0.051, 0.036, pink, led)
  }
  for (const [y, r] of [
    [5.39, 2.22],
    [15.28, 1.62],
    [19.62, 0.514],
  ]) {
    for (let k = 0; k < 12; k++) {
      const a = -Math.PI * 0.5 + (k * Math.PI) / 12
      const t = a + Math.PI / 12
      const glass = k === 5 || k === 6
      m.rod(
        [0, y + Math.sin(a) * r, 0],
        [0, y + Math.sin(t) * r, 0],
        r * Math.cos(a),
        r * Math.cos(t),
        glass
          ? 0x4669b7
          : detailed
            ? k % 2 === 0
              ? 0xdc206a
              : 0xb32b8c
            : k % 2 === 0
              ? 0x932c72
              : 0xbb3c84,
        glass ? 0.35 : led * 0.69,
        24,
      )
    }
    // Stainless triangular lattice and translucent observation decks.
    for (let row = 0; row < 6; row++) {
      const p = -Math.PI * 0.5 + (row * Math.PI) / 6,
        q = p + Math.PI / 6
      for (let l = 0; l < 16; l++) {
        const u = ((l + row * 0.5) * Math.PI) / 8
        const a: P = [
          Math.cos(p) * Math.cos(u) * r * 1.014,
          y + Math.sin(p) * r,
          Math.cos(p) * Math.sin(u) * r * 1.014,
        ]
        for (const sign of [-1, 1]) {
          const v = u + (sign * Math.PI) / 16
          const d: P = [
            Math.cos(q) * Math.cos(v) * r * 1.014,
            y + Math.sin(q) * r,
            Math.cos(q) * Math.sin(v) * r * 1.014,
          ]
          m.rod(a, d, 0.012, 0.012, 0xffdbe6, led * 0.74, 3)
        }
      }
    }
    for (const k of [-1, 1]) {
      column(0, 0, y + r * 0.187 * k, 0.063, r * 1.007, detailed ? 0xffe0d1 : blue, led, 24)
      column(0, 0, y + r * 0.066 * k, 0.042, r * 1.013, 0x9cc9ff, led * 0.97, 24)
    }
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9
      column(Math.cos(a) * r, Math.sin(a) * r, y - 0.23, 0.41, 0.037, 0xfff7df, led * 0.72, 4)
    }
  }
  column(0, 0, 16.5, 3.18, 0.174, ivory, 0.24)
  for (let j = 0; j < 8; j++)
    column(0, 0, 19.95 + 0.344 * j, 0.352, 0.117 - 0.01 * j, j % 2 === 1 ? 0xe64040 : ivory, led * 0.65)
  column(0, 0, 22.67, 1.11, 0.027, ivory)
  m.box(0, 23.77, 0, 0.138, 0.12, 0.13, 0xff271b, led * 2)
}

function steppedTower(b: Block, x: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  b.at(x, -1, 66)
  const detail = b.style.id === 'city',
    scale = detail ? 0.813 : 1
  for (let i = 0; i < 9; i++) {
    const w = 5.33 - i * 0.52
    const y = (i === 0 ? 0 : 11 + (i - 1) * 1.62) * scale,
      h = (i === 0 ? 11 : 1.62) * scale
    curtainWall(b, w, y, h, w * 0.5, w, true, 0xffe3ba, 0.138)
    m.box(0, y + h, 0, w + 0.21, 0.148, w + 0.21, warm, night ? (detail ? 1.889 : 1.1) : 0.048)
    for (const s of [-1, 1]) {
      if (detail) {
        const a = w * 0.5 + 0.074
        m.end(s * a, y + h * 0.5, 0, s * 0.113, h, warm, night ? 1.368 : 0.1)
        for (const z of [-1, 1])
          m.rod([s * a, y, z * a], [s * a, y + h, z * a], 0.077, 0.073, 0xffffdf, night ? 1.467 : 0.21, 4)
        m.end(s * a, y + h * 0.817, 0, s * w, 0.061, ivory, night ? 1.199 : 0.15)
        if (s === 1) m.front(0, y + h * 0.817, a, w, 0.061, ivory, night ? 1.199 : 0.15)
      }
      m.box(s * w * 0.428, y + h * 0.5, 0, 0.1, h, w + 0.26, ivory, 0.13)
      m.front(s * w * 0.428, y + h * 0.5, w * 0.5 + 0.139, 0.058, h, warm, night ? 0.819 : 0.03)
    }
  }
  m.rod([0, 24 * scale, 0], [0, 26.7 * scale, 0], 0.18, 0.035, ivory, detail && night ? 1.369 : 0.54)
  if (detail) {
    m.rod([0, 19.45, 0], [0, 20.74, 0], 0.641, 0.221, 0xfbbd5c, night ? 1.26 : 0.186, 8)
    m.box(0, 26.7 * scale, 0, 0.139, 0.139, 0.139, 0xff2d21, night ? 2.853 : 0.272)
  }
}
// Loft successive horizontal rings with a changing angle. The skin and
// its vertical ribs follow the same twist instead of using a painted helix.
function twistingTower(b: Block, x: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  b.at(x, -1, 69)
  const detail = b.style.id === 'city'
  function section(y: number, j: number): P {
    const a = (j * Math.PI) / 9 + y * 0.061
    const radius = (4.28 - y * 0.076) * (1 + 0.169 * Math.sin(a * 3 - y * 0.183))
    return [radius * Math.cos(a), y, -radius * Math.sin(a)]
  }
  const [u, v, right, top] = officeGlass(54, 60, 22081)
  const du = (right - u) / 18,
    dv = (top - v) / 12
  for (let floor = 0; floor < 12; floor++) {
    const y = floor * 2.55,
      h = y + 2.55
    for (let j = 0; j < 18; j++) {
      const a = section(y, j),
        d = section(h, j)
      const uv: UV = [u + j * du, v + floor * dv, u + (j + 1) * du, v + (floor + 1) * dv]
      m.quad(a, section(y, j + 1), section(h, j + 1), d, 0xc6e1ff, night ? 0.94 : 0.14, uv)
      if (j % 3 === 0) m.rod(a, d, 0.057, 0.058, blue, night ? (detail ? 1.148 : 0.69) : 0.06, 4)
      if (detail && j % 6 === 2) {
        m.rod(a, d, 0.116, 0.113, 0x52baff, night ? 2.25 : 0.107, 4)
        m.rod(section(y, j + 1), section(h, j + 1), 0.062, 0.059, 0xf4ffff, night ? 1.59 : 0.193, 4)
      }
      if (detail && floor === 11) {
        const edge = section(h, j + 1)
        const roof = (i: number): P => {
          const [x, , z] = section(h, i)
          return [x * 0.968, h + 0.656 + 0.418 * Math.cos((i * Math.PI) / 9), z * 0.968]
        }
        m.quad(d, edge, roof(j + 1), roof(j), 0x566b8f, 0.37)
        m.rod(roof(j), roof(j + 1), 0.109, 0.109, 0x94f7ff, night ? 2.273 : 0.227, 4)
        m.quad(roof(j), roof(j + 1), [0, h + 0.481, 0], [0, h + 0.481, 0], metal, 0.17)
        if (j % 2 === 0) m.rod(d, roof(j), 0.067, 0.057, 0xb3deed, night ? 1.5 : 0.1, 4)
      }
      if (floor === 11 || floor % 2 === 1)
        m.rod(d, section(h, j + 1), 0.042, 0.042, blue, night ? (detail ? 1.368 : 0.81) : 0.066, 4)
    }
  }
}

function financeTower(b: Block, x: number) {
  b.at(x, -1, 67)
  const {
    masonry: m,
    style: { night },
  } = b
  const led = night ? 1.04 : 0.15
  curtainWall(b, 4.89, 0, 18, 1.62, 3.27, true, 0x91c6f5, 0.186)
  for (const s of [-1, 1]) {
    m.box(s * 2.4, 11.1, 0, 0.19, 22.2, 3.29, metal)
    m.front(s * 2.4, 11.1, 1.66, 0.091, 22.2, blue, led)
    m.rod([s * 1.18, 18, 1.64], [s * 2.31, 21.88, 1.64], 0.107, 0.107, blue, led, 4)
  }
  m.box(0, 22, 0, 5.03, 0.51, 3.32, metal)
  m.front(0, 22.24, 1.669, 4.95, 0.11, blue, led)
}

// Commercial towers on three staggered riverfronts. Keep the street-side
// model scale with the existing Shanghai landmarks, including the mirror.
function skyline(b: Block) {
  const {
    masonry: m,
    r,
    style: { night },
  } = b
  const tones = [0xb6dbff, 0xffd7a4, 0x91bafa, 0xb9c8f8, 0xf7c3a0, 0xa6d9ed]
  const detail = b.style.id === 'city'
  const led = night ? (detail ? 1.337 : 0.9) : 0.08
  const beacon = night ? 1.7 : 0.1
  let lastSpire = -Infinity
  for (let i = -23; i <= 23; i++) {
    const x = i * 7.4 + 0.8 + (r() - 0.5) * 1.07
    b.at(x, -1, 75.8 + r() * 8.5)
    const w = 4.18 + r() * 2.05,
      h = (0.45 + r() * 1.04) * (Math.abs(x) < 70 ? 13 : 9)
    const d = 4.2 + r() * 3.3
    const kind = Math.floor(r() * 8)
    const tint = tones[Math.floor(r() * tones.length)]
    const scale = 0.136 + 0.036 * r()
    const inset = kind === 1 ? 0.69 : kind === 4 ? 0.42 : 0
    const eave = inset ? h * 0.79 : h
    const glass = kind === 0 || kind === 4 ? 0xcce8ff : kind === 6 ? 0xa4c1ed : tint
    curtainWall(b, w, 0, eave, 0, d, kind !== 3, glass, scale)
    if (kind === 0) {
      // Structural diagrid on a few of the taller facades.
      const tiers = Math.ceil(eave / (w * 0.91))
      for (let j = 0; j < tiers; j++) {
        const right = w * 0.493
        const y = (j * eave) / tiers,
          t = y + eave / tiers
        for (const s of [-1, 1])
          m.rod([right * s, y, 0.12], [-right * s, t, 0.12], 0.025, 0.025, tint, led * 0.71, 3)
      }
    } else if (kind === 2 || kind === 6) {
      const n = kind === 2 ? 5 : 2
      for (let j = 0; j < n; j++) {
        const dx = w * 0.955 * (j / (n - 1) - 0.5)
        m.box(dx, eave * 0.5, 0.045, 0.078, eave, 0.125, metal, 0, false)
        m.front(dx, eave * 0.5, 0.118, 0.041, eave - 0.17, tint, led * (kind === 2 ? 0.45 : 0.76))
      }
    } else if (kind === 7) {
      for (let j = 1; j < 4; j++) m.front(0, (j * eave) / 4, 0.09, w, 0.071, tint, led * 0.61)
    }
    if (inset) {
      m.box(0, eave, -d * 0.5, w + 0.083, 0.173, d + 0.16, metal, 0.11)
      m.front(0, eave + 0.061, 0.093, w, 0.08, tint, led * 0.68)
      curtainWall(b, w - 2 * inset, eave, h - eave, -inset, d - 2 * inset, true, glass, scale)
    }
    if (detail) {
      // Continue the strip around the return seen from the promenade.
      const side = x < -34 ? 1 : -1
      const xx = side * (w * 0.5 + 0.044)
      m.end(xx, eave, -d * 0.5, side * d, 0.098, tint, led * 0.944)
      if (i % 4 !== 0) {
        m.end(xx, eave * 0.505, -0.087, side * 0.131, eave * 0.967, tint, led * 0.867)
        m.front(side * w * 0.484, eave * 0.505, 0.065, 0.099, eave * 0.967, tint, led * 0.828)
      }
      if (kind === 2 || kind === 5) {
        const color = i % 2 === 0 ? 0x2e9bfc : 0xff9b54
        m.end(xx, eave * 0.887, -d * 0.5, side * d, 0.43, color, led * 0.888)
        m.front(0, eave * 0.887, 0.128, w, 0.43, color, led * 0.72)
      }
    }
    const width = w - 2 * inset
    m.box(0, h, -d * 0.5, width + 0.03, 0.111, d - 2 * inset + 0.1, metal, 0.11)
    m.front(0, h, -inset + 0.06, width, 0.072, tint, led)
    const crown = 0.27 + r() * 0.83
    const topWidth = width * (0.47 + r() * 0.28)
    m.box(0, h + crown * 0.5, -d * 0.5, topWidth, crown, (d - 2 * inset) * 0.71, 0x364357, 0.11)
    const spire = kind === 3 && i - lastSpire > 4
    if (spire) {
      lastSpire = i
      m.rod(
        [0, h + crown, -d * 0.5],
        [0, h + crown + 2, -d * 0.5],
        topWidth * 0.47,
        0.19,
        0x7184ab,
        0.26,
        8,
      )
    } else if (kind !== 1) {
      const y = h + crown - 0.065,
        z = -d * 0.5 + (d - 2 * inset) * 0.355 + 0.012
      m.front(0, y, z, topWidth, 0.066, tint, led * 0.75)
      if (kind === 5 || kind === 4)
        m.front(0, h + crown * 0.45, z, topWidth, crown * 0.66, tint, led * 0.63, trim)
    }
    if (kind === 3 || kind === 6 || kind === 1) {
      const tip = h + crown + (spire ? 3.13 : 1.46)
      m.rod([0, h + crown, -d * 0.5], [0, tip, -d * 0.5], 0.055, 0.021, metal, 0.12, 4)
      m.box(0, tip, -d * 0.5, 0.085, 0.1, 0.085, 0xff3930, beacon)
    }
    b.at(x + 3.4, -1, 93 + r() * 9)
    const rear = 6.6 + r() * 14.81
    curtainWall(b, 5.34 + r() * 0.933, 0, rear, 0, 5.47, false, 0x9ebce5, 0.17)
    // Low galleries and riverside terraces. Wall lights turn the corners
    // of these buildings, leaving pools of darkness between them.
    b.at(x, -1, 51 + r() * 2.71)
    const podium = 1 + r() * 2.25
    curtainWall(b, w, 0, podium, 0, 4.4, true, kind % 3 === 0 ? 0xafd1e4 : 0xffdbab, 0.136)
    m.box(0, podium, -2.2, w + 0.09, 0.064, 4.52, warm, led * 0.81)
    if (kind === 1 || kind === 4 || kind === 7) {
      const roof = 0.39 + r() * 0.32
      m.box(0, podium + roof * 0.5, -2.4, w * 0.72, roof, 3.15, metal)
      m.front(0, podium + roof, -0.801, w * 0.72, 0.065, warm, led)
    } else if (kind === 5 || kind === 0) {
      for (let j = -2; j <= 2; j++)
        m.front(w * j * 0.21, podium * 0.5, 0.068, 0.06, podium, ivory, led * 0.63)
    }
    // Use one straight quay instead of intersecting strips at unrelated
    // depths. Cap the top so a high-angle camera cannot see through land.
    b.at(7.4 * i + 0.8, -1, 50.2)
    m.front(0, -0.27, 0, 7.4, 0.616, metal)
    m.horizontal(0, 0.038, -29, 7.4, 58, metal)
    m.front(0, 0.07, 0.019, 7.4, 0.081, warm, night ? 1.48 : 0.022)
    for (let l = -3; l <= 3; l++) m.front(l, 0.21, 0.047, 0.06, 0.21, warm, night ? 1.37 : 0.18)
  }
  pearl(b, 32.7)
  steppedTower(b, detail ? 46.84 : 49.5)
  twistingTower(b, detail ? 69.3 : 62.2)
  if (detail) {
    worldFinancialCenter(b, 56.6)
    quayside(b)
  } else financeTower(b, 55.79)
}

export function promenade(b: Block) {
  const m = b.at(0, -1, 12.84)
  const daytimeWalk = b.style.id === 'bund',
    rail = daytimeWalk ? 0xe1dfd3 : metal
  // Recessed lights under the stone handrail illuminate the vertical bars.
  m.box(0, -0.181, 0, 48, 0.82, 0.515, 0x99918a)
  m.front(0, 0.043, 0.261, 48, 0.32, 0xc4b8ab, 0.091, limestone)
  for (let i = 0; i < 12; i++) {
    const x = -22 + i * 4
    m.box(x - 1.786, 0.69, 0, 0.319, 1.106, 0.313, ivory, 0.182)
    m.box(x - 1.786, 1.24, 0, 0.409, 0.099, 0.397, ivory, 0.11)
    m.front(x - 1.786, 0.658, 0.161, 0.256, 0.984, 0x9f9586, 0.05, limestone)
    m.front(x - 1.786, 0.731, 0.168, 0.178, 0.714, 0x635e5b, 0.058)
    m.front(x - 1.786, 0.731, 0.171, 0.137, 0.674, 0xb9b3a4, 0.09, limestone)
    m.front(x - 1.786, 1.112, 0.165, 0.258, 0.024, warm, b.style.night ? 0.77 : 0.064)
    for (let j = 0; j < 13; j++)
      m.front(x - 1.53 + j * 0.283, 0.7, 0.032, daytimeWalk ? 0.051 : 0.034, 0.69, rail, 0.155)
    for (const y of [0.336, 1.074]) m.box(x + 0.201, y, 0, 4, 0.063, 0.102, rail, 0.147)
    m.front(x + 0.201, 1.033, 0.053, 3.81, 0.023, warm, b.style.night ? 1.31 : 0.044)
  }
  for (let i = 0; i < 2; i++) {
    const x = -17 + i * 27
    for (const s of [-1, 1]) {
      m.box(x + s * 0.77, 0.323, 1.51, 0.109, 0.39, 0.718, metal)
      m.box(x + s * 0.77, 0.72, 1.288, 0.089, 0.719, 0.083, metal)
    }
    for (let j = 0; j < 4; j++) {
      m.box(x, 0.538, 1.342 + j * 0.147, 2.147, 0.072, 0.131, 0xa16037)
      m.front(x, 0.695 + j * 0.124, 1.339, 2.147, 0.102, 0xffead0, 0.074, oak)
    }
  }
}

function vessel(b: Block) {
  const m = b.at(0, -1, 0)
  const led = b.style.night ? 1.35 : 0.19
  m.box(0, 0.184, 0, 7.833, 0.436, 1.716, metal, 0.146)
  m.box(0, 0.431, 0, 7.698, 0.121, 1.729, ivory, 0.52)
  m.box(0.11, 0.834, 0, 6.18, 0.719, 1.579, ivory, 0.31)
  m.front(0.11, 0.862, 0.797, 5.914, 0.493, 0xffc170, led, trim)
  for (let i = -4; i < 5; i++) m.front(i * 0.629 + 0.125, 0.854, 0.811, 0.059, 0.531, ivory, 0.136)
  m.box(0.11, 1.221, 0, 6.602, 0.082, 1.738, warm, led)
  m.box(-1.26, 1.441, 0, 1.544, 0.427, 1.182, ivory, 0.151)
  m.front(-1.26, 1.496, 0.596, 1.447, 0.176, 0x77ceef, 0.41)
  for (const s of [-1, 1]) {
    m.rod([s * 3.68, 0.426, 0.833], [s * 4.436, 0.88, 0.833], 0.056, 0.06, ivory, 0.179, 4)
    m.rod([s * 3.68, 0.426, -0.833], [s * 4.436, 0.88, -0.833], 0.056, 0.06, ivory, 0.179, 4)
    m.quad(
      [s * 3.13, 0.06, 0.827],
      [s * 3.94, 0.06, 0.827],
      [s * 4.426, 0.72, 0.827],
      [s * 3.13, 0.72, 0.827],
      metal,
      0.126,
    )
    m.box(s * 3.77, 0.792, 0, 1.305, 0.118, 1.735, ivory, 0.31)
    for (let i = 0; i < 8; i++)
      m.box(s * (2.8 + i * 0.196), 0.994, 0.832, 0.023, 0.371, 0.029, ivory, 0.082)
    m.box(s * 3.612, 1.199, 0.83, 1.72, 0.029, 0.03, ivory, 0.179)
  }
  m.rod([0.83, 1.23, 0], [0.83, 2.33, 0], 0.042, 0.022, ivory, 0.23)
  m.box(0.83, 2.35, 0, 0.088, 0.07, 0.074, 0xff3c18, 1.59)
}

const riverGlints = `
        // A Kelvin-like pair of widening bow crests in the vessel's frame.
        // Fade at a pixel footprint to keep the fine ripples off the horizon.
        vec2 q=p-vec2(trafficX,-16.21);
        float layer = max(0.,q.x-4.);
        float wake = 1. - smoothstep(.0, .53 + layer*.047, abs(abs(q.y)-1.28-layer*.26));
        wake *= smoothstep(-8.,3.,q.x) * (1.-smoothstep(7.,24.,q.x));
        float crossWave = sin(q.x*5.23+q.y*13.4+1.83*wave+time*6.4);
        float soft=1.-smoothstep(.064,.259,fwidth(q.y));
        float shine = soft*(.21+.79*max(0.,crossWave));
        tone+=vec3(.214,.406,.592)*wake*shine*(1.-.53*dark);
        // Short, broken streaks reflect the hull lighting. The entire cabin
        // and skyline mirrors are real meshes seen through this water plane.
        float trail = smoothstep(0.,4.,-q.y)*(1.-smoothstep(4.,13.,-q.y));
        float line = exp(-.014*q.x*q.x)*trail*shine;
        tone+=mix(vec3(.026,.119,.189),vec3(.32,.14,.024),.5+.5*wave)*line*dark;
        tone+=vec3(.017,.031,.051)*max(0.,.6-.16*wave)*dark;
`

function surface(night: boolean, cruise: boolean) {
  // A projected reflection of the actual mesh lies below the river plane.
  // Two crossing wave trains break up the light on the translucent surface.
  return new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: { time: { value: 0 }, trafficX: { value: 0 }, dark: { value: night ? 1 : 0 } },
    vertexShader: `
      varying vec2 vWater;
      void main(){
        vWater=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vWater;
      uniform float time;
      uniform float dark;
      uniform float trafficX;
      void main(){
        vec2 p=vWater;
        float wave=sin(3.*p.y+0.7*p.x+time);
        wave+=.48*sin(9.1*p.y-1.7*p.x+time*1.37);
        wave+=.28*sin(11.28*p.y-4.3*p.x-time*1.8);
        float fine=sin(35.7*p.y + 4.9*p.x - 2.7*time + 3.1*wave);
        float crest=pow(max(0.,wave*.521+.19*fine),5.);
        vec3 tone=mix(vec3(.111,.209,.251),vec3(.006,.011,.033),dark);
        tone+=vec3(.31,.46,.66)*crest*(1.-.76*dark);
        ${cruise ? riverGlints : ''}
        gl_FragColor=vec4(tone,clamp(.73+.25*wave+.21*crest+.158*fine,.28,.996));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export function buildRiver(style: DistrictStyle, seed: number, material: T.Material) {
  const land = new Block(style, 0, seed + 410)
  skyline(land)
  land.group.name = 'Huangpu · opposite bank'
  const city = land.masonry.mesh(land.group, material, 'Financial district')!
  city.position.set(style.id === 'bund' ? 5.8 : 34.7, 0, -43.4)
  city.updateMatrix()
  const mirror = new T.Mesh(city.geometry, material)
  mirror.scale.y = -1
  mirror.position.copy(city.position)
  mirror.position.y = waterLevel * 2
  mirror.name = 'River · reflected skyline'
  land.group.add(mirror)
  const cruise = style.id === 'city' ? buildCruise(style, seed, material, waterLevel) : null
  if (cruise) land.group.add(cruise.group)
  const water = surface(style.night, !!cruise)
  const plane = new T.Mesh(new T.PlaneGeometry(454, 84.46), water)
  plane.name = 'Huangpu · water'
  plane.rotation.x = -Math.PI * 0.5
  plane.position.set(0, waterLevel, -55.06)
  land.group.add(plane)
  const boat = new Block(style, 0, seed)
  vessel(boat)
  boat.masonry.mesh(boat.group, material, 'Passenger ferry')
  land.group.add(boat.group)
  function update(seconds: number) {
    water.uniforms.time.value = seconds
    if (cruise) water.uniforms.trafficX.value = cruise.update(seconds)
    boat.group.position.set(
      cruise ? ((seconds * 2.677 + 140) % 368) - 184 : 35 - (((seconds * 3.4 + 101) % 268) - 101),
      waterLevel + 0.029 * Math.sin(seconds * 1.1),
      cruise ? -57 : -37,
    )
    boat.group.rotation.x = 0.013 * Math.sin(seconds * 1.3)
  }
  update(0)
  return { group: land.group, update, dispose: () => water.dispose() }
}
