import * as T from 'three'
import { Batch, type P, type Side } from '../city/geometry'
import type { CityLight } from '../city'
import type { UV } from '../city/atlas'
import { aluminium, badge, ink, steel } from './atlas'
export type Motion = (seconds: number) => void
export const pearl = 0xf6f9fe

export class Bay {
  readonly group = new T.Group()
  readonly lights: CityLight[] = []
  readonly solid = new Batch()
  readonly glazing = new Batch()
  readonly glow = new Batch()
  readonly decals = new Batch()
  readonly roof = new Batch()
  readonly moving = new Batch()
  constructor(
    readonly index: number,
    readonly night: boolean,
  ) {
    this.global()
  }
  at(x: number, side: Side, depth: number) {
    for (const b of [this.solid, this.glazing, this.glow, this.decals, this.roof]) {
      b.x = x
      b.side = side
      b.depth = depth
    }
    return this.solid
  }
  global() {
    return this.at(0, -1, 0)
  }
  light(x: number, y: number, z: number, color: number, power: number, radius: number) {
    const p = this.solid.local(x, y, z)
    const light = { x: p[0], y: p[1], z: p[2], color, power, radius }
    this.lights.push(light)
    return light
  }
  led(x: number, y: number, z: number, r: number, c: number, k: number) {
    this.glow.glow(x, y, z, r, c, k * (this.night ? 1 : 0.58))
  }
  // Screen-printed floor graphics. Paint ribbons have real thickness in
  // their own plane and a small, uniform depth bias over the drive surface.
  ribbon(x: number, z: number, dx: number, dz: number, w: number, c: number, l = 0.18, y = 0.014) {
    const length = Math.hypot(dx, dz)
    const a = (dz / length) * w * 0.5,
      b = (-dx / length) * w * 0.5
    this.decals.quad(
      [x - a, y, z - b],
      [x + dx - a, y, z + dz - b],
      [x + dx + a, y, z + dz + b],
      [x + a, y, z + b],
      c,
      l,
    )
  }
  arrow(x: number, z: number, c: number) {
    this.ribbon(x - 0.92, z, 2.63, 0, 0.28, c)
    this.ribbon(x - 1.19, z - 0.048, 1.17, 0.76, 0.245, c)
    this.ribbon(x - 1.19, z + 0.048, 1.17, -0.76, 0.245, c)
  }
  // Two atlas digits form a single index label, with no extra texture upload.
  number(x: number, y: number, z: number, n: number, h: number, l = 0.6) {
    const w = h * 0.68
    this.solid.front(x - w * 0.5, y, z, w, h, pearl, l, badge(Math.floor(n / 10) % 10))
    this.solid.front(x + w * 0.5, y, z, w, h, pearl, l, badge(n % 10))
  }
}

export function lip(
  m: Batch,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  l = 0.04,
) {
  // A valance with an open top. Elevated and plan views can see through
  // the one-sided ceiling and the structural cross members from above.
  m.horizontal(x, y - h / 2, z, w, -d, color, l)
  m.front(x, y, z + d / 2, w, h, color, l)
  m.front(x, y, z - d / 2, -w, h, color, l)
  m.end(x + w / 2, y, z, d, h, color, l)
  m.end(x - w / 2, y, z, -d, h, color, l)
}

export function signBox(
  m: Batch,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  uv: UV,
  level = 1.25,
) {
  m.box(x, y, z, w + 0.067, h + 0.07, 0.12, ink, 0.08)
  m.front(x, y, z + 0.065, w, h, 0xffffff, level, uv)
}
export function columnGuard(m: Batch, x: number, z: number, color: number) {
  m.box(x, 0.136, z, 0.235, 0.26, 0.235, ink)
  m.rod([x, 0.17, z], [x, 0.96, z], 0.075, 0.072, color, 0.12, 8)
  m.rod([x, 0.73, z], [x, 0.81, z], 0.078, 0.078, pearl, 0.37, 8)
  m.horizontal(x, 0.962, z, 0.1, 0.1, steel)
}

export function cone(m: Batch, x: number, z: number) {
  const shade = 0xf85b24
  m.box(x, 0.056, z, 0.346, 0.11, 0.346, ink)
  let r = 0.143
  for (const [lo, hi, c] of [
    [0.11, 0.285, shade],
    [0.285, 0.38, pearl],
    [0.38, 0.49, shade],
    [0.49, 0.575, pearl],
    [0.575, 0.687, shade],
  ]) {
    const next = 0.143 - 0.196 * (hi - 0.11)
    m.rod([x, lo, z], [x, hi, z], r, next, c, 0.13, 7)
    r = next
  }
}

export function tube(m: Batch, points: P[], radius: number, color: number, l = 0.08, sides = 6) {
  for (let i = 1; i < points.length; i++) m.rod(points[i - 1], points[i], radius, radius, color, l, sides)
}

// Faceted ring in a vertical display plane. Uses true thickness, outer and
// inner surfaces so the profile also reads from a grazing car camera.
export function hoop(
  m: Batch,
  x: number,
  y: number,
  z: number,
  r: number,
  thickness: number,
  d: number,
  c: number,
  l = 0.08,
  steps = 24,
) {
  const at = (i: number, s: number, t: number): P => {
    const a = (i * 2 * Math.PI) / steps
    return [x + Math.cos(a) * s, y + Math.sin(a) * s, z + t]
  }
  for (let i = 0; i < steps; i++) {
    const j = i + 1,
      R = r - thickness,
      t = d * 0.5
    m.quad(at(i, r, t), at(j, r, t), at(j, R, t), at(i, R, t), c, l)
    m.quad(at(i, r, -t), at(j, r, -t), at(j, r, t), at(i, r, t), c, l)
    m.quad(at(i, R, t), at(j, R, t), at(j, R, -t), at(i, R, -t), c, l)
  }
}
export function displayWheel(m: Batch, x: number, y: number, z: number, r: number, color = aluminium) {
  // Deep barrel, machined lip and split spokes. The centre hub and the
  // angled spoke edges cast small highlights as the viewpoint changes.
  hoop(m, x, y, z, r, r * 0.073, r * 0.373, color, 0.202, 24)
  hoop(m, x, y, z + r * 0.164, r * 0.93, r * 0.035, r * 0.051, 0xa3a9ae, 0.301, 24)
  hoop(m, x, y, z + r * 0.094, r * 0.234, r * 0.094, r * 0.18, ink, 0.095, 12)
  const p = (a: number, rho: number, t: number): P => [
    x + Math.cos(a) * r * rho,
    y + Math.sin(a) * r * rho,
    z + r * t,
  ]
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * Math.PI) / 5,
      b = a + 0.232
    m.rod(p(a, 0.126, 0.214), p(b, 0.562, 0.111), 0.096 * r, 0.078 * r, color, 0.259, 5)
    for (const d of [-1, 1])
      m.rod(
        p(b, 0.509, 0.121),
        p(b + d * 0.299, 0.954, 0.161),
        0.061 * r,
        0.035 * r,
        d < 0 ? color : 0xc7d2d8,
        0.246,
        5,
      )
    m.quad(
      [x, y, z + r * 0.244],
      p(a, 0.158, 0.244),
      p(a + Math.PI / 5, 0.158, 0.244),
      p(a + (2 * Math.PI) / 5, 0.158, 0.244),
      0x313a3e,
      0.22,
    )
  }
  m.front(x, y, z + r * 0.249, r * 0.138, r * 0.028, pearl, 0.372)
}

export function platform(
  m: Batch,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  c: number,
  n = 20,
  l = 0.1,
) {
  // Horizontal cylinder with a closed upper fascia.
  m.rod([x, y, z], [x, y + h, z], r, r, c, l, n)
  for (let i = 0; i < n; i += 2) {
    const edge = (k: number): P => [
      x + r * Math.cos((k * 2 * Math.PI) / n),
      y + h,
      z - r * Math.sin((k * 2 * Math.PI) / n),
    ]
    m.quad([x, y + h, z], edge(i), edge(i + 1), edge(i + 2), c, l)
  }
}
