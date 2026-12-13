import { period, turn, type Point } from './geometry'
import { outcrop, surface } from './land'
import type { Segment } from './materials'

const sin = Math.sin,
  cos = Math.cos
const plaster = 0xf0e9d7
const cedar = 0x775138

function house(seg: Segment, x: number, z: number) {
  const { detail, pavement, bark, rail, lamps, turf } = seg
  const beach = seg.id === 'beach'
  const side = z > 0 ? -1 : 1
  const y = surface(seg, x, z) + 0.34
  const w = beach ? 10.8 : 8.3,
    d = beach ? 8.2 : 8.9
  const villa = (seg.index + (x > 0 ? 1 : 0)) % 3
  const tint = beach ? [0xf2f0e9, 0xe9cbb9, 0xcde0dd][villa] : 0xe6d2b4
  const wood = beach ? [0x3e716f, 0x895744, 0x31597d][villa] : 0x315b49
  const front = z + side * d * 0.5
  const roof = beach ? 0xc5c0ae : 0x753e2d
  const trim = beach ? plaster : cedar
  turf.occlude(x, z, w * 0.92, d * 0.87, 0.82)
  pavement.box(x, y - 1.52, z, w + 0.37, 3.24, d + 0.37, 0x988c7f, 1.18, 3.9)
  pavement.box(x, y + 1.37, z, w, 2.78, d, tint, 1.82, 4.2)
  if (beach) pavement.box(x, y + 4.07, z, w, 2.65, d, tint, 1.38, 4.2)
  else bark.box(x, y + 4.07, z, w, 2.65, d, 0xefb783, 1.56, 2.15)
  detail.box(x, y + 2.75, z, w + 0.38, 0.2, d + 0.38, trim)
  for (const dir of [-1, 1]) {
    const gx = x + dir * w * 0.5
    detail.box(gx, y + 2.69, front, 0.22, 5.38, 0.18, trim)
    for (let j = -1; j <= 1; j++)
      for (const h of [1.52, 4.19]) {
        const cz = z + j * d * 0.301
        detail.box(gx, y + h, cz, 0.11, 1.64, 1.26, trim)
        detail.box(gx + dir * 0.08, y + h, cz, 0.08, 1.45, 1.07, 0x37404a)
        detail.box(gx + dir * 0.14, y + h, cz, 0.055, 1.57, 0.064, trim)
      }
  }
  for (const h of [1.52, 4.19]) {
    const glass = seg.style.night ? lamps : detail
    const count = beach ? 4 : 3
    const width = beach ? 1.7 : 1.16
    for (let i = 0; i < count; i++) {
      const cx = x + ((i + 0.5) / count - 0.5) * w * 0.92
      const door = h < 2 && i === 1
      const sy = door ? y + 1.18 : y + h
      const height = door ? 2.28 : 1.54
      detail.box(cx, sy, front, width + 0.23, height + 0.17, 0.22, beach ? plaster : 0x593a2a)
      const depth = front + side * 0.15,
        left = cx - width * 0.5,
        right = cx + width * 0.5
      const lower = sy - height * 0.5,
        upper = sy + height * 0.5
      const bottom = seg.style.night ? 0xffcf8e : 0x293738
      const sky = seg.style.night ? 0xffac52 : 0x6994a7
      const start = glass.vertex(left, lower, depth, 0, 0, bottom)
      glass.vertex(right, lower, depth, 1, 0, bottom)
      glass.vertex(right, upper, depth, 1, 1, sky)
      glass.vertex(left, upper, depth, 0, 1, sky)
      glass.quad(start, start + 1, start + 2, start + 3)
      for (let k = -1; k <= 1; k++) {
        detail.box(cx + k * width * 0.48, sy, front + side * 0.167, 0.062, height, 0.062, plaster)
      }
      detail.box(cx, sy + 0.12, front + side * 0.169, width, 0.057, 0.042, plaster)
      detail.box(cx, sy - height * 0.5, front + side * 0.138, width + 0.49, 0.097, 0.285, plaster)
      if (door) {
        for (let k = 0; k < 4; k++)
          pavement.box(
            cx,
            y - 0.09 - k * 0.17,
            front + side * (0.31 + k * 0.34),
            2.08,
            0.24,
            0.36,
            0xb3afa4,
          )
      } else if (!beach) {
        for (const sign of [-1, 1]) {
          detail.box(cx + sign * (width * 0.5 + 0.332), sy, front + side * 0.047, 0.396, 1.65, 0.093, wood)
        }
        detail.box(cx, sy - 0.91, front + side * 0.18, 1.49, 0.21, 0.27, 0x8b4e36)
        detail.box(cx, sy - 0.79, front + side * 0.19, 1.5, 0.11, 0.28, 0x405932)
        for (let k = 0; k < 7; k++) {
          const px = cx + (k - 3) * 0.194
          detail.box(
            px,
            sy - 0.73 + sin(k * 2.1) * 0.037,
            front + side * 0.29,
            0.127,
            0.137,
            0.166,
            k % 3 ? 0xe13838 : 0xf3a593,
          )
        }
      }
    }
  }
  const deck = front + side * 0.59
  detail.box(x, y + 2.72, deck, w * 0.96, 0.24, 1.63, trim)
  detail.box(x, y + 3.84, deck + side * 0.74, w * 0.966, 0.112, 0.122, wood)
  for (let j = 0; j <= 24; j++) {
    const cx = x + (j / 24 - 0.5) * w * 0.94
    detail.box(cx, y + 3.31, deck + side * 0.74, beach ? 0.06 : 0.16, 0.99, 0.089, trim)
  }
  for (const sign of [-1, 1]) {
    detail.box(x + sign * w * 0.455, y + 1.32, deck + side * 0.64, 0.23, 2.65, 0.22, trim)
    detail.box(x + sign * w * 0.455, y + 3.83, deck, 0.105, 0.12, 1.53, wood)
  }
  if (beach) {
    detail.box(x, y + 5.49, z, w + 1.54, 0.25, d + 1.91, plaster)
    detail.box(x, y + 5.78, z, w + 0.97, 0.39, d + 1.21, roof)
    for (let k = 0; k < 12; k++)
      detail.box(x + (k - 5.5) * 0.92, y + 5.25, deck + 0.56 * side, 0.149, 0.141, 2.88, wood)
    for (const sign of [-1, 1]) {
      detail.box(x + sign * w * 0.455, y + 4.06, deck + side * 0.64, 0.12, 2.7, 0.12, plaster)
    }
    return
  }
  // Timber gable with overhanging eaves, ridge flashing, gutters and chimney.
  const rise = y + 7.89
  for (const sign of [-1, 1]) {
    const end = z + sign * d * 0.5
    detail.triangle([x - w * 0.5, y + 5.38, end], [x + w * 0.5, y + 5.38, end], [x, rise, end], cedar)
    detail.box(x, y + 5.94, end, 0.92, 0.87, 0.08, 0x344350)
    detail.box(x, y + 5.94, end, 0.068, 0.88, 0.12, plaster)
    const eave = x + sign * (w * 0.5 + 0.88)
    const depth = d * 0.5 + 1.23
    const top = y + 5.08
    detail.face(
      [x, rise, z - depth],
      [x, rise, z + depth],
      [eave, top, z + depth],
      [eave, top, z - depth],
      roof,
    )
    detail.box(eave, top - 0.064, z, 0.134, 0.24, depth * 2, cedar)
    rail.box(eave + sign * 0.077, top - 0.1, z, 0.14, 0.123, depth * 2, 0x777574)
    for (let k = 0; k <= 10; k++) {
      const p = z + (k / 5 - 1) * depth
      detail.rod([x, rise, p], [eave, top, p], 0.068, 0.066, 0x90523b, 5)
    }
  }
  const cx = x + 0.26 * w,
    cz = z - 0.19 * d
  pavement.box(cx, rise - 0.67, cz, 0.73, 3.43, 0.76, 0xcba577)
  detail.box(cx, rise + 1.12, cz, 0.95, 0.17, 0.96, 0x5f554c)
}

// A wind-eroded sandstone window, with a rough annular cross section. The gap is
// open geometry, so the distant mountains and sky remain visible through it.
function arch(seg: Segment, x: number, z: number) {
  const { stone, rnd } = seg
  const base = surface(seg, x, z) - 2.35
  const count = 34,
    sides = 14
  for (let j = 0; j <= count; j++) {
    const a = ((j / count) * 1.4 - 0.2) * Math.PI
    const lateral = cos(a)
    const arc = sin(a)
    const thickness = 1.52 + 2.23 * lateral ** 4 + 0.33 * sin(7 * a) + 0.24 * sin(12 * a)
    for (let i = 0; i <= sides; i++) {
      const b = (turn * i) / sides
      const r = thickness * (1 + 0.13 * sin(3 * b - 1.1 * a) + 0.083 * sin(7 * b + 6 * a))
      const px = x + lateral * (11.7 + r * cos(b)) + 0.45 * sin(a * 11)
      const pz = z + sin(b) * r * 1.59 + 2.62 * sin(a * 2)
      const py = base + 3.2 + arc * (8.8 + r * cos(b)) + 0.22 * sin(a * 21)
      const tint = 0xd78957
      const k = stone.vertex(
        px,
        py,
        pz,
        (px + 0.41 * pz) / 5,
        py / 4,
        tint,
        1.27 + 0.18 * arc + 0.06 * sin(py),
      )
      if (i && j) stone.quad(k - sides - 2, k - sides - 1, k, k - 1)
    }
  }
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 9; j++) {
      const gx = x + sign * rnd(9.2, 15)
      const gz = z + rnd(-5.1, 5.1)
      const h = rnd(6, 13)
      outcrop(seg, gx, gz, rnd(2.7, 5.6), rnd(2.8, 4.8), h, base - 2.5)
    }
  }
}

function powerlines(seg: Segment) {
  const { bark, detail } = seg
  const z = -10.23
  const height = (x: number) => 8.57 + 0.26 * sin(period * seg.global(x) * 3)
  const top = height(-24)
  bark.rod([-24, -1, z], [-24, top, z], 0.164, 0.108, 0xc5996f, 7, 1, false, 0, 3)
  detail.box(-24, top - 0.47, z, 0.13, 0.18, 2.77, 0x78583c)
  for (let j = -1; j <= 1; j++) {
    const offset = z + j * 1.15
    const crown = j === 0 ? 0.35 : 0
    const point = (t: number): Point => {
      const x = t * 48 - 24
      return [x, height(x) - 0.12 + crown - 3.06 * t * (1 - t), offset]
    }
    detail.rod([-24, top - 0.44, offset], point(0), 0.058, 0.071, 0x454346, 5)
    for (let i = 0; i < 12; i++)
      detail.rod(point(i / 12), point((i + 1) / 12), 0.014, 0.014, 0x35312e, 3, 1, false)
  }
}

export function landmarks(seg: Segment) {
  const { id, index } = seg
  for (const [x, z] of seg.buildings) house(seg, x, z)
  if (id === 'hills') {
    powerlines(seg)
    if (index === 0) arch(seg, 9, -78)
  }
}
