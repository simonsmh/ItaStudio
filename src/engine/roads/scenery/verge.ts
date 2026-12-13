import { turn, type Point } from './geometry'
import type { Segment } from './materials'

function lamp(seg: Segment, x: number, side: number) {
  const { rail, detail, lamps, id, style } = seg
  const beach = id === 'beach'
  const pole = beach ? 0x445550 : 0x7e8788
  const h = beach ? 5.45 : 6.9
  const z = side * (beach ? 7.22 : 7.58)
  rail.rod([x, 0, z], [x, h - 0.34, z], 0.103, 0.054, pole, 9)
  rail.rod([x, 0.04, z], [x, 0.6, z], 0.147, 0.125, pole, 9)
  rail.rod([x, 0.57, z], [x, 0.66, z], 0.143, 0.135, 0xb9ac89, 9)
  detail.box(x, 0.16, z, 0.38, 0.31, 0.38, 0x87817b)
  let last: Point = [x, h - 0.38, z]
  for (let i = 1; i <= 5; i++) {
    const a = (i * Math.PI) / 10
    const next: Point = [x, h - 0.38 + 0.63 * Math.sin(a), z - side * 0.72 * (1 - Math.cos(a))]
    rail.rod(last, next, 0.055, 0.055, pole, 6, 1, false)
    last = next
  }
  const head = z - 1.88 * side
  rail.rod(last, [x, h + 0.25, head], 0.055, 0.044, pole, 7)
  rail.box(x, h + 0.24, head, 0.38, 0.126, 0.94, pole)
  rail.box(x, h + 0.32, head, 0.3, 0.08, 0.62, pole)
  lamps.box(x, h + 0.158, head, 0.322, 0.062, 0.74, style.night ? 0xffdb9b : 0xfff4d5, style.night ? 5 : 1)
  seg.lights.push({
    x,
    y: h + 0.11,
    z: head,
    color: beach ? 0xffbf72 : 0xffdfa5,
    power: beach ? 41 : 53,
    radius: beach ? 12 : 15,
  })
}

function gap(seg: Segment): [number, number] | undefined {
  if (seg.overlook || (seg.id === 'coast' && seg.index === 2)) return [-4, 4]
  if (seg.id === 'pass') {
    if (seg.index === 0) return [4, 12]
    if (seg.index === 2) return [-16, 8]
    if (seg.index === 4) return [-16, 16]
  }
}

// Pressed W-section steel, lapped seams, posts and discrete reflective tabs.
function barrier(seg: Segment, side: number) {
  const { rail, detail, lamps } = seg
  const z = 7.29 * side
  const finish = seg.id === 'pass' ? 0xf3f2e6 : seg.id === 'hills' ? 0xa5866a : 0xc2c6cb
  // Returned end treatments and black/yellow approach reflectors on either
  // side of each break in the rail. Gaps stay aligned with their forecourts.
  const opening = gap(seg)
  if (opening && seg.id !== 'hills') {
    for (const [j, x] of opening.entries()) {
      const dir = j === 0 ? 1 : -1
      const end = x + dir * 0.262
      rail.box(x, 0.36, z - 0.066, 0.136, 0.949, 0.201, 0x878c88)
      rail.box(x, 0.632, z - 0.026, 0.162, 0.379, 0.187, 0xabb1b0)
      rail.face(
        [x, 0.46, z + 0.056],
        [x, 0.811, z + 0.056],
        [end, 0.811, z - 0.124],
        [end, 0.46, z - 0.124],
        finish,
      )
      rail.face(
        [end, 0.46, z - 0.124],
        [end, 0.811, z - 0.124],
        [end, 0.811, z - 0.286],
        [end, 0.46, z - 0.286],
        finish,
      )
      detail.box(x, 0.882, z - 0.066, 0.143, 0.148, 0.197, 0x373734)
      lamps.box(x, 0.882, z - 0.066, 0.159, 0.095, 0.142, 0xffcb57)
    }
  }
  const profile = [
    [0.46, 0.03],
    [0.49, -0.045],
    [0.55, -0.063],
    [0.61, 0.006],
    [0.66, 0.006],
    [0.72, -0.063],
    [0.78, -0.045],
    [0.81, 0.03],
  ]
  for (let x = -24; x < 24; x += 4) {
    if (opening && x >= opening[0] && x < opening[1]) continue
    if (seg.id === 'coast' && (seg.index === 3 || seg.index === 6)) continue
    for (let i = 1; i < profile.length; i++) {
      const [y0, a] = profile[i - 1],
        [y1, b] = profile[i]
      rail.face(
        [x, y0, z + a * side],
        [x + 4, y0, z + a * side],
        [x + 4, y1, z + b * side],
        [x, y1, z + b * side],
        finish,
        0.79 + 0.2 * (i % 2),
      )
    }
    rail.box(x, 0.633, z - side * 0.064, 0.034, 0.34, 0.006, 0x949696)
    for (const p of [x, x + 2]) {
      rail.box(p, 0.3, z + 0.104 * side, 0.116, 0.99, 0.15, 0x747779)
      rail.box(p, 0.765, z + 0.104 * side, 0.155, 0.09, 0.175, 0x9a9d9f)
      for (const h of [0.535, 0.728]) rail.box(p, h, z - 0.069 * side, 0.045, 0.041, 0.026, 0x797976)
    }
    if (x % 12 === 0) {
      detail.box(x, 0.85, z + 0.05 * side, 0.087, 0.18, 0.16, 0x52504d)
      lamps.box(x, 0.891, z + 0.05 * side, 0.096, 0.083, 0.144, side > 0 ? 0xffb442 : 0xffecdc)
    }
  }
}

function fence(seg: Segment, side: number) {
  const { bark, detail } = seg
  const z = 9.12 * side
  for (let x = -24; x < 24; x += 3) {
    bark.box(x, 0.46, z, 0.137, 1.3, 0.13, 0xfcc599, 1.45, 0.93)
    for (const h of [0.37, 0.81]) {
      bark.box(x + 1.5, h, z - 0.083 * side, 3.01, 0.12, 0.048, 0xffd7a9, 1.84, 0.91)
      detail.box(x, h, z - 0.113 * side, 0.033, 0.038, 0.018, 0x786957)
    }
  }
}

function bollards(seg: Segment, side: number) {
  for (let x = -20; x < 24; x += 16) {
    const z = side * 7.22
    seg.detail.box(x, 0.496, z, 0.113, 1.08, 0.125, 0xf2ecdf)
    seg.detail.box(x, 0.827, z, 0.118, 0.223, 0.13, 0x22252c)
    seg.lamps.box(x, 0.827, z, 0.125, 0.143, 0.064, side < 0 ? 0xfff4d5 : 0xff9c2e)
  }
}

function sidewalk(seg: Segment, side: number) {
  const { pavement, rnd, detail } = seg
  const width = 3.78
  const z = (6.6 + width * 0.5) * side
  pavement.box(0, 0.04, z, 48, 0.17, width, 0xa9a49c, 1, 2)
  for (let x = -24; x < 24; x += 1.5) {
    const tone = rnd(0.88, 1.08)
    pavement.box(x + 0.75, 0.037, side * 6.746, 1.484, 0.27, 0.29, 0xfaf6ed, tone, 1.9)
    pavement.box(x + 0.75, 0.107, z + 0.14 * side, 1.493, 0.106, width - 0.31, 0xece3d7, tone, 1.6)
    if (x % 12 === 0) {
      detail.box(x + 0.75, 0.176, 6.77 * side, 0.47, 0.009, 0.136, 0x55504a)
      for (let k = -5; k <= 5; k++)
        detail.box(x + 0.75 + k * 0.04, 0.183, 6.77 * side, 0.025, 0.007, 0.119, 0x252729)
    }
  }
  if (side < 0)
    for (let x = -23; x < 24; x += 4) {
      detail.rod([x, 0.12, z - 0.94], [x, 0.87, z - 0.94], 0.059, 0.052, 0x526163, 7)
      seg.lamps.rod([x, 0.73, z - 0.94], [x, 0.812, z - 0.94], 0.055, 0.055, 0xffdd8c, 7)
    }
}

function sign(seg: Segment, x: number, side: number, kind: 'route' | 'view' | 'speed' | 'marker') {
  const { rail, detail, signs } = seg
  const z = side * 8.06
  const large = kind === 'route' || kind === 'view'
  const w = large ? 2.12 : 0.89
  const h = large ? 1.06 : 0.89
  const y = large ? 2.54 : 1.98
  const ub = kind === 'view' ? 0.5 : kind === 'marker' ? 0.5 : 0
  const vb = large ? 0.5 : 0
  const uw = large ? 0.5 : 0.25
  const face = side < 0 ? 1 : -1
  const x0 = x + 0.046 * face
  for (const dz of large ? [-0.69, 0.69] : [0])
    rail.rod([x, -0.1, z + dz], [x, y + 0.36, z + dz], 0.046, 0.043, 0xbfc2c5)
  if (kind === 'speed') {
    for (let j = 0; j < 24; j++) {
      const a = (turn * j) / 24,
        b = (turn * (j + 1)) / 24
      const vertices = [a, b].map((theta) => [Math.cos(theta) * 0.499, Math.sin(theta) * 0.499])
      const i = signs.vertex(x0, y, z, 0.125, 0.25, 0xffffff)
      for (const [u, v] of vertices)
        signs.vertex(x0, y + h * v, z - w * face * u, 0.125 + 0.25 * u, 0.25 + 0.5 * v, 0xffffff)
      signs.tri(i, i + 1, i + 2)
    }
  } else {
    detail.box(x, y, z, 0.084, h + 0.02, w + 0.02, 0xb1b7ba)
    const i = signs.vertex(x0, y - h * 0.5, z + w * 0.5 * face, ub, vb, 0xffffff)
    signs.vertex(x0, y - h * 0.5, z - w * 0.5 * face, ub + uw, vb, 0xffffff)
    signs.vertex(x0, y + h * 0.5, z - w * 0.5 * face, ub + uw, vb + 0.5, 0xffffff)
    signs.vertex(x0, y + h * 0.5, z + w * 0.5 * face, ub, vb + 0.5, 0xffffff)
    signs.quad(i, i + 1, i + 2, i + 3)
  }
}

export function verge(seg: Segment) {
  const { id, index } = seg
  const beach = id === 'beach'
  for (const side of [-1, 1]) {
    if (beach) sidewalk(seg, side)
    else if (id === 'alps') {
      bollards(seg, side)
      if (side > 0 || index === 2 || index === 3) fence(seg, side)
    } else {
      if (side < 0) barrier(seg, side)
      else bollards(seg, side)
    }
  }
  lamp(seg, -13, index % 2 === 0 ? 1 : -1)
  if (id === 'pass') return
  if (beach) lamp(seg, 11, index % 2 === 0 ? -1 : 1)
  if (index === 0) sign(seg, -18, -1, 'route')
  if (index === 2 || index === 6) sign(seg, 12, -1, 'speed')
  if (index === 4) sign(seg, -16, -1, 'view')
  if (index % 3 === 1) sign(seg, 9, 1, index === 4 ? 'speed' : 'marker')
}
