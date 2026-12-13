import { turn, type Point } from './geometry'
import { revetmentHeight } from './land'
import type { Segment } from './materials'
import { plaque } from './passSigns'
import { passVillage } from './passVillage'

const graphite = 0x444747
const orange = 0xec591e
const zinc = 0xbac1bf

// Sloped concrete bays, weep holes and an actual open diamond rockfall net.
// Panels are at most 2 m long so the road's bend can be baked into each strip.
function retainingCut(seg: Segment) {
  const { pavement, rail, detail, lamps, rnd, index } = seg
  const mesh = index !== 2 && index !== 5
  const h = (x: number) => revetmentHeight(seg.global(x))
  const point = (x: number, t: number, offset = 0): Point => [
    x,
    (h(x) + 0.2) * t - 0.2,
    7.92 + 1.55 * t + offset,
  ]
  const wire = (x: number, y: number): Point => [x, h(x) + 0.17 + y, 9.71 + y * 0.12]
  for (let x = -24; x < 24; x += 2) {
    const light = rnd(0.73, 1.19)
    const left = point(x, 1),
      right = point(x + 2, 1)
    pavement.face(point(x, 0), point(x + 2, 0), right, left, 0xb7b7af, light, 1, h(x) / 2)
    pavement.face(left, right, point(x + 2, 1, 1.19), point(x, 1, 1.19), 0xb2b3a9, 1.17)
    // Dark expansion joint and battered flanges.
    detail.face(
      point(x, 0, -0.016),
      point(x + 0.027, 0, -0.016),
      point(x + 0.027, 1, -0.016),
      point(x, 1, -0.016),
      0x383b36,
    )
    for (const t of [0.25, 0.65]) {
      for (const dx of [0.4, 1.6]) {
        const u = x + dx
        const [cx, cy, cz] = point(u, t, -0.038)
        detail.face(
          [cx - 0.041, cy - 0.041, cz - 0.02],
          [cx + 0.041, cy - 0.041, cz - 0.02],
          [cx + 0.041, cy + 0.041, cz + 0.016],
          [cx - 0.041, cy + 0.041, cz + 0.016],
          0x252c26,
        )
      }
    }
    pavement.rod(left, right, 0.15, 0.15, 0xd2d2c4, 5, 1, false)
    if (index % 3 === 1 || index === 0) {
      pavement.rod(
        point(x + 0.04, 0.025, -0.02),
        point(x + 1.97, 0.976, -0.04),
        0.097,
        0.097,
        0xe3e3de,
        4,
        1.22,
        false,
      )
      pavement.rod(
        point(x + 1.97, 0.025, -0.04),
        point(x + 0.04, 0.976, -0.02),
        0.097,
        0.097,
        0xd2d4cb,
        4,
        1.21,
        false,
      )
    } else {
      for (const t of [0.34, 0.85]) {
        detail.face(
          point(x, t, -0.03),
          point(x + 2, t, -0.03),
          point(x + 2, t + 0.007, -0.03),
          point(x, t + 0.007, -0.03),
          0x363d38,
        )
      }
    }
    pavement.box(x + 1, -0.073, 7.36, 1.998, 0.187, 1.33, 0xafaa9d, 1.04)
    pavement.box(x + 1, 0.044, 6.84, 1.985, 0.21, 0.288, 0xe1ded5, 1.24)
    if (x % 8 === 0) {
      detail.box(x + 1, 0.027, 7.12, 0.66, 0.035, 0.25, 0x424948)
      for (let k = -4; k <= 4; k++) detail.box(x + 1 + k * 0.065, 0.048, 7.12, 0.029, 0.014, 0.25, 0x747570)
    }
    if (mesh) {
      rail.rod(wire(x, -0.24), wire(x, 1.59), 0.058, 0.056, graphite, 5)
      for (const y of [0, 0.75, 1.5])
        rail.rod(wire(x, y), wire(x + 2, y), 0.018, 0.018, zinc, 4, 0.84, false)
      // Clip each strand at the panel edges, giving the mesh a real see-through silhouette.
      for (const dir of [1, -1])
        for (let j = -5; j < 8; j++) {
          const offset = j * 0.25,
            a = Math.max(0, offset),
            b = Math.min(2, offset + 1.5)
          const da = dir === 1 ? a - offset : 1.5 - a + offset,
            db = dir === 1 ? b - offset : 1.5 - b + offset
          detail.face(
            wire(x + a, da),
            wire(x + b, db),
            wire(x + b, db + 0.017),
            wire(x + a, da + 0.017),
            0x687674,
          )
        }
    }
    if (x % 8 === 0) {
      const [px, py, pz] = point(x, 0.32, -0.06)
      detail.rod([px, py, pz + 0.1], [px, py, pz - 0.25], 0.027, 0.027, zinc, 5)
      detail.box(px, py, pz - 0.25, 0.071, 0.21, 0.15, 0x2c3431)
      lamps.box(px, py, pz - 0.25, 0.084, 0.148, 0.109, 0xff9627, seg.style.night ? 0.92 : 1.18)
    }
  }
}

// Pressed steel back and convex, chromed face. Concentric tangent rings catch
// the sky; the lower lip of the glass carries a darker reflected ground band.
function mirror(seg: Segment, x: number) {
  const { detail, rail } = seg
  const z = -8.05,
    y = 2.77
  const angle = 1.05,
    nx = Math.sin(angle),
    nz = Math.cos(angle)
  const aperture = 0.435
  const center: Point = [x + 0.16, y, z + 0.23]
  const p = (a: number, r: number, d: number): Point => [
    center[0] + nx * d + nz * r * Math.cos(a),
    y + r * Math.sin(a),
    center[2] + nz * d - nx * r * Math.cos(a),
  ]
  detail.rod([x, -0.26, z], [x, 2.95, z], 0.067, 0.063, orange, 9)
  detail.rod([x, 0.08, z], [x, 0.56, z], 0.083, 0.082, graphite, 9)
  for (const level of [0.68, 0.96, 1.9, 2.08])
    detail.rod([x, level, z], [x, level + 0.114, z], 0.067, 0.067, 0xf9f3d8, 8)
  detail.rod([x, 2.62, z], center, 0.081, 0.086, graphite, 7)
  detail.rod(p(0, 0, -0.21), p(0, 0, -0.052), 0.085, 0.49, orange, 24)
  detail.rod(p(0, 0, -0.06), p(0, 0, 0.012), 0.493, 0.49, orange, 24)
  detail.rod(p(0, 0, 0.009), p(0, 0, 0.022), 0.455, 0.454, 0x232c30, 24)
  const steps = 28
  for (let j = 0; j <= 5; j++) {
    const r = aperture * (j / 5)
    for (let i = 0; i <= steps; i++) {
      const a = (turn * i) / steps,
        s = (Math.sin(a) * r) / aperture
      const tint = s < -0.2 ? 0x6d7e80 : s < 0.14 ? 0xa2b8aa : 0xe3eeff
      const k = rail.vertex(
        ...p(a, r, 0.024 + 0.113 * (1 - (r / aperture) ** 2)),
        0,
        0,
        tint,
        1.15 + s * 0.36,
      )
      if (j && i) rail.quad(k - steps - 2, k - 1, k, k - steps - 1)
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = turn * (i / 24),
      b = turn * ((i + 1) / 24)
    detail.face(
      p(a, 0.485, -0.055),
      p(b, 0.485, -0.055),
      p(b, 0.498, 0.135 * Math.sin(b)),
      p(a, 0.498, 0.135 * Math.sin(a)),
      orange,
    )
  }
}

function warnings(seg: Segment) {
  const { rail, detail, index } = seg
  if (index === 0 || index === 4 || index === 7) {
    const x = index === 0 ? -17 : 19
    const z = -8.35
    const route = index !== 4
    for (const dz of [-0.97, 0.97]) rail.rod([x, -0.28, z + dz], [x, 3.43, z + dz], 0.057, 0.055, zinc, 7)
    detail.box(x, 2.94, z, 0.096, 1.37, 3.12, 0x818886)
    plaque(seg, route ? 'route' : 'caution', x + 0.055, 2.94, z, 3.07, 1.33, Math.PI / 2, 1.58)
  }
  if (index === 3 || index === 6 || index === 1) {
    for (let j = 0; j < 3; j++) {
      const x = 4 - j * 7,
        z = -7.89
      rail.rod([x, -0.38, z], [x, 1.64, z], 0.041, 0.041, zinc, 6)
      detail.box(x, 1.39, z, 0.073, 0.61, 1.33, 0x565d58)
      plaque(
        seg,
        'curve',
        x + 0.045,
        1.39,
        z,
        index === 6 ? 1.29 : -1.29,
        0.58,
        Math.PI / 2,
        seg.style.night ? 2.4 : 1.4,
      )
    }
  }
  if (index === 0 || index === 3 || index === 5 || index === 6) mirror(seg, index === 0 ? -4.7 : 12)
}

function distribution(seg: Segment) {
  const { detail, rail } = seg
  const poleX = -21,
    z = -9.14
  detail.rod([poleX, -0.65, z], [poleX, 10.77, z], 0.164, 0.086, 0x97948a, 8)
  for (const y of [0.82, 1.1, 1.38])
    detail.rod([poleX, y, z], [poleX, y + 0.13, z], 0.159, 0.159, 0xe0b749, 8)
  rail.box(poleX, 9.94, z, 0.183, 0.116, 2.19, 0x606966)
  rail.box(poleX, 8.66, z, 0.18, 0.073, 1.67, graphite)
  if (seg.index % 3 === 0) {
    rail.rod([poleX, 7.13, z - 0.44], [poleX, 8.1, z - 0.44], 0.32, 0.32, zinc, 12)
    rail.rod([poleX, 8.1, z - 0.44], [poleX, 8.16, z - 0.44], 0.35, 0.35, 0x778680, 12)
    detail.box(poleX, 7.02, z - 0.28, 0.6, 0.091, 1.27, graphite)
  }
  for (const dz of [-0.91, 0, 0.91, 0.57]) {
    const h = dz === 0.57 ? 8.82 : 10.17
    detail.rod([poleX, h - 0.25, z + dz], [poleX, h, z + dz], 0.07, 0.065, 0xc1cfc8, 6)
    const point = (d: number): Point => [
      poleX + d,
      h - (dz === 0.57 ? 1.83 : 1.17) * Math.sin((Math.PI * d) / 48),
      z + dz,
    ]
    // Start at the current pole; the next one belongs to the preceding tile.
    for (let d = 0; d < 48; d += 3) detail.rod(point(d), point(d + 3), 0.017, 0.017, 0x25282c, 3, 1, false)
  }
}

// Small accumulations around drain grates and the raised kerb. The leaf lobes
// have a slight fold so they catch grazing light in a wheel-height photograph.
function windfall(seg: Segment) {
  const { rnd, detail } = seg
  const colors = [0xb1441c, 0xc8882a, 0xc85827, 0x9d3113, 0xe5aa43]
  for (let i = 0; i < 19; i++) {
    const x = rnd(-23.2, 23.2)
    for (let j = 0, count = rnd(3, 8); j < count; j++) {
      const u = x + rnd(-0.693, 0.693),
        z = rnd(7.012, 7.93)
      if (z < 7.31 && (u + 24) % 8 < 1.38 && (u + 24) % 8 > 0.57) continue
      const yaw = rnd(0, turn),
        r = rnd(0.057, 0.116),
        tint = colors[Math.floor(rnd(0, colors.length))]
      const center = detail.vertex(u, 0.028, z, 0, 0, tint)
      for (let n = 0; n <= 10; n++) {
        const a = yaw + (n - 5) * 0.467
        const radius = r * (n % 2 === 0 ? 0.32 : 1 - 0.067 * Math.abs(n - 5))
        const tip = detail.vertex(
          u + radius * Math.cos(a),
          0.039 + 0.008 * Math.sin(a),
          z + radius * Math.sin(a),
          0,
          0,
          tint,
        )
        if (n) detail.tri(center, tip, tip - 1)
      }
    }
  }
}

export function mountainPass(seg: Segment) {
  retainingCut(seg)
  warnings(seg)
  distribution(seg)
  passVillage(seg)
  windfall(seg)
}
