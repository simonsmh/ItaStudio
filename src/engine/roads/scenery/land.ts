import * as T from 'three'
import { ease, limit, period, turn } from './geometry'
import type { District, Segment } from './materials'

const sin = Math.sin
const loopDistance = (d: number) => Math.abs(d - 384 * Math.round(d / 384))

// The primary terrain and every detail on it use this same continuous function.
// All longitudinal frequencies are integer multiples of 1 / 384 metres.
export function revetmentHeight(x: number) {
  return 3.23 + 0.94 * sin(3 * x * period + 0.82) + 0.49 * sin(5 * x * period - 1.3)
}

export function ground(id: District, globalX: number, z: number) {
  const r = Math.abs(z)
  const a = globalX * period
  const side = z > 0 ? 1 : -1
  const shoulder = ease(6.6, 8.4, r)
  const rise = ease(8, 20, r)
  const wave = sin(4 * a + z * 0.07) + 0.48 * sin(9 * a - z * 0.22) + 0.17 * sin(24 * a + z * 0.4)
  const grain = sin(69 * a + z * 0.54) * sin(43 * a - z * 0.31) + 0.57 * sin(92 * a + 0.8 * z)
  let y = -0.025 + shoulder * (0.043 * grain - 0.07)
  if (id === 'pass') {
    // The outer elevation bands have a wider sample spacing. Filter their
    // detail before sampling to avoid false knife-edge summits on the valley rim.
    const wide = sin(3 * a + 0.029 * z) + 0.51 * sin(6 * a - 0.056 * z) + 0.14 * sin(14 * a + 0.094 * z)
    const lo = 1 - ease(18, 64, r)
    const canopy = wide * (1 - lo) + wave * lo
    if (z > 0) {
      // Graded road cut, rising above a battered concrete retaining wall.
      return (
        y +
        revetmentHeight(globalX) * ease(8.35, 10.35, r) +
        ease(10.3, 32, r) * (7.3 + canopy * 2.75 + 0.54 * grain * lo) +
        ease(18, 91, r) * (14 + 6.2 * canopy + 1.2 * grain * lo) -
        ease(87, 114, r) * 17
      )
    }
    // Level forecourts blend into the valley in both dimensions.
    const pad = Math.max(
      ease(11, 5, loopDistance(globalX - 8)) * ease(31, 25, r),
      ease(18, 13, loopDistance(globalX + 100)) * ease(20, 15, r),
      ease(22, 17, loopDistance(globalX + 192)) * ease(30, 24, r),
    )
    const ravine = ease(8, 53, r) * (-9.7 + canopy * 1.9 + 0.43 * grain * lo)
    const shoulderHill = ease(46, 93, r) * (14.5 + canopy * 5.47 + grain * 0.35)
    return -0.035 + (1 - pad) * (y + ravine + shoulderHill - ease(87, 114, r) * 14)
  }
  if (id === 'beach') {
    if (z < 0) {
      const dune = ease(10, 14, r) * ease(19, 13, r)
      return (
        y +
        0.095 * shoulder +
        dune * (0.24 + 0.17 * wave) -
        Math.max(0, r - 12) * (0.119 + 0.009 * sin(2 * a)) +
        rise * (0.12 * wave + 0.03 * grain)
      )
    }
    return y + 0.115 * shoulder + rise * (0.44 + 0.28 * wave) + ease(21, 94, r) * (4 + 2.6 * wave)
  }
  if (id === 'coast' && z < 0) {
    return y + shoulder * 0.03 - ease(7.95, 16.2 + wave, r) * (5.6 + 0.44 * wave) + rise * grain * 0.35
  }
  if (id === 'alps') {
    const knoll = sin(3 * a + side * 2.75) + 0.64 * sin(6 * a + z * 0.09)
    y +=
      shoulder * 0.14 + rise * (0.54 + 0.49 * wave) + ease(13, 48, r) * (2.1 + 2.4 * knoll + 0.38 * grain)
    y += ease(40, 118, r) * (6 + 2.38 * wave + 0.98 * grain)
  } else {
    const cut = z > 0
    const cliff = id === 'coast'
    const strength = cut ? 0.5 + 0.5 * ease(-1, 0.18, sin(2 * a + 1.6) + 0.29 * sin(7 * a)) : 0.22
    const scarp = ease(cliff ? 8 : 9, cliff ? 16 : 24, r)
    const rocks =
      sin(17 * a + 0.42 * z) * 0.6 +
      sin(32 * a - 0.55 * z) * 0.43 +
      sin(51 * a + 0.48 * z) * 0.29 +
      grain * 0.48
    y += scarp * strength * ((cliff ? 7.8 : 5.4) + wave * 2.45 + rocks)
    y += ease(11, 57, r) * strength * (8 + wave * 4.1 + rocks * 0.65)
    y += ease(38, 98, r) * (0.6 + strength) * (6 + wave * 2.7 + rocks)
    y -= strength * (cliff ? 0.27 : 0.35) * scarp * sin(3.2 * y - 0.085 * z)
    if (!cut)
      y *= 1 - 0.82 * ease(0.76, 0.986, Math.cos(a - 9 * period)) * ease(34, 69, r) * ease(112, 93, r)
  }
  // The final ring falls behind the foothills instead of ending in a visible edge.
  return y - ease(87, 114, r) * 14
}

function profile(id: District, side: number) {
  const steps = [
    6.56, 6.82, 7.17, 7.65, 8, 8.45, 9, 9.65, 10.3, 11, 11.7, 12.5, 13.3, 14.2, 15.2, 16.4, 17.6, 19, 20.5,
    22, 24, 26, 28.5,
  ]
  if (side < 0 && (id === 'beach' || id === 'coast')) return steps
  return steps.concat([31, 34, 37, 40, 43, 47, 51, 56, 61, 66, 72, 79, 87, 95, 104, 114])
}

// Anchor plants to the actual rendered triangle. On rocky cuttings the original
// continuous function can be a metre above the linear interpolation of a slope.
export function surface(seg: Segment, x: number, z: number) {
  const grid = seg.grids[z > 0 ? 1 : 0]
  const r = Math.abs(z)
  if (!grid || x < -24 || x > 24 || r < grid.steps[0] || r > grid.steps[grid.steps.length - 1]) {
    return ground(seg.id, seg.global(x), z)
  }
  const { steps, heights } = grid
  let j = 0
  while (steps[j + 1] < r) j++
  // At the right seam sample the last triangle with u=1. Falling back to
  // the analytic height there gives a different answer between profile rows.
  const column = Math.min(23, Math.floor(x))
  const i = column + 24 + 49 * j
  const u = x - column,
    v = (r - steps[j]) / (steps[j + 1] - steps[j])
  if (u + v <= 1) return heights[i] * (1 - u - v) + heights[i + 1] * u + heights[i + 49] * v
  return heights[i + 50] * (u + v - 1) + heights[i + 1] * (1 - v) + heights[i + 49] * (1 - u)
}

function slopes(seg: Segment, side: number) {
  const { id, turf, stone } = seg
  const wall = side > 0 && (id === 'coast' || id === 'hills')
  const beach = id === 'beach'
  const alps = id === 'alps'
  const coast = id === 'coast'
  const heights = profile(id, side)
  const start = wall ? 5 : heights.length
  const intervals = 48
  const stride = intervals + 1
  const paint = new T.Color()
  const grid = new Float32Array(stride * heights.length)
  seg.grids[side > 0 ? 1 : 0] = { steps: heights, heights: grid }
  for (let j = 0; j < heights.length; j++) {
    for (let i = 0; i < stride; i++)
      grid[j * stride + i] = ground(id, seg.global(i - 24), side * heights[j])
  }
  for (let j = 0; j < heights.length; j++) {
    const r = heights[j],
      z = side * r
    for (const rock of j === start ? [false, true] : [j > start]) {
      const out = rock ? stone : turf
      for (let i = 0; i <= intervals; i++) {
        const x = i - 24
        const gx = seg.global(x)
        const p = j * stride + i
        const y = grid[p]
        const before = i === 0 ? ground(id, gx - 1, z) : grid[p - 1]
        const after = i === intervals ? ground(id, gx + 1, z) : grid[p + 1]
        const lo = Math.max(j - 1, 0),
          hi = Math.min(j + 1, heights.length - 1)
        const dx = (before - after) * 0.5
        const dz = (side * (grid[lo * stride + i] - grid[hi * stride + i])) / (heights[hi] - heights[lo])
        const wave =
          0.5 +
          0.25 * sin(9 * gx * period + z * 0.31) +
          0.18 * sin(23 * gx * period - z * 0.13) +
          0.07 * sin(89 * gx * period + z)
        const steep = limit(Math.hypot(dx, dz) * 0.5)
        let light = 0.87 + 0.38 * wave
        let scale = 4
        if (rock) {
          paint.setHex(coast ? 0xdee3e3 : 0xeba983)
          light *= (coast ? 1.75 : 1.44) * (0.68 + 0.57 * steep)
          scale = 6
        } else if (id === 'pass') {
          const valley = ease(12, 47, r)
          paint.setRGB(
            0.78 + 0.43 * wave - 0.76 * valley,
            0.84 + 0.26 * wave + 0.22 * valley,
            0.87 + 0.33 * wave + 0.81 * valley,
          )
          light *= 0.88 + 0.32 * wave
          scale = 6.5
        } else if (alps) {
          paint.setRGB(0.52 + 0.45 * wave, 1.12 + wave * 0.3, 1.19 + 0.61 * wave)
          scale = 8
          light *= 1.21
        } else if (beach) {
          const wet = side < 0 ? ease(17.7, 22.4, r) : 0
          const dunes = side > 0 ? ease(12, 19, r + 2.2 * wave) : 0
          paint.setRGB(1.75 - 1.53 * dunes, 1.69 - dunes * (0.88 + 0.22 * wave), 1.62 - dunes * 1.17)
          light *= 1.21 - wet * 0.74
          scale = 3.2
        } else if (coast) {
          paint.setHex(0x9aafa1)
          light *= 1.29
        } else {
          paint.setRGB(1.1 + wave * 0.25, 0.93 + 0.1 * wave, 0.68 + wave * 0.1)
          light *= 1.22
        }
        if (!rock) light *= 0.65 + 0.35 * ease(6.6, 7.45, r)
        const stretch = rock ? 0.91 : 0.23
        const skew = rock ? wave * 0.93 : 0
        const idx = out.vertex(
          x,
          y,
          z,
          (gx + skew) / scale,
          (r + y * stretch + 0.39 * skew) / scale,
          paint,
          light,
        )
        out.normal(dx, 1, dz)
        if (i > 0 && j > (rock ? start : 0)) {
          if (side > 0) out.quad(idx - stride - 1, idx - 1, idx, idx - stride)
          else out.quad(idx - stride - 1, idx - stride, idx, idx - 1)
        }
      }
    }
  }
}

// Rounded fault planes and chipped edges. Vertices remain shared across tiers for
// smooth shading; the normal texture carries the fine rock fractures at close range.
export function outcrop(
  seg: Segment,
  x: number,
  z: number,
  rx: number,
  rz: number,
  height: number,
  base: number,
) {
  if (seg.occupied(x, z, Math.max(rx, rz))) return
  const { rnd, stone, id } = seg
  const coast = id === 'coast'
  const desert = id === 'hills'
  if (coast && z < -9 && -z < 31 && base + height > -3.27 && rx > 0.32) {
    const exposed = 0.45 + 0.55 * ease(-3.26, -3.08 + height * 0.57, base + height)
    seg.tidalRocks.push([x, -z, rx * exposed, rz * exposed])
  }
  const color = desert ? 0xf1aa80 : coast ? 0xcfddde : 0xacc7ee
  const light = rnd(0.81, 1.42) * (coast ? 1.86 : desert ? 1.36 : 1.46)
  const sx = rnd(-0.24, 0.24),
    sz = rnd(-0.19, 0.19)
  const yaw = rnd(0, turn)
  const detailed = rx > 1.35
  const sides = detailed ? 11 : 6
  const bands = detailed ? 6 : 3
  const phase = rnd(0, turn)
  const uvScale = ((rx + rz) * Math.PI) / 3.2
  for (let j = 0; j <= bands; j++) {
    const f = j / bands
    const radius = Math.pow(Math.max(0, 1 - Math.abs((f - 0.28) / 0.72) ** (desert ? 4 : 2.5)), 0.48)
    for (let i = 0; i <= sides; i++) {
      const a = (turn * i) / sides + yaw
      const chip = 1 + 0.11 * sin(3 * a + phase) + 0.06 * sin(7 * a + f) + 0.08 * sin(5 * a + phase - f * 3)
      const length = radius * chip
      const px = x + rx * (sx * f + Math.cos(a) * length)
      const pz = z + rz * (sz * f + sin(a) * length)
      let py =
        base +
        height *
          (f + radius * (0.066 * sin(3 * a + phase + f) + 0.056 * sin(7 * a - f * 3) + sx * sin(a) * 0.3))
      if (j === 0) py = Math.min(py, surface(seg, px, pz) - 0.19)
      const damp = coast && z < 0 ? 0.47 + 0.53 * ease(-3.1, -2.28, py + 0.1 * sin(a * 4)) : 1
      const n = stone.vertex(
        px,
        py,
        pz,
        (i / sides) * uvScale,
        py / 3.2,
        color,
        damp * light * (0.55 + 0.47 * f),
      )
      if (i > 0 && j > 0) stone.quad(n - sides - 2, n - 1, n, n - sides - 1)
    }
  }
  if (rx > 0.4) {
    seg.stone.occlude(x, z, rx * 1.67, rz * 1.63, 0.65)
    seg.turf.occlude(x, z, rx * 1.66, rz * 1.66, 0.68)
  }
}

export function terrain(seg: Segment) {
  const { id, rnd } = seg
  for (const side of [1, -1]) {
    slopes(seg, side)
    const high = side > 0 && (id === 'coast' || id === 'hills')
    const shore = id === 'coast' && side < 0
    const alpine = id === 'alps'
    const count = high ? 24 : shore ? 19 : alpine ? 9 : id === 'beach' ? 0 : 7
    for (let j = 0; j < count; j++) {
      const x = rnd(-23, 23)
      const size = high ? rnd(0.4, 3.35) : shore ? rnd(0.4, 2.4) : alpine ? rnd(0.23, 1.56) : rnd(0.4, 2.65)
      const r = high ? rnd(9.4 + size, 22) : shore ? rnd(9 + size, 17) : rnd(12, 39)
      const z = side * r
      const height = size * rnd(0.52, high ? 2.07 : 1.21)
      const y = surface(seg, x, z)
      outcrop(seg, x, z, size, size * rnd(0.72, 1.3), height, y - height * 0.33)
    }
    if (high)
      for (let i = 0; i < 53; i++) {
        const x = rnd(-23.8, 23.8),
          r = rnd(8.48, 12.7),
          z = side * r
        const size = rnd(0.17, 0.82)
        const y = surface(seg, x, z)
        outcrop(seg, x, z, size * 1.31, size * 0.91, size * rnd(0.79, 2.1), y - size * 0.36)
      }
    if (id === 'beach') continue
    for (let i = 0; i < 34; i++) {
      const x = rnd(-23.9, 23.9),
        r = rnd(7.03, 10),
        z = r * side
      const size = rnd(0.03, 0.26)
      const y = surface(seg, x, z)
      outcrop(seg, x, z, size, size * 0.78, size * rnd(0.56, 1.18), y - size * 0.33)
    }
  }
}
