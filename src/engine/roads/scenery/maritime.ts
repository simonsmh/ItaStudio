import { turn, type Point } from './geometry'
import { outcrop } from './land'
import type { Segment } from './materials'

const red = 0xc94627,
  navy = 0x214962,
  white = 0xe6e8dc,
  zinc = 0xa0aaa9,
  rope = 0xa99162
const post = 0xe7cab1,
  tar = 0x35383a

function hoop(seg: Segment, x: number, y: number, z: number) {
  const { detail, rail } = seg
  const ring = (r: number, a: number): Point => [x + Math.cos(a) * r, y + Math.sin(a) * r, z]
  for (let j = 0; j < 24; j++) {
    const a = (turn * j) / 24,
      b = (turn * (j + 1)) / 24
    detail.rod(ring(0.32, a), ring(0.32, b), 0.073, 0.073, j % 6 < 2 ? white : 0xff5629, 6, 1.25, false)
    detail.rod(ring(0.428, a), ring(0.428, b), 0.016, 0.016, rope, 4, 1, false)
    if (j % 6 === 1) rail.rod(ring(0.36, a), ring(0.429, a), 0.013, 0.013, zinc, 4, 1, false)
  }
}

// An open clinker hull with raised sheer, overlapping strakes, thwart boards
// and fender tyres. Ropes terminate on the pile rather than at the water.
function tender(seg: Segment, x: number, z: number) {
  const { detail, bark } = seg
  const p = (a: number, k: number): Point => {
    const y = [-3.39, -3.15, -2.931, -2.68, -2.605][k]
    const w = [0.56, 0.83, 0.9, 1.01, 1.036][k]
    return [x + Math.cos(a) * 2.47 * w, y + 0.16 * Math.cos(a) ** 4, z + Math.sin(a) * 0.85 * w]
  }
  for (let j = 0; j < 20; j++) {
    const a = (turn * j) / 20,
      b = (turn * (j + 1)) / 20
    for (let k = 0; k < 4; k++) {
      detail.face(p(a, k), p(b, k), p(b, k + 1), p(a, k + 1), [0x623326, red, white, navy][k])
    }
    detail.rod(p(a, 4), p(b, 4), 0.04, 0.04, 0x7c5231, 5, 1, false)
  }
  for (const dx of [-1.2, 0, 1.2])
    bark.box(x + dx, -2.734, z, 0.332, 0.082, 1.57 - 0.12 * Math.abs(dx), 0xf2d9b5, 1.82)
  detail.box(x, -2.978, z, 3.726, 0.086, 1.182, 0x394746)
  for (const i of [-1, 1]) {
    detail.rod([x + i * 1.2, -2.62, z + 0.726], [x + i * 1.46, -1.79, z + 1.46], 0.023, 0.023, rope, 5)
    detail.rod([x + i * 0.81, -2.639, z + 0.812], [x + i * 0.81, -2.953, z + 0.798], 0.089, 0.124, tar, 8)
  }
}

function pennants(seg: Segment, x: number, z: number, y: number, width: number) {
  const { detail } = seg
  const point = (t: number): Point => [x + width * (t - 0.5), y - 0.59 * Math.sin(Math.PI * t), z]
  for (let i = 0; i < 12; i++) {
    const a = point(i / 12),
      b = point((i + 1) / 12)
    detail.rod(a, b, 0.013, 0.013, rope, 3, 1, false)
    const p = point((i + 0.45) / 12)
    const hue = [red, 0x296782, white, 0xebb653][i % 4]
    const phase = -41 - i * 0.47
    const start = detail.vertex(...a, phase, 0, hue, 1.18)
    detail.vertex(...point((i + 0.78) / 12), phase, 0, hue, 1.18)
    detail.vertex(p[0] - 0.086, p[1] - 0.36, p[2] - 0.19, phase, 0.65, hue, 1.18)
    detail.tri(start, start + 1, start + 2)
  }
}

function landing(seg: Segment) {
  const { bark, rail, pavement, detail, lamps } = seg
  // Landward apron, stair and the tidal pontoon. A change in grade is visible
  // from the carriageway even at the driver's eye height.
  for (const x of [-3, -1, 1, 3]) pavement.box(x, -0.077, -8.1, 2, 0.269, 2.99, white, 1.12)
  for (let i = 0; i < 14; i++) {
    bark.box(0, -0.076 - 0.14 * i, -9.74 - 0.438 * i, 2.88, 0.169, 0.45, post, 1.55, 1.52)
  }
  for (const s of [-1, 1]) {
    const x = s * 1.378
    bark.rod([x, -0.143, -9.45], [x, -2.18, -15.86], 0.139, 0.139, post, 5, 1.34)
    rail.rod([x, 1.168, -9.45], [x, -0.887, -15.86], 0.049, 0.049, zinc, 6)
    for (let j = 0; j <= 4; j++) {
      const y = -0.503 * j,
        z = -9.45 - 1.59 * j
      rail.rod([x, y - 0.14, z], [x, y + 1.148, z], 0.059, 0.059, zinc, 6)
    }
    for (const xx of [1.48, 2.71, 3.84]) {
      rail.rod([s * xx, -0.039, -9.47], [s * xx, 1.16, -9.47], 0.066, 0.066, zinc, 6)
    }
    for (const h of [0.74, 1.16]) rail.box(s * 2.66, h, -9.47, 2.46, 0.067, 0.076, zinc)
    for (let j = 0; j < 8; j++) {
      const y = Math.max(-1.92, -0.19 - 0.58 * j)
      bark.rod(
        [s * 1.32, y - 3.5, -9.63 - 1.89 * j],
        [s * 1.32, y, -9.63 - 1.89 * j],
        0.125,
        0.131,
        post,
        7,
      )
    }
    for (const xx of [1.46, 4.59]) {
      for (const z of [-22.47, -19.64]) {
        const h = -1.617
        bark.rod([s * xx, -5.97, z], [s * xx, h, z], 0.174, 0.169, post, 8, 1.17)
        detail.rod([s * xx, h - 0.07, z], [s * xx, h + 0.036, z], 0.182, 0.182, white, 8)
        seg.tidalRocks.push([s * xx, -z, 0.215, 0.215])
      }
    }
    bark.rod([s * 3.12, -0.342, -9.44], [s * 3.12, 3.596, -9.44], 0.103, 0.092, post, 8, 1.27)
    detail.rod([s * 3.12, 3.564, -9.44], [s * 3.12, 3.667, -9.44], 0.133, 0.135, navy, 8)
    lamps.rod(
      [s * 3.12, 3.655, -9.44],
      [s * 3.12, 3.912, -9.44],
      0.098,
      0.098,
      s > 0 ? 0xff643e : 0x36dca7,
      8,
    )
    detail.rod([s * 3.12, 3.908, -9.44], [s * 3.12, 4.056, -9.44], 0.145, 0.047, navy, 8)
  }
  for (let j = 0; j < 30; j++)
    bark.box(
      0,
      -2.026,
      -15.715 - j * 0.234,
      j < 16 ? 2.93 : 9.76,
      0.137,
      0.224,
      post,
      j % 3 === 0 ? 1.14 : 1.45,
      1.34,
    )
  for (const z of [-20.07, -21.92]) bark.box(0, -2.134, z, 9.72, 0.211, 0.193, 0xe3be98, 1.5)
  for (const j of [-1, 1]) {
    detail.box(j * 3.34, -1.713, -20.88, 1.23, 0.526, 0.91, j > 0 ? 0xa45e3f : 0x416c78)
    for (const h of [-1.487, -1.82]) detail.box(j * 3.34, h, -20.88, 1.287, 0.062, 0.96, 0x2b454e)
  }
  hoop(seg, -3.12, 1.417, -9.24)
  pennants(seg, 0, -9.44, 3.4, 6.24)
  tender(seg, 0, -23.93)
  seg.lights.push({ x: 2.82, y: 3.61, z: -8.6, color: 0xffb780, power: 31, radius: 12 })
}

// A cast fixed-base pair of binoculars in the gap between the benches.
function lookout(seg: Segment) {
  const { rail, detail, bark } = seg
  rail.rod([0, 0.06, -11.61], [0, 0.26, -11.61], 0.255, 0.186, navy, 12)
  rail.rod([0, 0.22, -11.61], [0, 1.39, -11.61], 0.098, 0.076, zinc, 9)
  detail.rod([0, 1.11, -11.61], [0, 1.33, -11.61], 0.139, 0.139, navy, 9)
  detail.box(0, 1.43, -11.61, 0.561, 0.154, 0.192, navy)
  for (const x of [-0.126, 0.126]) {
    rail.rod([x, 1.491, -11.252], [x, 1.594, -11.935], 0.067, 0.139, zinc, 11)
    detail.rod([x, 1.491, -11.242], [x, 1.497, -11.342], 0.08, 0.08, tar, 11)
    detail.rod([x, 1.491, -11.227], [x, 1.497, -11.266], 0.049, 0.049, 0x467486, 11)
  }
  hoop(seg, -3.293, 0.77, -12.42)
  // A hooded amber strip gives the lookout a warm pool of light at night.
  rail.box(0, 3.135, -8.031, 2.46, 0.106, 0.212, navy)
  seg.lamps.box(0, 3.062, -8.025, 2.322, 0.049, 0.146, 0xffe3ad, seg.style.night ? 1.61 : 0.59)
  if (seg.style.night) seg.lights.push({ x: 0, y: 2.74, z: -8.53, color: 0xffc487, power: 39, radius: 11 })
  // A striped canvas canopy, with independent uprights and tension rods.
  for (const x of [-3.53, 3.53]) {
    for (const z of [-8.03, -11.36]) {
      const h = z === -8.03 ? 3.359 : 2.956
      bark.box(x, h * 0.5, z, 0.171, h, 0.164, post, 1.54)
      rail.box(x, 0.178, z, 0.198, 0.281, 0.197, navy)
      rail.box(x, h - 0.084, z, 0.189, 0.159, 0.188, zinc)
      rail.rod([x, h - 0.654, z], [x * 0.8, h - 0.047, z], 0.027, 0.027, navy, 5)
    }
  }
  for (const [z, y] of [
    [-8.03, 3.32],
    [-11.36, 2.9],
  ]) {
    bark.box(0, y, z, 7.59, 0.177, 0.16, post, 1.63)
  }
  for (let j = 0; j < 19; j++) {
    const x = -3.52 + 0.39 * j
    if (j % 3 === 0) bark.rod([x, 3.351, -7.59], [x, 2.823, -11.83], 0.072, 0.072, post, 4, 1.68)
    if (j === 18) continue
    const p = (u: number, v: number): Point => [
      u,
      3.33 - 0.421 * v - 0.24 * Math.sin(v * Math.PI) - 0.067 * Math.cos(0.438 * u),
      -8.03 - 3.33 * v,
    ]
    for (let i = 0; i < 7; i++)
      detail.face(
        p(x, i / 7),
        p(x + 0.391, i / 7),
        p(x + 0.391, (i + 1) / 7),
        p(x, (i + 1) / 7),
        j % 6 === 0 ? 0x52888d : 0xebdfbe,
      )
  }
}

// Weathered capstones, interrupted drainage slots and a tubular handrail.
// Replaces the W barrier in just two bends, including the low sunset viewpoint.
function seaWall(seg: Segment) {
  const { pavement, stone, rail, detail, lamps, rnd } = seg
  for (let x = -24; x < 24; x += 2) {
    const l = rnd(0.81, 1.23)
    pavement.box(x + 1, -0.067, -7.34, 2, 0.337, 0.659, 0xb4a690, 0.95)
    stone.box(x + 1, 0.263, -7.41, 1.979, 0.43, 0.569, 0xd6c9b2, l * 1.22)
    pavement.box(x + 1, 0.485, -7.41, 1.997, 0.13, 0.659, 0xe0dacb, l * 1.46)
    rail.box(x + 1, 0.823, -7.32, 2.015, 0.075, 0.069, 0xe9ebdf)
    if (x % 4 === 0) {
      rail.box(x, 0.674, -7.32, 0.089, 0.364, 0.092, 0x839698)
      detail.box(x, 0.527, -7.32, 0.175, 0.098, 0.184, navy)
      lamps.box(x, 0.699, -7.284, 0.109, 0.107, 0.104, 0xffcd84)
    } else detail.box(x + 1, 0.16, -7.121, 0.357, 0.088, 0.016, 0x3e423f)
  }
}

// Protective cliff galleries at two exposed headlands. Vertical faces sit
// below the natural rock. Projecting buttresses carry the weathered cap.
function catchment(seg: Segment) {
  const { pavement, detail, rail, lamps, rnd } = seg
  for (let x = -21; x < 21; x += 2) {
    const level = (u: number) => 1.181 + 0.777 * Math.cos(u * 0.079)
    const face = (u: number, t: number, d = 0): Point => [u, -0.27 + level(u) * t, 7.95 + 0.663 * t + d]
    const tint = rnd(0.82, 1.23)
    pavement.face(face(x, 0), face(x + 2, 0), face(x + 2, 1), face(x, 1), 0xd6d0c1, tint, 1.16, 0.978)
    pavement.face(face(x, 1), face(x + 2, 1), face(x + 2, 1, 1.21), face(x, 1, 1.21), 0xc3c3ab, tint)
    pavement.rod(face(x, 1), face(x + 2, 1), 0.139, 0.139, white, 5, 1.17, false)
    pavement.box(x + 1, -0.012, 7.641, 1.99, 0.291, 0.571, 0xd6d6cc, 1.32)
    if ((x + 21) % 4 === 0 || x === 19) {
      pavement.rod(face(x, 0.082, -0.274), face(x, 0.986, -0.077), 0.248, 0.143, 0xd4cdbf, 5, 1.27)
      detail.box(x, 0.376, 7.793, 0.151, 0.202, 0.095, tar)
      lamps.box(x, 0.398, 7.734, 0.088, 0.092, 0.036, 0xffad5b)
      const foot = face(x, 1, 0.189)
      rail.rod(foot, [x, foot[1] + 0.672, foot[2]], 0.048, 0.048, zinc, 6)
    }
    if (x === -21 || x === 19) {
      const u = x === -21 ? -21 : 21
      pavement.face(face(u, 0), face(u, 1), face(u, 1, 1.21), face(u, 0, 1.21), 0xacafa5, 1.25)
      if (u === 21) {
        const foot = face(u, 1, 0.189)
        rail.rod(foot, [u, foot[1] + 0.672, foot[2]], 0.048, 0.048, zinc, 6)
      }
    }
    for (const dy of [0.26, 0.63]) {
      const start = face(x, 1, 0.19),
        end = face(x + 2, 1, 0.19)
      start[1] += dy
      end[1] += dy
      rail.rod(start, end, 0.024, 0.024, 0x9a9f9b, 5, 1, false)
    }
  }
}

function windSock(seg: Segment, x: number) {
  const { rail, detail } = seg
  const z = -7.97
  rail.rod([x, -0.241, z], [x, 4.969, z], 0.062, 0.046, zinc, 8)
  rail.rod([x, 4.862, z], [x + 0.304, 4.862, z - 0.112], 0.054, 0.039, zinc, 5)
  for (let j = 0; j < 6; j++) {
    const hue = j % 2 === 0 ? 0xf95c2a : white
    for (let n = 0; n <= 10; n++) {
      const a = (n * turn) / 10
      for (const k of [j, j + 1]) {
        const r = 0.238 - 0.022 * k
        const v = detail.vertex(
          x + 0.304 + 0.339 * k,
          4.862 - 0.022 * k * k + r * Math.cos(a),
          z - 0.112 - 0.083 * k + r * Math.sin(a),
          -35.7,
          k / 6,
          hue,
          1.34,
        )
        if (n && k === j + 1) detail.quad(v - 3, v - 2, v, v - 1)
      }
    }
  }
}

function reef(seg: Segment) {
  const { index, rnd } = seg
  const ax = index === 6 ? 4 : -6
  for (let i = 0; i < 17; i++) {
    const x = ax + rnd(-10, 10),
      z = rnd(-20, -14.61)
    const h = 1.31 + rnd(0.27, 2.57) * (1 - 0.042 * Math.abs(x - ax))
    const r = rnd(1.427, 3.414)
    outcrop(seg, x, z, r, r * rnd(0.52, 1.15), h, -4.24)
  }
}

// Seabirds are small folded wings, not transparent cards attached to the sky.
function gulls(seg: Segment) {
  const { rnd, detail } = seg
  for (let i = 0; i < 7; i++) {
    const x = rnd(-22, 22),
      z = rnd(-68, -26),
      y = rnd(2.15, 7.4)
    const tilt = rnd(-0.39, 0.52)
    for (const s of [-1, 1]) {
      const k: Point = [x + s * 0.461, y + 0.156 + s * 0.45 * tilt, z + 0.051]
      const d: Point = [x + s * 0.36, k[1] - 0.035, z + 0.226]
      const phase = -2 - i * 1.73 - seg.index * 0.33
      const n = detail.vertex(x, y, z, phase, 0, 0xe5e4da)
      detail.vertex(...k, phase, s * 0.51, 0xe5e4da)
      detail.vertex(...d, phase, s * 0.47, 0xe5e4da)
      detail.vertex(x, y, z + 0.223, phase, 0, 0xc9c7be)
      detail.vertex(x + s * 0.806, y + 0.045 + s * 0.806 * tilt, z + 0.293, phase, s, 0x474f54)
      detail.quad(n, n + 1, n + 2, n + 3)
      detail.tri(n + 1, n + 4, n + 2)
    }
  }
}

export function maritime(seg: Segment) {
  const { index } = seg
  if (index === 1 || index === 5) catchment(seg)
  if (index === 2) landing(seg)
  if (index === 3 || index === 6) {
    seaWall(seg)
    reef(seg)
  }
  if (index === 4) lookout(seg)
  if (index === 2 || index === 6) windSock(seg, index === 2 ? -12 : 11)
  if (index === 0 || index === 2 || index === 5 || index === 7) gulls(seg)
}
