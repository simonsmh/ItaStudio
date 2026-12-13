import type { Batch } from '../city/geometry'
import {
  aluminium,
  badge,
  feature,
  fins,
  floor,
  ink,
  mesh,
  motif,
  panel,
  sign,
  slab,
  steel,
  teams,
  wash,
} from './atlas'
import { Bay, columnGuard, cone, hoop, lip, pearl, platform, signBox, tube } from './builder'

const red = 0xe5342b,
  gold = 0xffbc27,
  graphite = 0x232933,
  ice = 0xd1eaff
const rubber = 0x161b21,
  apron = 0xaab0b7
function stack(m: Batch, x: number, z: number, count: number, c: number) {
  // Stacked slicks. Compound colour is visible on the shoulder and end face.
  for (let k = 0; k < count; k++) {
    const y = k * 0.318 + 0.047,
      dx = x + Math.sin(k * 10.61) * 0.022
    m.rod([dx, y, z], [dx, y + 0.273, z], 0.348, 0.348, rubber, 0.031, 14)
    m.rod([dx, y + 0.273, z], [dx, y + 0.313, z], 0.348, 0.314, 0x333639, 0.035, 14)
    if (k === count - 1) {
      platform(m, dx, y + 0.312, z, 0.313, 0.003, c, 14, 0.102)
      platform(m, dx, y + 0.317, z, 0.282, 0.003, rubber, 14, 0.012)
      platform(m, dx, y + 0.321, z, 0.177, 0.004, ink, 12, 0.012)
    }
  }
}
function equipment(b: Bay, x: number, z: number, c: number) {
  const m = b.solid
  m.box(x, 0.216, z, 2.754, 0.115, 0.931, ink)
  for (const d of [-1, 1]) {
    m.box(x + d * 1.224, 0.128, z, 0.129, 0.24, 0.682, graphite)
    m.box(x + d * 1.269, 0.689, z, 0.064, 1.102, 0.654, aluminium)
  }
  for (let k = -1; k <= 1; k++) {
    const u = x + k * 0.818
    hoop(m, u, 0.68, z, 0.401, 0.142, 0.352, rubber, 0.04, 16)
    hoop(m, u, 0.68, z + 0.178, 0.374, 0.023, 0.008, c, 0.185, 16)
    hoop(m, u, 0.68, z + 0.074, 0.254, 0.029, 0.238, steel, 0.123, 12)
  }
  m.box(x, 0.502, z + 0.276, 2.587, 0.061, 0.073, steel)
  m.box(x, 1.262, z - 0.269, 2.605, 0.073, 0.069, aluminium)
}
function cabinet(m: Batch, x: number, z: number, c: number) {
  m.box(x, 0.139, z, 1.485, 0.187, 0.661, ink)
  m.box(x, 0.661, z, 1.626, 0.992, 0.736, c, 0.15)
  m.box(x, 1.171, z, 1.711, 0.062, 0.786, steel, 0.129)
  m.front(x, 0.69, z + 0.376, 1.4, 0.851, graphite, 0.046)
  for (let k = 0; k < 5; k++) m.front(x, 1.041 - k * 0.157, z + 0.384, 1.39, 0.024, aluminium, 0.265)
  m.box(x, 1.413, z - 0.011, 0.104, 0.445, 0.076, ink)
  m.box(x, 1.611, z - 0.04, 0.782, 0.517, 0.055, ink)
  m.front(x, 1.611, z - 0.003, 0.725, 0.432, pearl, 0.953, feature)
}

function box(b: Bay, j: number) {
  const n = b.index * 3 + 2 - j,
    team = n % 8,
    c = teams[team],
    open = n % 5 !== 3
  const m = b.at((j - 1) * 16, -1, 10.916)
  // Continuous apron. The service markings continue to the painted lane border.
  for (let i = 0; i < 3; i++) m.horizontal(0, 0.023, 2.31 - i * 4.368, 16, 4.368, apron, 0.042, floor)
  m.horizontal(0, 0.031, 3.748, 15.986, 0.169, c, 0.105)
  m.horizontal(0, 0.032, 4.225, 16, 0.232, graphite, 0.08, mesh)
  for (const d of [-1, 1]) {
    m.horizontal(d * 4.211, 0.033, 2.192, 0.137, 4.357, pearl, 0.166)
    for (let k = 0; k < 6; k++)
      m.horizontal(d * (6.183 + k * 0.263), 0.034, 3.978, 0.117, 0.351, gold, 0.149)
    m.box(d * 7.533, 2.336, -3.77, 0.931, 4.669, 8.609, 0x62707b, 0.068)
    m.box(d * 7.533, 1.832, 0.511, 0.924, 3.638, 0.187, 0xd6d7d9, 0.173)
    m.front(d * 7.533, 1.578, 0.616, 0.719, 0.835, pearl, 0.58, d === 1 ? badge(11) : badge(15))
    m.box(d * 6.871, 2.258, 0.162, 0.218, 4.53, 0.087, c, 0.192)
    m.box(d * 6.638, 2.013, 0.202, 0.078, 3.969, 0.112, ice, b.night ? 2.49 : 0.79)
    columnGuard(m, d * 7.18, 1.155, gold)
    b.glazing.front(d * 4.481, 6.723, 1.317, 6.493, 2.493, 0x7da5c1)
  }
  // Each garage has its own sign, lit door transom and number.
  m.box(0, 4.743, -3.235, 16, 0.382, 9.075, steel, 0.07)
  m.front(0, 4.82, 1.322, 16, 0.982, 0xcbd4dc, 0.192, panel)
  m.front(0, 4.365, 1.34, 16, 0.109, c, 0.39)
  signBox(m, -3.62, 4.874, 1.398, 5.911, 0.953, sign(8 + team), b.night ? 1.688 : 0.741)
  m.front(3.396, 4.838, 1.34, 1.823, 1.013, ink, 0.218)
  b.number(3.396, 4.846, 1.348, n + 1, 0.97, b.night ? 1.133 : 0.46)
  for (let k = 0; k < 5; k++) m.front(4.584 + 0.308 * k, 4.794, 1.35, 0.141, 0.617, c, 0.316)
  m.front(1.164, 4.823, 1.347, 2.176, 0.551, pearl, 0.486, sign(open ? 3 : 4))
  for (const d of [-1, 1]) {
    m.box(d * 3.426, 4.178, 0.486, 6.586, 0.123, 0.371, graphite)
    m.horizontal(d * 3.426, 4.106, 0.487, 6.412, -0.346, ice, b.night ? 4.562 : 1.699)
    m.front(d * 3.426, 4.177, 0.676, 6.414, 0.068, ice, b.night ? 2.462 : 0.792)
  }
  m.front(0, 2.425, -7.752, 15.19, 4.792, 0xb9c2cf, 0.351, wash)
  m.front(0, 1.981, -7.716, 15.17, 0.421, c, 0.29)
  m.front(0, 1.196, -7.712, 15.17, 2.006, graphite, 0.235, panel)
  m.front(-0.315, 2.865, -7.701, 5.977, 1.257, pearl, 1.204, sign(8 + team))
  // Mechanical bays include suspended air hoses, roller shutters and trolleys.
  const shut = open ? 0.417 : 4.064
  m.front(0, 4.105 - shut * 0.5, 0.081, 13.373, shut, 0x7b8794, 0.158, fins)
  m.box(0, 4.098 - shut, 0.109, 13.35, 0.108, 0.183, steel, 0.106)
  if (open) {
    for (const d of [-1, 1]) {
      m.box(d * 3.262, 0.967, -6.994, 5.906, 1.839, 1.14, 0x363e45, 0.125)
      for (let k = 0; k < 6; k++)
        m.front(d * (0.912 + k * 0.923), 1.084, -6.413, 0.895, 1.449, c, 0.235, panel)
      m.box(d * 3.127, 4.481, -3.112, 5.436, 0.06, 0.72, ice, 2.956)
    }
    m.box(-3.155, 3.155, -1.821, 0.096, 1.344, 0.118, aluminium)
    m.box(-3.155, 2.662, -0.152, 0.14, 0.138, 3.892, c, 0.145)
    tube(
      m,
      [
        [-3.155, 2.645, -1.26],
        [-3.144, 2.298, -0.644],
        [-3.151, 2.293, 0.996],
        [-3.16, 2.594, 1.567],
        [-3.12, 1.492, 1.628],
        [-3.043, 1.389, 1.645],
      ],
      0.026,
      gold,
      0.148,
    )
    m.box(-3.057, 1.371, 1.655, 0.253, 0.144, 0.149, graphite)
    cabinet(m, 3.393, 0.209, c)
    equipment(b, -4.78, 0.926, n % 2 ? gold : pearl)
    for (let i = 0; i < 3; i++)
      stack(m, 4.054 + i * 0.791, 1.771, 2 + ((i + team) % 2), i === 1 ? red : gold)
    signBox(m, 5.797, 2.467, -0.144, 1.494, 0.422, sign(4), 0.9)
    for (const u of [5.26, 6.332])
      m.rod([u, 2.688, -0.144], [u, 4.552, -0.144], 0.012, 0.012, steel, 0.17, 4)
    b.light(0, 3.509, -1.77, ice, b.night ? 43 : 13, 13)
  } else {
    b.number(0, 2.377, 0.097, n + 1, 1.938, 0.273)
    m.front(0, 0.842, 0.11, 13.284, 0.218, c, 0.194)
    stack(m, -4.925, 0.926, 3, gold)
    cabinet(m, 5.431, 0.981, c)
  }
  cone(m, -6.445, 2.165)
  cone(m, -5.849, 2.165)
  // Elevated team hospitality suites, finned roofline, safety balustrade.
  m.front(0, 6.747, -2.543, 16, 3.294, 0x738397, b.night ? 0.818 : 0.236, wash)
  m.front(0, 6.738, -2.492, 6.15, 1.254, pearl, 0.917, sign(team === 1 ? 1 : 7))
  m.box(0, 5.556, 0.435, 16, 0.453, 2.367, graphite, 0.128)
  m.box(0, 8.072, -1.851, 16, 0.268, 7.622, 0xc1c8cc, 0.12)
  m.front(0, 8.011, 1.979, 16, 0.541, 0xe4eaed, 0.131, panel)
  for (let i = 0; i < 10; i++) m.box(-7.962 + i * 1.6, 6.784, 1.328, 0.072, 2.384, 0.126, graphite, 0.11)
  for (const z of [-0.965, 0.817]) m.horizontal(0, 7.915, z, 14.63, -0.139, 0xffe0b4, b.night ? 2.68 : 1.03)
  m.box(0, 5.715, 1.633, 16, 0.053, 0.077, aluminium, 0.222)
  m.box(0, 6.156, 1.633, 16, 0.059, 0.077, aluminium, 0.222)
  for (let k = -3; k <= 3; k++) m.box(k * 2.124, 5.734, 1.633, 0.043, 0.86, 0.049, aluminium, 0.163)
  // Extending work light and lane alignment stem.
  m.box(5.77, 4.169, 2.146, 0.153, 0.223, 3.979, graphite, 0.076)
  m.box(5.77, 4.069, 4.138, 1.872, 0.234, 0.368, steel, 0.137)
  m.horizontal(5.77, 3.94, 4.138, 1.736, -0.319, ice, 3.794)
  b.led(5.77, 3.91, 4.138, 1.672, ice, 0.218)
  b.light(5.77, 3.865, 4.297, ice, b.night ? 52 : 14, 12)
  b.light(-4.72, 3.282, 2.478, c, b.night ? 22 : 6, 10)
}

function stands(b: Bay) {
  const m = b.at(0, 1, 7.626)
  m.horizontal(0, 0.024, -7.29, 48, 17.075, 0x676f71, 0.018, floor)
  m.horizontal(0, 0.038, -2.542, 48, 0.192, pearl, 0.121)
  m.horizontal(0, 0.038, -13.566, 48, 0.192, pearl, 0.121)
  m.box(0, 0.474, 0, 48, 0.936, 0.594, 0x9ba4af, 0.07)
  m.box(0, 0.942, 0, 48, 0.08, 0.641, aluminium, 0.132)
  m.box(0, 0.731, -14.228, 48, 1.401, 0.544, 0x9099a3, 0.06)
  for (let j = 0; j < 12; j++) {
    const x = -22 + j * 4
    m.front(x, 0.487, 0.305, 3.962, 0.735, j % 3 === 1 ? pearl : red, 0.168)
    m.front(x, 0.673, -13.941, 3.935, 1.214, pearl, 0.381, sign(8 + ((j + b.index) % 8)))
    m.box(x, 1.781, 0, 0.065, 1.729, 0.069, steel)
    m.rod([x, 2.608, 0], [x, 3.129, 0.36], 0.031, 0.031, steel, 0.149, 4)
  }
  for (let j = 0; j < 6; j++) m.box(0, 1.161 + j * 0.281, 0, 48, 0.012, 0.013, steel, 0.121)
  m.box(0, 3.131, 0.36, 48, 0.021, 0.023, aluminium, 0.121)
  // A vaulted grandstand is visible beyond the separate racing surface.
  for (let j = 0; j < 11; j++) {
    const y = 1.516 + j * 0.538,
      z = -15.7 - j * 0.813
    m.horizontal(0, y, z, 48, 0.832, steel, 0.109)
    m.front(0, y - 0.277, z + 0.402, 48, 0.555, 0x737e89, 0.144)
    for (let i = 0; i < 8; i++) {
      const x = -21 + 6 * i,
        c = (i + b.index) % 2 ? 0xa42d33 : 0x1d4c75
      for (const d of [-1, 1]) {
        m.front(x + d * 1.328, y + 0.221, z, 2.652, 0.442, j % 5 === 0 ? pearl : c, 0.194, motif)
        m.horizontal(x + d * 1.328, y + 0.064, z + 0.166, 2.652, 0.271, j % 5 === 0 ? aluminium : c, 0.143)
      }
      // Handrails follow the rake and separate seat blocks.
      if (i % 2 === 0) m.box(x + 2.971, y + 0.341, z, 0.034, 0.68, 0.044, aluminium, 0.191)
    }
  }
  for (let i = 0; i < 4; i++)
    m.rod(
      [-18.029 + i * 12, 2.193, -15.685],
      [-18.029 + i * 12, 7.588, -23.83],
      0.034,
      0.034,
      aluminium,
      0.102,
      4,
    )
  m.front(0, 7.382, -24.493, 48, 2.424, 0xa5afbc, 0.11, slab)
  m.quad(
    [-24, 10.872, -13.812],
    [24, 10.872, -13.812],
    [24, 9.226, -25.372],
    [-24, 9.226, -25.372],
    0xcbd7db,
    0.051,
  )
  m.quad(
    [-24, 9.198, -25.372],
    [24, 9.198, -25.372],
    [24, 10.844, -13.812],
    [-24, 10.844, -13.812],
    0x627282,
    0.131,
    panel,
  )
  m.box(0, 10.844, -13.814, 48, 0.577, 0.231, aluminium, 0.176)
  for (let i = 0; i < 6; i++) {
    const x = -20 + i * 8
    tube(
      m,
      [
        [x, 6.33, -23.58],
        [x, 9.231, -24.266],
        [x, 10.762, -13.84],
      ],
      0.112,
      pearl,
      0.116,
      6,
    )
    m.rod([x, 7.917, -23.622], [x, 10.258, -17.027], 0.071, 0.071, aluminium, 0.137, 5)
    m.box(x, 10.539, -14.041, 5.823, 0.111, 0.236, ice, b.night ? 3.442 : 0.934)
  }
  for (const x of [-8, 8]) {
    m.box(x, 1.622, 0.346, 4.602, 1.273, 0.334, graphite, 0.161)
    m.front(x, 1.632, 0.526, 4.491, 1.096, pearl, b.night ? 1.271 : 0.437, sign(x === 8 ? 5 : 8 + b.index))
    m.box(x, 2.392, 0.119, 5.318, 0.135, 1.062, steel, 0.139)
    for (const d of [-1, 1]) m.box(x + d * 2.174, 1.76, 0.406, 0.053, 1.208, 0.077, aluminium)
  }
  if (b.index % 2 === 0) {
    m.box(16, 2.53, 0.413, 3.492, 3.376, 0.317, ink, 0.102)
    m.front(16, 2.53, 0.584, 3.303, 3.205, pearl, b.night ? 1.524 : 0.792, feature)
  }
  for (const x of [-18, 6]) {
    m.rod([x, 0.038, -0.189], [x, 8.381, -0.189], 0.121, 0.063, steel, 0.177, 8)
    m.rod([x, 7.201, -0.189], [x, 8.384, 1.763], 0.061, 0.049, aluminium, 0.162, 6)
    m.box(x, 8.446, 0.911, 0.162, 0.175, 2.451, steel, 0.139)
    for (const d of [-1, 1]) {
      m.box(x + d * 0.794, 8.418, 1.817, 1.476, 0.191, 0.881, graphite)
      m.horizontal(x + d * 0.791, 8.308, 1.817, 1.394, -0.782, ice, b.night ? 5.164 : 1.42, mesh)
      m.front(x + d * 0.791, 8.416, 2.266, 1.428, 0.129, ice, b.night ? 3.357 : 0.391)
    }
    b.led(x, 8.274, 2.214, 2.991, ice, 0.214)
    b.light(x, 8.087, 2.501, ice, b.night ? 117 : 21, 17)
  }
}
function gantry(b: Bay) {
  const m = b.roof,
    x = -11.74
  for (const z of [-7.205, 7.205]) {
    b.solid.box(x, 2.941, z, 0.612, 5.882, 0.294, graphite, 0.08)
    b.solid.box(x, 0.493, z, 0.684, 0.986, 0.432, aluminium, 0.139)
  }
  lip(m, x, 5.604, 0, 1.08, 1.773, 14.55, graphite, 0.139)
  for (const d of [-1, 1]) {
    m.end(x + 0.554 * d, 5.638, 0, d * 6.142, 1.465, pearl, 1.211, sign(d === 1 ? 0 : 2))
    m.end(x + 0.554 * d, 5.614, d * 4.44, d * 2.03, 1.409, pearl, 0.813, badge(14))
    m.plate(x + 0.558 * d, 5.612, -d * 4.226, d * 0.714, pearl, 0.735, badge(10))
    m.end(x + 0.559 * d, 4.831, 0, d * 13.721, 0.056, red, 2.11)
    m.horizontal(x, 4.699, d * 2.641, 0.339, -3.383, ice, 3.77)
    b.light(x, 4.583, d * 2.641, ice, b.night ? 51 : 14, 11)
  }
}
export function pits(b: Bay) {
  for (let j = 0; j < 3; j++) box(b, j)
  stands(b)
  b.global()
  const m = b.decals
  for (const d of [-1, 1]) {
    m.horizontal(0, 0.014, d * 5.941, 48, 0.139, pearl, 0.21)
    m.horizontal(0, 0.013, d * 6.174, 48, 0.275, d === 1 ? gold : red, 0.214)
  }
  m.horizontal(0, 0.013, -3.23, 48, 0.124, pearl, 0.191)
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 16
    m.horizontal(x, 0.015, -5.611, 7.411, 0.127, gold, 0.158)
    for (const d of [-1, 1]) {
      m.horizontal(x + d * 3.644, 0.015, -4.551, 0.128, 2.012, gold, 0.158)
      m.horizontal(x + d * 2.212, 0.015, -5.128, 0.112, 0.849, gold, 0.158)
    }
    m.horizontal(x + 6.157, 0.014, 1.024, 3.3, 0.096, pearl, 0.194)
  }
  b.arrow(5.751, -0.718, pearl)
  b.arrow(-4.14, 3.359, pearl)
  if (b.index % 4 === 0) {
    gantry(b)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 16; k++)
        m.horizontal(
          -11.684 + 0.544 * j,
          0.025,
          -2.909 + k * 0.544,
          0.544,
          0.544,
          (j + k) % 2 ? pearl : ink,
          0.169,
        )
  }
}
