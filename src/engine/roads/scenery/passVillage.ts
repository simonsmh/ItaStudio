import { type Point } from './geometry'
import { surface } from './land'
import type { Segment } from './materials'
import { plaque } from './passSigns'

const vermilion = 0xd43e1c,
  iron = 0x343b3d,
  wood = 0x643f2b,
  warm = 0xffce80,
  glass = 0x7c989b
const tile = 0x45525a,
  oak = 0x956442
const paper = 0xf2e6cb

function glow(seg: Segment, x: number, y: number, z: number, color: number, power: number, radius: number) {
  seg.lights.push({ x, y, z, color, power, radius })
}

// Paved forecourts follow the bent verge instead of spanning a long chord.
function forecourt(seg: Segment, x: number, width: number, depth: number) {
  for (let u = x - width / 2; u < x + width / 2; u += 2)
    seg.pavement.box(u + 1, -0.116, -6.625 - depth * 0.5, 2, 0.258, depth, 0xccc7bc, 0.97, 3.2)
}

function stoneLantern(seg: Segment, x: number, z: number) {
  const { stone, detail, lamps } = seg
  stone.box(x, 0.116, z, 0.63, 0.24, 0.63, 0xc9c9bd, 1.51)
  stone.rod([x, 0.2, z], [x, 0.94, z], 0.185, 0.131, 0xd7d5bf, 7, 1.55)
  stone.box(x, 0.94, z, 0.61, 0.127, 0.61, 0xd0c9bb, 1.34)
  lamps.box(
    x,
    1.247,
    z,
    0.39,
    0.49,
    0.39,
    seg.style.night ? 0xffba67 : 0xffeda9,
    seg.style.night ? 1.43 : 0.66,
  )
  for (const dx of [-0.2, 0.2])
    for (const dz of [-0.2, 0.2]) detail.box(x + dx, 1.247, z + dz, 0.052, 0.508, 0.052, 0x595549)
  stone.rod([x, 1.464, z], [x, 1.777, z], 0.507, 0.115, 0xb5b3a2, 7, 1.38)
  stone.rod([x, 1.756, z], [x, 1.942, z], 0.118, 0.041, 0xc2c0ad, 7, 1.64)
}

// Irimoya-inspired hipped eaves. Only near buildings need raised tile courses.
function roof(
  seg: Segment,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: number,
  near: boolean,
) {
  const { detail } = seg
  const l = x - w * 0.5,
    r = x + w * 0.5,
    ridge = Math.min(d * 0.37, w * 0.34)
  const a: Point = [l + ridge, y + h, z],
    b: Point = [r - ridge, y + h, z]
  for (const side of [-1, 1]) {
    const za = z + side * d * 0.5
    detail.face([l, y, za], [r, y, za], b, a, color)
    detail.box(x, y - 0.069, za, w + 0.1, 0.143, 0.138, color, 0.8)
    if (near && side === 1)
      for (let n = 1; n < 7; n++) {
        const f = n / 7
        detail.box(
          x,
          y + h * f + 0.013,
          za - f * side * d * 0.5,
          w - ridge * 2 * f,
          0.043,
          0.071,
          color,
          1.24,
        )
      }
  }
  detail.triangle([l, y, z - d * 0.5], [l, y, z + d * 0.5], a, color, 0.83)
  detail.triangle([r, y, z - d * 0.5], [r, y, z + d * 0.5], b, color, 0.81)
  detail.box(x, y + h, z, w - 2 * ridge + 0.32, 0.16, 0.21, color, 1.14)
  for (const edge of [a, b]) {
    const ex = edge === a ? l : r
    for (const side of [-1, 1])
      detail.rod([ex, y, z + side * d * 0.5], edge, 0.086, 0.081, color, 4, 1.21, false)
  }
}

function gate(seg: Segment) {
  const { detail, rail, pavement } = seg
  const x = 8,
    z = -11.92
  forecourt(seg, x, 8, 6)
  for (let j = 0; j < 9; j++) {
    const h = 0.136 * (j + 1)
    pavement.box(x, h * 0.5, -12.91 - 0.47 * j, 4.67, h, 0.46, 0xdbd6c7, 1.33)
  }
  for (const sign of [-1, 1]) {
    const px = x + sign * 2.17
    const bottom: Point = [px, 0, z]
    const top: Point = [x + 1.93 * sign, 4.86, z]
    detail.rod(bottom, top, 0.242, 0.194, vermilion, 12, 1.34)
    rail.rod(bottom, [px - sign * 0.036, 0.68, z], 0.26, 0.251, iron, 12)
    pavement.box(px, 0.12, z, 0.83, 0.248, 0.83, paper, 1.45)
    detail.box(top[0], 4.71, z, 0.61, 0.145, 0.59, iron)
    stoneLantern(seg, x + sign * 2.94, -10.22)
    stoneLantern(seg, x + sign * 2.94, -15.36)
  }
  detail.box(x, 3.72, z, 5.73, 0.212, 0.211, vermilion, 1.35)
  detail.box(x, 4.15, z, 0.27, 0.77, 0.23, vermilion, 1.32)
  detail.box(x, 4.16, z + 0.145, 0.89, 0.584, 0.088, iron)
  plaque(seg, 'shrine', x, 4.16, z + 0.196, 0.863, 0.567, 0, 1.48)
  const arc = (d: number, h: number): Point => [x + d, 4.724 + 0.37 * (Math.abs(d) / 3.37) ** 3 + h, z]
  // Two recurved laminated lintels with gently kicked-up ends.
  for (let i = 0; i < 12; i++) {
    const a = (i - 6) * 0.595,
      b = a + 0.595
    for (const [dy, tint, thick, depth] of [
      [0, vermilion, 0.29, 0.25],
      [0.238, iron, 0.185, 0.37],
    ]) {
      const l = arc(a, dy),
        r = arc(b, dy)
      const p = (v: Point, s: number, t: number): Point => [v[0], v[1] + t * thick * 0.5, v[2] + s * depth]
      for (const side of [-1, 1]) {
        detail.face(p(l, side, -1), p(r, side, -1), p(r, side, 1), p(l, side, 1), tint, 1.28)
        detail.face(p(l, -1, side), p(l, 1, side), p(r, 1, side), p(r, -1, side), tint, 1.12)
      }
      for (const v of i === 0 ? [l] : i === 11 ? [r] : [])
        detail.face(p(v, -1, -1), p(v, 1, -1), p(v, 1, 1), p(v, -1, 1), tint)
    }
  }
  const rope = (d: number): Point => [x + d, 3.025 + 0.47 * (d / 1.95) ** 2, z + 0.19]
  for (let j = 0; j < 16; j++) {
    const d = (j - 8) * 0.244
    detail.rod(rope(d), rope(d + 0.244), 0.049, 0.049, 0xbe9f58, 5, 1, false)
    if (j % 3 === 2) {
      const [a, b, c] = rope(d)
      for (let n = 0; n < 3; n++) {
        const u = a + n * 0.047,
          v = b - 0.09 * n
        detail.face(
          [u, v, c],
          [u + 0.074, v, c],
          [u + 0.126, v - 0.103, c],
          [u + 0.052, v - 0.103, c],
          paper,
        )
      }
    }
  }
  // Inner worship hall, raised on a stone podium with open timber balustrade.
  pavement.box(x, 0.552, -20.6, 7.64, 1.35, 7.51, 0xbcb6a7, 1.2)
  detail.box(x, 2.76, -21, 5.81, 3.04, 4.5, 0x664336)
  detail.box(x, 2.64, -18.66, 4.78, 2.33, 0.1, 0x573727)
  for (let i = -4; i <= 4; i++) {
    const px = x + 0.586 * i
    detail.box(px, 2.75, -18.56, 0.077, 2.73, 0.092, oak)
    if (i % 2 === 1 || i % 2 === -1) detail.box(px, 2.89, -17.47, 0.132, 3.33, 0.138, vermilion, 1.33)
  }
  for (let i = -3; i <= 3; i++) detail.box(x, 2.84 + i * 0.243, -18.49, 4.72, 0.039, 0.057, wood)
  roof(seg, x, 4.45, -20.77, 8.21, 7.45, 2.25, 0x354940, true)
  glow(seg, x, 2.26, -10.04, 0xffab5c, 32, 9)
}

function house(seg: Segment, x: number, z: number) {
  const { detail, lamps, pavement, rnd } = seg
  const y = surface(seg, x, z) + 0.32,
    near = z > -29
  const floors = near || rnd() > 0.6 ? 2 : 1,
    w = rnd(6.45, 8.25),
    depth = rnd(5.21, 7.14)
  const front = z + depth / 2
  const wall = rnd() < 0.53 ? 0xd0c4ad : 0xaaa794
  const shade = rnd() < 0.55 ? tile : 0x543d38
  pavement.box(x, y - 1.45, z, w + 0.25, 2.94, depth + 0.43, paper, 0.95)
  detail.box(x, y + 1.39 * floors, z, w, 2.78 * floors, depth, wall)
  roof(seg, x, y + 2.78 * floors, z, w + 1.32, depth + 1.13, 1.8, shade, near)
  for (let j = 0; j < floors; j++) {
    const cy = y + 1.39 + 2.78 * j
    for (const f of [-1, 1]) {
      const cx = x + f * w * 0.22
      detail.box(cx, cy, front + 0.039, w * 0.353, 1.48, 0.095, wood)
      const lit = seg.style.night && rnd() > 0.27
      ;(lit ? lamps : detail).box(
        cx,
        cy,
        front + 0.103,
        w * 0.324,
        1.24,
        0.041,
        lit ? warm : glass,
        lit ? 0.66 : 0.52,
      )
      for (const m of [-1, 0, 1])
        detail.box(cx + m * w * 0.081, cy, front + 0.134, 0.046, 1.27, 0.052, wood)
      detail.box(x + f * (w * 0.5 - 0.05), cy, front + 0.024, 0.176, 2.81, 0.149, wood)
      detail.box(x + f * (w * 0.5 + 0.012), cy, z, 0.09, 1.36, depth * 0.41, glass, 0.63)
    }
    detail.box(x, cy + 1.16, front + 0.21, w + 0.32, 0.16, 0.69, tile)
  }
  if (near && x > 0) {
    detail.box(x, y + 2.11, front + 0.61, 2.7, 0.88, 0.122, wood)
    plaque(seg, 'wood', x, y + 2.11, front + 0.681, 2.57, 0.814, 0, 1.5)
  }
}

function vending(seg: Segment, x: number, z: number, y: number) {
  const { detail, lamps } = seg
  detail.box(x, y + 0.981, z, 1.17, 1.96, 0.81, 0xaf271e, 1.37)
  detail.box(x, y + 1.424, z + 0.411, 1.082, 0.887, 0.09, 0xe8e6d9)
  plaque(seg, 'drinks', x, y + 1.42, z + 0.462, 1.015, 0.81, 0, seg.style.night ? 4.2 : 1.38)
  detail.box(x + 0.275, y + 0.754, z + 0.416, 0.382, 0.24, 0.061, iron)
  lamps.box(x + 0.29, y + 0.787, z + 0.454, 0.161, 0.061, 0.024, 0x66e29a)
  detail.box(x, y + 0.242, z + 0.409, 0.914, 0.262, 0.103, iron)
  detail.box(x, y + 0.222, z + 0.449, 0.801, 0.126, 0.035, 0x151b20)
}

function shelter(seg: Segment) {
  const { rail, detail, lamps, pavement } = seg
  forecourt(seg, -4, 24, 8)
  const x = -3,
    z = -12.55
  pavement.box(x, 0.102, z, 10.22, 0.201, 3.63, paper, 1.26)
  for (const dx of [-3, 0, 3]) {
    rail.box(x + dx, 1.61, z - 1.1, 0.124, 2.92, 0.136, iron)
    rail.box(x + dx, 1.61, z + 0.84, 0.123, 2.92, 0.135, iron)
    rail.box(x + dx, 3.013, z, 0.159, 0.138, 2.75, iron)
  }
  detail.box(x, 1.54, z - 1.14, 6.072, 2.74, 0.115, 0x738080)
  for (let j = -18; j <= 18; j++) detail.box(x + j * 0.16, 1.57, z - 1.025, 0.085, 2.69, 0.075, oak)
  rail.box(x, 3.145, z, 6.723, 0.166, 3.02, 0x41524a)
  detail.box(x, 3.027, z + 1.369, 6.631, 0.16, 0.089, wood)
  lamps.box(x, 2.969, z, 3.385, 0.072, 0.193, 0xffe5c2, seg.style.night ? 1.47 : 0.77)
  for (const dx of [-2, 1.84]) rail.box(x + dx, 0.416, z - 0.36, 0.123, 0.496, 0.59, iron)
  for (let i = 0; i < 4; i++) detail.box(x, 0.681, z - 0.69 + i * 0.149, 4.72, 0.073, 0.13, oak)
  detail.box(x, 1.09, z - 0.723, 4.72, 0.27, 0.097, oak)
  for (const dx of [-2, 1.84]) rail.box(x + dx, 0.887, z - 0.729, 0.098, 0.607, 0.084, iron)
  plaque(seg, 'stop', x, 2.6, z + 1.018, 2.38, 0.781, 0, seg.style.night ? 2.8 : 1.43)
  for (const dx of [-1.04, 1.04]) rail.box(x + dx, 2.602, z + 0.962, 0.071, 0.826, 0.072, iron)
  plaque(seg, 'fare', x + 1.95, 1.758, z - 0.96, 1.37, 0.744, 0, seg.style.night ? 2.4 : 1.29)
  vending(seg, x - 4.04, z - 0.14, 0.218)
  rail.rod([x + 4.13, 0.1, z + 1.32], [x + 4.13, 2.45, z + 1.32], 0.046, 0.046, iron, 8)
  plaque(seg, 'stop', x + 4.13, 2.143, z + 1.383, 1.07, 0.694, 0.49, 1.38)
  glow(seg, x, 2.49, z + 0.8, 0xffdfae, 36, 10)
}

function market(seg: Segment) {
  const { detail, rail, lamps, pavement, style } = seg
  forecourt(seg, 0, 32, 17)
  const green = 0x047955
  const lit = style.night ? lamps : detail
  // Segmented shop facade, floor and awning follow the bend together.
  for (let bay = -5; bay < 5; bay++) {
    const x = (bay + 0.5) * 1.8
    pavement.box(x, 0.088, -18.21, 1.8, 0.158, 8.34, paper, 1.25)
    // Recessed, furnished bays. Merchandise, luminaires and the window bars
    // sit at distinct depths so the interior scrolls under the facade.
    detail.box(x, 1.994, -20.168, 1.8, 3.788, 4.18, 0xbdbba1)
    detail.box(x, 2.964, -16.44, 1.8, 0.181, 3.18, 0x959984)
    lit.box(x, 1.7, -18.039, 1.79, 2.88, 0.027, style.night ? 0xffe3bb : 0x8d9d96, 0.68)
    lamps.box(x, 2.824, -16.456, 1.495, 0.036, 0.196, 0xfff3d3, style.night ? 1.25 : 0.68)
    lit.box(x, 2.364, -17.911, 1.73, 0.206, 0.073, bay % 2 ? 0x5eaa8d : 0xe8b261, 0.62)
    if (Math.abs(bay + 0.5) > 1) {
      detail.box(x, 0.872, -17.15, 1.769, 1.458, 0.497, 0x626f6c)
      for (let row = 0; row < 4; row++) {
        const y = 0.759 + row * 0.312
        detail.box(x, y - 0.123, -16.939, 1.786, 0.063, 0.302, 0xc9c4ad)
        for (let col = 0; col < 6; col++) {
          const w = seg.rnd(0.163, 0.276),
            h = seg.rnd(0.17, 0.264)
          const hue = [0xe69c56, 0x6b9382, 0xedc394, 0xc35a3e, 0x6784a1][Math.floor(seg.rnd(0, 5))]
          lit.box(x - 0.754 + 0.3 * col, y, -16.865, w, h, 0.084, hue, style.night ? 0.53 : 1.19)
        }
      }
    }
    detail.box(x + 0.86, 1.716, -15.139, 0.087, 2.843, 0.16, iron)
    detail.box(x, 0.458, -15.139, 1.804, 0.581, 0.16, iron)
    detail.box(x, 2.772, -15.139, 1.804, 0.252, 0.16, iron)
    rail.box(x, 1.712, -14.98, 0.048, 2.731, 0.064, iron)
    for (const y of [0.65, 1.06, 2.62]) detail.box(x, y, -14.967, 1.75, 0.084, 0.068, iron)
    if (bay === 3 || bay === -4)
      plaque(seg, 'tea', x + 0.45, 1.889, -14.936, 0.743, 0.972, 0, style.night ? 3.1 : 1.24)
    detail.box(x, 1.17, -14.907, 1.798, 0.064, 0.042, green)
    detail.box(x, 1.11, -14.907, 1.798, 0.029, 0.042, 0xffb83e)
    detail.box(x, 3.504, -14.931, 1.8, 1.062, 1.63, paper, 1.17)
    detail.box(x, 3.777, -14.092, 1.8, 0.29, 0.08, green, 1.21)
    detail.box(x, 3.477, -14.092, 1.8, 0.142, 0.08, 0xffb83e)
    detail.box(x, 3.197, -14.092, 1.8, 0.176, 0.08, green)
    lamps.box(x, 2.959, -14.442, 1.696, 0.034, 0.097, 0xfff3d3, style.night ? 1.63 : 0.68)
    rail.box(x, 4.054, -18.193, 1.8, 0.17, 8.28, 0x56605a)
  }
  detail.box(0, 3.57, -13.77, 4.11, 1.63, 0.27, paper)
  plaque(seg, 'shop', 0, 3.57, -13.61, 4.05, 1.574, 0, style.night ? 3.16 : 1.11)
  for (const sign of [-1, 1]) {
    detail.box(9.01 * sign, 1.995, -16.522, 0.142, 3.781, 3.17, 0xc0bfab)
    for (let j = 0; j < 6; j++)
      detail.box(9.143 * sign, 1.721, -15.52 - j * 1.25, 0.144, 3.376, 0.074, 0x939385)
    detail.box(9.136 * sign, 3.672, -18.214, 0.153, 0.396, 8.13, green)
    detail.box(9.136 * sign, 3.319, -18.214, 0.153, 0.181, 8.13, 0xffb83e)
    detail.box(9.155 * sign, 1.544, -20.134, 0.32, 2.928, 1.621, 0x777f7c)
    for (let j = 0; j < 12; j++)
      detail.box(9.343 * sign, 0.247 + 0.204 * j, -20.134, 0.045, 0.082, 1.55, 0x38464c)
    detail.box(9.215 * sign, 1.804, -16.583, 0.171, 1.69, 2.119, paper)
    plaque(
      seg,
      'shop',
      9.331 * sign,
      1.804,
      -16.583,
      2.09,
      1.63,
      Math.PI * 0.5 * sign,
      style.night ? 3 : 1.43,
    )
    rail.box(1.252 * sign, 1.33, -14.888, 0.062, 2.285, 0.149, iron)
    for (let k = 0; k < 4; k++) {
      const x = sign * (2.3 + 2.64 * k)
      detail.box(x, 0.023, -10.956, 0.106, 0.014, 4.355, 0xf0ede0)
      if (k < 3) pavement.box(x + sign * 1.27, 0.093, -12.481, 1.044, 0.163, 0.263, paper, 1.3)
    }
    glow(seg, 5.92 * sign, 2.69, -13.71, 0xffe3b7, 34, 10)
  }
  vending(seg, -7.75, -14.56, 0.166)
  vending(seg, -6.47, -14.56, 0.166)
  rail.box(12.18, 3.17, -10.36, 0.32, 6.54, 0.32, 0xd8ddd6)
  detail.box(12.18, 5.81, -10.36, 0.31, 1.52, 3.13, paper)
  plaque(seg, 'shop', 12.35, 5.81, -10.36, 3.08, 1.48, Math.PI / 2, style.night ? 3.2 : 1.33)
  plaque(seg, 'park', 12.35, 4.526, -10.36, 2.52, 0.94, Math.PI / 2, style.night ? 2.91 : 1.34)
  detail.box(12.18, 4.516, -10.36, 0.298, 0.993, 2.57, green)
  plaque(seg, 'arrow', 12.18, 2.92, -10.18, 1.63, 0.694)
}

export function passVillage(seg: Segment) {
  if (seg.index === 0) gate(seg)
  if (seg.index === 2) shelter(seg)
  if (seg.index === 4) market(seg)
  for (const [x, z] of seg.buildings) house(seg, x, z)
}
