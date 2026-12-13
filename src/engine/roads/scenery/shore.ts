import { turn, type Point } from './geometry'
import { ground, outcrop } from './land'
import type { Segment } from './materials'

const sin = Math.sin,
  cos = Math.cos
const enamel = 0xeee7d2
const vermilion = 0xb83925

function beacon(seg: Segment) {
  const { detail, lamps, pavement, rail, rnd } = seg
  const x = 14,
    z = -59
  seg.waterFeature = [seg.global(x), -z, 1, 2]
  // Riprap, interrupted by a concrete footing and a landing at water level.
  for (let j = 0; j < 35; j++) {
    const a = j * 2.39996,
      r = rnd(1.75, 6.8)
    const span = rnd(1.05, 2.64)
    outcrop(seg, x + cos(a) * r, z + sin(a) * r, span, span * 0.84, 4.65 - r * 0.22, -3.84)
  }
  pavement.rod([x, -4, z], [x, -0.17, z], 4.45, 3.73, 0xbcb4a4, 18, 1.16)
  const rim = (y: number, h: number, r: number, r1: number, color: number) => {
    if (h > 1.5)
      pavement.rod(
        [x, y, z],
        [x, y + h, z],
        r,
        r1,
        color,
        24,
        color === enamel ? 2.18 : 1.15,
        true,
        0,
        h * 0.36,
      )
    else detail.rod([x, y, z], [x, y + h, z], r, r1, color, 24)
  }
  rim(-0.18, 0.68, 2.18, 2.08, 0x626466)
  rim(0.5, 3.12, 2.06, 1.74, enamel)
  rim(3.62, 1.67, 1.74, 1.56, vermilion)
  rim(5.29, 2.76, 1.56, 1.29, enamel)
  rim(8.05, 0.38, 1.29, 1.87, 0x95715c)
  rim(8.43, 0.19, 1.89, 1.89, vermilion)
  rim(8.62, 0.54, 1.06, 1.03, 0x242b31)
  lamps.rod([x, 9.16, z], [x, 10.54, z], 0.92, 0.92, 0xffdfa2, 12, seg.style.night ? 4.5 : 1)
  rim(10.54, 0.18, 1.17, 1.17, 0x313a41)
  rim(10.72, 0.83, 1.16, 0.24, vermilion)
  rim(11.55, 0.56, 0.074, 0.043, 0x483129)
  for (let i = 0; i < 16; i++) {
    const a = (turn * i) / 16,
      b = a + turn / 16
    const at = (theta: number, y: number, r: number): Point => [x + cos(theta) * r, y, z + sin(theta) * r]
    rail.rod(at(a, 8.54, 1.79), at(a, 9.45, 1.79), 0.029, 0.029, 0x333d43, 5)
    rail.rod(at(a, 9.45, 1.79), at(b, 9.45, 1.79), 0.042, 0.042, 0x343a40, 5)
    if (i % 2 === 0) detail.rod(at(a, 9.12, 0.961), at(a, 10.57, 0.961), 0.056, 0.056, 0x232829, 5)
  }
  for (let i = 0; i < 3; i++) {
    const y = 1.42 + i * 2.48,
      r = 1.99 - i * 0.255
    detail.box(x, y, z + r, 0.47, 0.86, 0.12, 0x354349)
    detail.box(x, y - 0.43, z + r, 0.62, 0.086, 0.22, enamel)
  }
}

// Tapered hull with a sewn jib and a bowed mainsail.
function sloop(seg: Segment, x: number, z: number, size: number, color: number) {
  const { detail, rail } = seg
  seg.waterFeature = [seg.global(x), -z, size, 1]
  const level = seg.id === 'coast' ? -3.08 : -1.18
  const v = (a: number, b: number, c = 0): Point => [x + size * a, level + size * b, z + size * c]
  for (let j = 0; j < 12; j++) {
    const f = j / 12,
      g = (j + 1) / 12
    const section = (fraction: number, side: number, h: number) => {
      const u = fraction * 8.2 - 4.1
      const width = side * (0.13 + 1.02 * sin(Math.PI * (0.12 + fraction * 0.88)))
      const rake = fraction > 0.5 ? 0.16 : 0.09
      return v(u * (1 - rake * (1 - h)), -0.21 + h * (0.78 + u * u * 0.019), width * (0.66 + h * 0.34))
    }
    for (const side of [-1, 1]) {
      for (const [lo, hi, tone] of [
        [0, 0.46, 0x253745],
        [0.46, 0.82, enamel],
        [0.82, 0.91, color],
        [0.91, 1, enamel],
      ]) {
        detail.face(
          section(f, side, lo),
          section(g, side, lo),
          section(g, side, hi),
          section(f, side, hi),
          tone,
        )
      }
    }
    detail.face(section(f, 1, 1), section(g, 1, 1), section(g, -1, 1), section(f, -1, 1), 0x987557)
  }
  detail.box(x - size * 0.44, level + size * 0.91, z, size * 3.57, size * 0.58, size * 1.49, enamel)
  detail.box(x - size * 0.48, level + size * 1.06, z, size * 2.7, size * 0.24, size * 1.52, 0x363c47)
  for (let i = -1; i < 2; i++)
    detail.box(
      x + size * (i * 0.91 - 0.48),
      level + size * 1.06,
      z,
      size * 0.074,
      size * 0.26,
      size * 1.54,
      enamel,
    )
  rail.rod(v(0, 0.87), v(0, 10.28), 0.064, 0.042, 0xe3e4dc)
  rail.rod(v(-3.37, 1.74), v(0, 1.74), 0.047, 0.047, 0xe3e4dc)
  for (const side of [-1, 1]) {
    detail.rod(v(side * 4, 0.89), v(0, 10.23), 0.017, 0.017, 0x657076, 3)
    const panel = (t: number, u: number): Point => {
      const a = side * ((1 - t) * (side > 0 ? 3.72 : 3.41) * u + 0.082)
      const b = 1.79 + t * (side > 0 ? 7.23 : 8.25) - Math.max(0, side) * 0.51 * u * (1 - t)
      return v(a, b, sin(u * Math.PI) * 0.61 * (1 - t))
    }
    for (let j = 0; j < 9; j++)
      for (let k = 0; k < 4; k++) {
        const f = j / 9,
          g = (j + 1) / 9,
          a = k / 4,
          b = (k + 1) / 4
        detail.face(
          panel(f, a),
          panel(f, b),
          panel(g, b),
          panel(g, a),
          j === 1 && side < 0 ? color : 0xf7f5ed,
          1.21,
        )
      }
  }
}

function bench(seg: Segment, x: number, y: number, z: number) {
  const { detail, rail } = seg
  for (const side of [-1, 1]) {
    rail.box(x + side * 0.75, y + 0.21, z, 0.096, 0.47, 0.46, 0x364148)
    rail.rod(
      [x + side * 0.77, y + 0.33, z + 0.18],
      [x + side * 0.77, y + 0.91, z + 0.34],
      0.037,
      0.034,
      0x354448,
    )
  }
  for (let i = 0; i < 5; i++) detail.box(x, y + 0.47, z - 0.244 + i * 0.115, 2.03, 0.054, 0.106, 0x966740)
  for (let i = 0; i < 3; i++)
    detail.box(x, y + 0.61 + i * 0.125, z + 0.225 + i * 0.036, 2.03, 0.109, 0.06, 0xb17d4f)
}

function overlook(seg: Segment) {
  const { bark, rail } = seg
  for (let i = 0; i < 28; i++) bark.box(0, 0.006, -6.74 - i * 0.215, 8, 0.098, 0.206, 0xedca9e, 1.77, 1.65)
  for (const x of [-3.9, 0, 3.9]) {
    bark.rod([x, -5.6, -12.2], [x, 0.03, -12.2], 0.19, 0.18, 0xc7a787)
    bark.rod([x, -3.8, -12.2], [x, 0, -9.4], 0.127, 0.127, 0xf3cb99)
  }
  for (const x of [-3.91, 3.91]) {
    for (let j = 0; j < 5; j++) rail.box(x, 0.59, -7.35 - j * 1.3, 0.078, 1.18, 0.086, 0x6e797a)
    for (const h of [0.39, 0.76, 1.16]) rail.box(x, h, -9.95, 0.069, 0.069, 5.28, 0x8d9291)
  }
  for (let i = 0; i < 5; i++) rail.box(-3.91 + i * 1.955, 0.59, -12.55, 0.076, 1.18, 0.079, 0x697375)
  for (const h of [0.39, 0.76, 1.16]) rail.box(0, h, -12.55, 7.9, 0.061, 0.061, 0x9c9d9a)
  bench(seg, 1.64, 0.066, -10.41)
  bench(seg, -1.64, 0.066, -10.41)
}

function lifeguard(seg: Segment, x: number, z: number) {
  const { detail, rail, turf } = seg
  const blue = 0x43a7ac
  const level = 1.36
  turf.occlude(x, z, 4.4, 3.8, 0.86)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const px = x + a * 1.72,
        pz = z + b * 1.64
      detail.box(px, 0, pz, 0.194, 2.8, 0.194, 0xa78154)
      detail.rod([px, -0.36, pz], [x - a * 1.72, 1.18, pz], 0.067, 0.067, 0x81644b, 5)
      detail.box(px, 1.75, pz, 0.105, 1.02, 0.105, enamel)
      detail.box(x, 2.23, pz, 3.52, 0.076, 0.08, enamel)
    }
  detail.box(x, level - 0.083, z, 3.92, 0.19, 3.84, 0x79604d)
  detail.box(x, level + 0.56, z, 2.67, 1.13, 2.45, blue)
  detail.box(x, level + 1.52, z, 2.67, 0.84, 2.45, 0x28424b)
  for (const h of [0, 1.08, 1.94]) detail.box(x, level + h, z, 2.78, 0.108, 2.57, enamel)
  for (const a of [-1, 1]) {
    for (let j = -1; j <= 1; j++)
      detail.box(x + j * 1.309, level + 1.52, z + a * 1.223, 0.083, 0.91, 0.087, enamel)
    for (let j = 0; j < 6; j++)
      detail.box(x, level + 0.18 + j * 0.157, z + a * 1.228, 2.68, 0.022, 0.016, 0x338f97)
    for (let j = 0; j < 16; j++) {
      const buoy = (k: number): Point => [
        x + 0.29 * cos((turn * k) / 16),
        level + 0.55 + 0.29 * sin((turn * k) / 16),
        z + a * 1.326,
      ]
      detail.rod(buoy(j), buoy(j + 1), 0.071, 0.071, j % 4 === 1 ? enamel : vermilion, 6, 1, false)
    }
  }
  detail.box(x, level + 2.09, z, 3.78, 0.18, 3.55, vermilion)
  detail.box(x, level + 2.21, z, 3.73, 0.072, 3.53, enamel)
  rail.rod([x + 1.46, level + 2.21, z], [x + 1.46, level + 3.88, z], 0.032, 0.022, 0x9ca7a3)
  detail.triangle(
    [x + 1.48, level + 3.84, z],
    [x + 2.53, level + 3.68, z + 0.24],
    [x + 1.48, level + 3.37, z],
    0xd8422a,
  )
  for (let i = 0; i < 8; i++)
    detail.box(x - 1.99 - i * 0.233, 1.28 - i * 0.237, z, 0.245, 0.074, 1.19, 0xb59469)
  for (const side of [-1, 1])
    detail.rod([x - 1.95, 1.2, z + 0.52 * side], [x - 3.94, -0.71, z + 0.52 * side], 0.077, 0.077, 0x81644b)
}

function parasol(seg: Segment, x: number, z: number, color: number) {
  const { detail } = seg
  const y = ground(seg.id, seg.global(x), z)
  seg.turf.occlude(x, z, 2.25, 1.79, 0.5)
  detail.rod([x, y - 0.29, z], [x, y + 2.51, z], 0.034, 0.027, enamel)
  for (let i = 0; i < 12; i++) {
    const a = (turn * i) / 12,
      b = (turn * (i + 1)) / 12
    const tip = (p: number, d: number, h: number): Point => [x + d * cos(p), y + h, z + d * sin(p)]
    const paint = i % 2 ? color : enamel
    detail.triangle(tip(a, 0, 2.46), tip(a, 0.72, 2.26), tip(b, 0.72, 2.26), paint)
    detail.face(tip(a, 0.72, 2.26), tip(a, 1.29, 1.98), tip(b, 1.29, 1.98), tip(b, 0.72, 2.26), paint)
    detail.face(tip(a, 1.29, 1.98), tip(a, 1.29, 1.84), tip(b, 1.29, 1.84), tip(b, 1.29, 1.98), paint)
  }
  for (const side of [-1, 1]) {
    const px = x + 0.67 * side
    detail.box(px, y + 0.23, z, 0.61, 0.15, 1.39, enamel)
    detail.box(px, y + 0.14, z, 0.55, 0.28, 1.17, 0x8d7453)
    detail.face(
      [px - 0.31, y + 0.28, z + 0.69],
      [px + 0.31, y + 0.28, z + 0.69],
      [px + 0.31, y + 0.79, z + 1.19],
      [px - 0.31, y + 0.79, z + 1.19],
      color,
    )
  }
}

export function shoreline(seg: Segment) {
  const { id, index } = seg
  if (seg.overlook) overlook(seg)
  if (id === 'coast') {
    if (index === 0) beacon(seg)
    if (index === 1) sloop(seg, -4, -89, 1.17, 0xca4527)
    if (index === 7) sloop(seg, 10, -72, 1.08, 0x175181)
  }
  if (id === 'beach') {
    if (index === 0 || index === 5) lifeguard(seg, index === 0 ? 16 : -11, -17)
    if (index === 1 || index === 7)
      sloop(seg, 6, index === 1 ? -89 : -74, 1.02, index === 1 ? 0x355683 : 0xd66346)
    if (index % 3 === 1 || index === 3) {
      for (let i = 0; i < 4; i++)
        parasol(seg, -17 + i * 9, -15.5 - i * 0.75, index === 1 ? 0xca4c30 : 0x37939b)
    }
    if (index % 2 === 0) bench(seg, -5, 0.163, -9.29)
    if (index % 2 === 1) bench(seg, 15, 0.163, -9.29)
  }
}
