import { random, turn, type Finish, type Point } from './geometry'
import { surface as treeBase } from './land'
import type { Segment } from './materials'

const sin = Math.sin,
  cos = Math.cos

// Eight local botanical cutouts form branches, leaflets and clumps, not whole trees.
// Inset the coordinates so lower mip levels don't bleed into neighboring cells.
function leaf(seg: Segment, cell: number, p: Point, u: number, v: number, tint: Finish, shade: number) {
  // A low branch cannot overhang the driving envelope. Taller crowns are
  // allowed to pass over it, leaving room for wind deflection at the edge.
  if (seg.id === 'pass' && p[1] < 3.41 && Math.abs(p[2]) < 6.82) p[2] = p[2] < 0 ? -6.82 : 6.82
  return seg.leaves.vertex(
    ...p,
    ((cell % 4) + 0.008 + u * 0.984) * 0.25,
    1 - (Math.floor(cell / 4) + 0.992 - v * 0.984) * 0.5,
    tint,
    shade,
  )
}

function spray(
  seg: Segment,
  cell: number,
  start: Point,
  end: Point,
  angle: number,
  width: number,
  tilt: number,
  tint: Finish,
  shade: number,
) {
  const dx = -sin(angle) * width * 0.5,
    dz = cos(angle) * width * 0.5,
    dy = tilt * width
  const n = leaf(seg, cell, [start[0] - dx, start[1] - dy, start[2] - dz], 0, 0, tint, shade * 0.5)
  leaf(seg, cell, [start[0] + dx, start[1] + dy, start[2] + dz], 1, 0, tint, shade * 0.5)
  leaf(seg, cell, [end[0] + dx, end[1] + dy, end[2] + dz], 1, 1, tint, shade)
  leaf(seg, cell, [end[0] - dx, end[1] - dy, end[2] - dz], 0, 1, tint, shade)
  seg.leaves.quad(n, n + 1, n + 2, n + 3)
}

function palm(seg: Segment, x: number, z: number, height: number) {
  const { rnd, bark } = seg
  const y = treeBase(seg, x, z) - 0.28
  const leanX = rnd(-1.8, 1.8)
  const leanZ = (z < 0 ? -1 : 1) * rnd(0.17, 1.45)
  const radius = rnd(0.146, 0.215)
  seg.turf.occlude(x, z, 2.27, 1.81, 0.76)
  const bend = (f: number): Point => [
    x + leanX * f * (2 - f),
    y + height * f,
    z + leanZ * (f * 1.3 - 0.3 * f * f),
  ]
  const parts = 9
  for (let i = 0; i < parts; i++) {
    const f = i / parts,
      e = (i + 1) / parts
    const trunk = (fraction: number) => radius * (0.92 - 0.18 * fraction + 0.65 * Math.exp(-24 * fraction))
    bark.rod(
      bend(f),
      bend(e),
      trunk(f),
      trunk(e),
      0xf6efd9,
      8,
      1.14,
      false,
      height * f * 0.65,
      height * e * 0.65,
    )
  }
  const [tx, ty, tz] = bend(1)
  bark.rod([tx, ty - 0.6, tz], [tx, ty + 0.25, tz], radius * 0.69, radius * 1.51, 0x89894b, 8, 1.35)
  const count = 17
  const phase = rnd(0, turn)
  const strength = rnd(0.9, 1.42)
  for (let j = 0; j < count; j++) {
    const f = j / (count - 1)
    const a = j * 2.399963 + phase + rnd(-0.23, 0.23)
    const dx = cos(a),
      dz = sin(a)
    const dry = j <= 2
    const d = rnd(2.55, 3.98) * (1.03 - Math.abs(f - 0.46) ** 2 * 2.14)
    const tip = -2.86 + f * 5.3 + rnd(-0.46, 0.46)
    const arch = rnd(0.8, 1.58)
    const width = rnd(0.64, 1.04)
    const tilt = rnd(-0.39, 0.39)
    const tint = dry ? 0xcb9b67 : f < 0.4 ? 0x98af73 : 0xcddb9b
    const brightness = strength * rnd(0.78, 1.32) * (dry ? 0.69 : 0.88 + 0.48 * f)
    const steps = 5
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const run = d * t
      const raise = arch * sin(t * Math.PI) + tip * t + f * 0.3
      const cx = tx + dx * run,
        cy = ty + raise,
        cz = tz + dz * run
      for (let k = -1; k <= 1; k++) {
        const vertical = cy + (k === 0 ? 0.09 : -0.11) + k * tilt
        const n = leaf(
          seg,
          2,
          [cx - dz * width * k, vertical, cz + dx * width * k],
          (k + 1) / 2,
          t,
          tint,
          brightness * (0.73 + 0.33 * t),
        )
        if (i > 0 && k > -1) seg.leaves.quad(n - 4, n - 3, n, n - 1)
      }
    }
  }
}

function spruce(seg: Segment, x: number, z: number, height: number, far = false) {
  if (seg.occupied(x, z, height * 0.18)) return
  const { rnd, bark } = seg
  const base = treeBase(seg, x, z) - 0.57
  const radius = height * rnd(0.132, 0.191)
  const trunk = height * 0.0096
  const start = rnd(0.12, 0.26)
  const tilt = rnd(-0.38, 0.29)
  const tone = rnd(0.82, 1.28)
  const vigor = rnd() < 0.55 ? 0xc1cfc6 : 0xb4c9ef
  seg.turf.occlude(x, z, radius * 2.25, radius * 2.09, 0.76)
  bark.rod(
    [x, base, z],
    [x + tilt, base + height - 0.2, z],
    trunk,
    0.033,
    0xcec1af,
    far ? 5 : 7,
    0.84,
    false,
    0,
    height * 0.44,
  )
  const count = far ? 27 : 64
  const rotation = rnd(0, turn)
  for (let j = 0; j < count; j++) {
    const f = j / count
    const t = start + (1 - start) * f
    const a = j * 2.399963 + rotation + rnd(-0.28, 0.28)
    const extent = radius * rnd(0.76, 1.32) * (1 - f ** 1.54) + 0.12
    const drop = extent * rnd(0.43, 0.88) + 0.21
    const high = base + t * height + rnd(-0.17, 0.17)
    const root: Point = [x + tilt * t, high, z]
    const end: Point = [root[0] + cos(a) * extent, high - drop + f * 0.17, root[2] + sin(a) * extent]
    const width = Math.max(0.67, extent * rnd(0.95, far ? 1.79 : 1.37))
    const brightness = tone * (0.61 + 0.7 * f) * rnd(0.73, 1.32)
    spray(seg, j % 2, root, end, a, width, rnd(-0.42, 0.42), vigor, brightness)
    if (j % (far ? 3 : 2) === 0) {
      spray(
        seg,
        1,
        [root[0], high - height * 0.106, root[2]],
        [end[0], high + height * 0.025, end[2]],
        a,
        width * 0.74,
        0.18,
        vigor,
        brightness,
      )
    }
  }
  for (let k = 0; k < 5; k++) {
    const a = k * 1.26
    spray(
      seg,
      1,
      [x + tilt + cos(a) * 0.25, base + height * 0.72, z + sin(a) * 0.25],
      [x + tilt, base + height + 0.15, z],
      a,
      radius * 0.47,
      0.07,
      vigor,
      tone * 1.3,
    )
  }
}

function shrub(seg: Segment, x: number, z: number, height: number, tree = false) {
  if (seg.occupied(x, z, height * 0.58)) return
  if (
    z > 0 &&
    (seg.id === 'coast' || seg.id === 'hills') &&
    Math.abs(treeBase(seg, x, z + 0.6) - treeBase(seg, x, z - 0.6)) > 1.1
  )
    return
  const { rnd, bark } = seg
  const y = treeBase(seg, x, z)
  const trunk: Point = [x, y + height * 0.28, z]
  const woody = tree ? height * 0.046 : height * 0.024
  const top = tree ? 0.66 : 0.28
  const tint = seg.id === 'hills' ? 0xbac29c : 0xa9bf96
  const tone = rnd(0.76, 1.24)
  if (height > 1.12) seg.turf.occlude(x, z, height * 0.95, height * 0.75, 0.53)
  if (tree) bark.rod([x - 0.16, y - height * 0.39, z], trunk, woody * 1.42, woody, 0xb79c8c, 6)
  const n = tree ? 8 : 4
  for (let i = 0; i < n; i++) {
    const a = 2.39996 * i + x
    const radius = height * rnd(0.12, tree ? 0.72 : 0.48)
    const cx = x + cos(a) * radius,
      cz = z + sin(a) * radius
    const soil = tree ? y : treeBase(seg, cx, cz)
    const cy = soil + (top + rnd(-0.24, 0.22)) * height
    const limb: Point = [cx, cy, cz]
    if (tree) bark.rod(trunk, limb, woody * 0.68, 0.01, 0xa39377, 5, 0.85, false)
    const width = height * rnd(0.43, 0.78)
    const brightness = tone * rnd(0.77, 1.18)
    for (let j = 0; j < (tree ? 6 : 3); j++) {
      const d = 2.39996 * j + a
      const e = radius * 0.77
      const h = height * rnd(0.28, 0.58)
      const start: Point = [cx, tree ? cy - height * 0.15 : soil - height * 0.19, cz]
      const end: Point = [cx + cos(d) * e, cy + h, cz + sin(d) * e]
      spray(seg, 3, start, end, d, width, rnd(-0.38, 0.38), tint, brightness)
    }
  }
}

function agave(seg: Segment, x: number, z: number, size: number) {
  if (seg.occupied(x, z, size)) return
  const { rnd, detail } = seg
  const y = treeBase(seg, x, z) - 0.1
  for (let i = 0; i < 17; i++) {
    const t = i / 17
    const a = i * 2.39996 + x
    const r = size * rnd(0.75, 1.27) * (1 - t * 0.85)
    const h = size * rnd(0.85, 1.17) * (0.35 + t)
    const tip: Point = [x + cos(a) * r, y + h, z + sin(a) * r]
    const w = size * 0.068
    const c = t < 0.15 ? 0x756046 : 0x5b7059
    const u = detail.vertex(x, y, z, 0, 0, c, 0.41)
    detail.vertex(
      x - sin(a) * w + r * cos(a) * 0.39,
      y + h * 0.55,
      z + cos(a) * w + r * sin(a) * 0.39,
      0.5,
      0,
      c,
      1,
    )
    detail.vertex(...tip, 1, 1, 0xb5bb7d, 1.15)
    detail.vertex(
      x + sin(a) * w + r * cos(a) * 0.39,
      y + h * 0.51,
      z - cos(a) * w + r * sin(a) * 0.39,
      0.5,
      1,
      c,
      0.8,
    )
    detail.quad(u, u + 1, u + 2, u + 3)
  }
}

function meadow(seg: Segment, side: number) {
  const { id, rnd } = seg
  const sand = id === 'beach',
    dry = id === 'hills',
    alpine = id === 'alps'
  const total = sand ? 74 : dry ? 214 : alpine ? 490 : 228
  for (let j = 0; j < total; j++) {
    const x = rnd(-24, 24)
    const r = sand
      ? rnd(10.88, side > 0 ? 15.3 : 12.7)
      : 7.12 + rnd() ** 2 * (alpine ? 15.7 : id === 'coast' ? 2.25 : 8.5)
    const z = side * r
    if (seg.occupied(x, z, 0.27)) continue
    const y = treeBase(seg, x, z) - 0.06
    const angle = rnd(0, turn)
    const height = rnd(0.18, 0.56) * (dry ? 0.79 : alpine ? 0.89 : sand ? 0.93 : 0.71)
    const width = height * rnd(1.45, 2.11)
    const type = dry || sand ? 6 : rnd() < (alpine ? 0.17 : 0.05) ? (rnd() < 0.55 ? 5 : 7) : 4
    const tint = dry ? 0xddbb8c : sand ? 0xb1c88e : alpine ? 0xd8daca : 0xada8a2
    const light = rnd(0.76, 1.37)
    for (let i = 0; i < 2; i++) {
      spray(
        seg,
        type,
        [x, y, z],
        [x + rnd(-0.095, 0.095), y + height, z],
        angle + i * 1.54,
        width,
        0.02,
        tint,
        light,
      )
    }
  }
}

export function grove(seg: Segment) {
  const { id, rnd, index } = seg
  for (const side of [-1, 1]) {
    meadow(seg, side)
    if (id === 'pass') autumn(seg, side)
    else if (id === 'beach') {
      const count = side > 0 ? 6 : 3
      for (let j = 0; j < count; j++) {
        const x = ((j + 0.5) * 48) / count - 24 + rnd(-2.5, 2.5)
        palm(seg, x, side * rnd(10.93, side < 0 ? 12.2 : 14.5), rnd(6.8, 12.3))
      }
      if (side > 0) {
        for (let i = 0; i < 16; i++) shrub(seg, rnd(-23, 23), rnd(14, 21), rnd(0.86, 2.75))
        for (let i = 0; i < 15; i++) shrub(seg, rnd(-23, 23), rnd(33, 54), rnd(3.1, 6.8), true)
        for (let i = 0; i < 3; i++) palm(seg, rnd(-22, 22), rnd(32, 41), rnd(7.1, 13.8))
      }
    } else if (id === 'alps') {
      const forest = (index + (side > 0 ? 2 : 0)) % 4
      for (let j = 0; j < 28; j++) {
        const x = rnd(-23, 23)
        const r = rnd(39, 83) + 8 * sin(x * 0.11)
        spruce(seg, x, side * r, rnd(6.2, 12.7), true)
      }
      for (let j = 0; j < (forest === 0 ? 2 : forest === 1 ? 5 : 11); j++) {
        const x = rnd(-22, 22)
        spruce(seg, x, side * rnd(10.8, forest === 1 ? 19 : 38), rnd(6.8, 17.1))
      }
      for (let j = 0; j < 13; j++) shrub(seg, rnd(-23, 23), side * rnd(10.5, 26), rnd(0.4, 1.5))
    } else {
      const coast = id === 'coast'
      for (let j = 0; j < (coast && side < 0 ? 5 : 46); j++) {
        const z = side * (side < 0 && coast ? rnd(8.1, 10) : rnd(8.9, 38))
        shrub(seg, rnd(-23, 23), z, rnd(0.5, coast ? 1.65 : 1.32))
      }
      if (coast && side < 0) continue
      for (let j = 0; j < (coast ? 12 : 7); j++) {
        const x = rnd(-22, 22)
        const r = rnd(14, coast ? 32 : 43)
        const viewToArch = !coast && index === 0 && side < 0 && Math.abs(x) < 9
        shrub(seg, x, side * r, rnd(2.1, coast ? 5.7 : 3.8) * (viewToArch ? 0.37 : 1), true)
      }
      if (!coast)
        for (let i = 0; i < 18; i++) agave(seg, rnd(-23, 23), side * rnd(8.2, 17.5), rnd(0.35, 1.05))
    }
  }
}

// Low, outward reaching palmate crowns, with forked woody limbs. The same
// branch cutout provides silhouette detail for maple and coastal canopies.
function maple(seg: Segment, x: number, z: number, height: number, far: boolean) {
  if (!far && z < 0 && ((seg.index === 0 && x < -8) || ((seg.index === 4 || seg.index === 7) && x > 11)))
    z -= 5.7
  if (seg.occupied(x, z, height * 0.26)) return
  const { rnd, bark } = seg
  const y = treeBase(seg, x, z) - 0.21
  const radius = height * 0.024
  const tilt = rnd(-0.46, 0.53)
  const elbow: Point = [x + tilt, y + height * 0.31, z + tilt * 0.46]
  const fork: Point = [x + tilt * 0.74, y + height * 0.51, z + tilt * 0.26]
  const wood = 0xc1ac96
  bark.rod([x, y, z], elbow, radius * 1.26, radius, wood, 6, 0.93, false, 0, 2)
  bark.rod(elbow, fork, radius, radius * 0.57, wood, 6, 0.91, false)
  seg.turf.occlude(x, z, height * 0.55, height * 0.56, 0.72)
  const count = far ? 6 : 11,
    gold = rnd() < 0.25
  const tint = gold ? 0xffad39 : rnd() < 0.55 ? 0xfc4b24 : 0xe83419
  for (let i = 0; i < count; i++) {
    const level = i / count,
      theta = i * 2.39996 + tilt * 7
    const width = height * (1 - 0.74 * level * level) * rnd(0.27, 0.39)
    const dx = width * cos(theta),
      dz = width * sin(theta)
    const root = i < 4 ? elbow : fork
    const joint: Point = [root[0] + dx * 0.61, y + height * (0.44 + 0.31 * level), root[2] + dz * 0.61]
    const bough: Point = [root[0] + dx, joint[1] + height * rnd(0.045, 0.16), root[2] + dz]
    if (!far) {
      bark.rod(root, joint, radius * 0.55, radius * 0.31, wood, 5, 0.87, false)
      bark.rod(joint, bough, radius * 0.31, 0.018, wood, 4, 0.85, false)
    } else bark.rod(root, bough, radius * 0.42, 0.028, wood, 4, 0.81, false)
    const s = height * rnd(0.245, 0.367)
    for (let j = 0; j < (far ? 5 : 9); j++) {
      const a = theta + j * 2.39996
      const reach = s * rnd(0.42, 1.13)
      const tip: Point = [
        bough[0] + cos(a) * reach,
        bough[1] + s * rnd(-0.36, 0.86),
        bough[2] + sin(a) * reach,
      ]
      spray(
        seg,
        3,
        [bough[0], bough[1] - 0.63 * s, bough[2]],
        tip,
        a,
        s * rnd(1.25, 1.93),
        rnd(-0.38, 0.38),
        j === 1 ? 0xf47a21 : tint,
        rnd(1.55, 2.91) * (0.73 + 0.64 * level),
      )
    }
  }
}

function autumn(seg: Segment, side: number) {
  const { rnd, index } = seg
  const uphill = side > 0
  canopy(seg, side)
  const opening = !uphill && (index === 3 || index === 6)
  for (let j = 0; j < (uphill ? 27 : 17); j++) {
    const x = rnd(-23, 23),
      z = side * rnd(38, 87)
    if (j % 6 === 1) maple(seg, x, z, rnd(7.2, 12.4), true)
    else spruce(seg, x, z, rnd(8.5, 17.3), true)
  }
  if (!opening) {
    for (let j = 0; j < (uphill ? 12 : 5); j++)
      spruce(seg, rnd(-23, 23), side * rnd(14, 33), rnd(9.8, 17.6))
    for (let j = 0; j < (uphill ? 6 : 5); j++) {
      const x = (j + 0.5) * (uphill ? 8 : 9.6) - 24 + rnd(-2.1, 2.1)
      maple(seg, x, side * rnd(uphill ? 12.75 : 10.3, uphill ? 15.2 : 13.3), rnd(6.1, 8.7), false)
    }
  } else {
    maple(seg, 17, -12, 6.5, false)
    maple(seg, -21, -16, 8, true)
  }
  for (let j = 0; j < 22; j++) shrub(seg, rnd(-23, 23), side * rnd(uphill ? 11.2 : 8.6, 21), rnd(0.62, 1.9))
}

// Crossed branch clusters, used only where trunks fall below the resolution of
// the valley. Keeping these in the foliage batch avoids a distant impostor pass.
function canopy(seg: Segment, side: number) {
  const rnd = random(seg.index * 157 + side * 673 + 9387)
  for (let i = 0; i < (side > 0 ? 131 : 226); i++) {
    const x = rnd(-24, 24),
      z = side * rnd(side < 0 ? 35 : 24, 97)
    if (seg.occupied(x, z, 2)) continue
    const y = treeBase(seg, x, z)
    const pine = rnd() < 0.73
    const h = rnd(4.3, 10.72) * (pine ? 1 : 0.76)
    const a = rnd(0, turn)
    const color = pine ? 0x8bafa2 : rnd() < 0.35 ? 0xe06734 : 0xf39e47
    for (let k = 0; k < 2; k++) {
      spray(
        seg,
        pine ? 1 : 3,
        [x, y - 1.69, z],
        [x + 0.13, y + h, z],
        a + k * 1.57,
        h * (pine ? 0.81 : 1.27),
        0.016,
        color,
        rnd(0.84, 1.69),
      )
    }
  }
}
