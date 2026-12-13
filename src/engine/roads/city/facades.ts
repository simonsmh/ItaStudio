import { upstairs, marquees } from './tokyo'
import {
  brick,
  concrete,
  grille,
  litWall,
  officeGlass,
  room,
  limestone,
  trim,
  wall,
  type UV,
} from './atlas'
import { type Block } from './geometry'

const metal = 0x313842,
  slate = 0x4b535c

// Crop the gridded texture by complete bays. This keeps a similar floor
// height at every setback and on the short end of each tower.
function windows(sheet: UV, cols: number, rows: number): UV {
  const [u, v, x, y] = sheet
  return [u, v, u + (x - u) * Math.min(cols / 16, 1), v + (y - v) * Math.min(rows / 16, 1)]
}
export function curtainWall(
  b: Block,
  w: number,
  base: number,
  h: number,
  z: number,
  d: number,
  light: boolean,
  tone: number,
  scale = 1,
) {
  const {
    masonry: m,
    style: { night },
  } = b
  const height = Math.max(1, Math.round(h / (3.17 * scale)))
  const front = Math.max(3, Math.round(w / (1.81 * scale)))
  const end = Math.max(3, Math.round(d / (1.87 * scale)))
  const level = night ? (light ? 0.87 : 0.48) : 0.04
  if (b.style.water && scale < 1) {
    // The opposite bank uses a larger glass sheet. A single elevation
    // includes every floor without repeating a band or masking the join.
    const seed = Math.round(m.x * 1031 + base * 31 + m.depth * 297)
    const y = base + h * 0.5
    m.horizontal(0, base + h, z - d * 0.5, w, d, metal)
    m.front(0, y, z - d, -w, h, metal)
    m.front(0, y, z, w, h, tone, level, officeGlass(front, height, seed))
    for (const side of [-1, 1])
      m.end(
        side * w * 0.5,
        y,
        z - d * 0.5,
        d * side,
        h,
        tone,
        level * 0.47,
        officeGlass(end, height, seed + side),
      )
    return
  }
  const bands = Math.ceil(height / 14)
  m.box(0, base + h * 0.5, z - d / 2 - 0.042, w - 0.033, h, d, metal)
  for (let i = 0; i < bands; i++) {
    const yp = base + (h * (i + 0.5)) / bands
    const rows = Math.round(height / bands)
    const t = light ? litWall : wall
    m.front(0, yp, z, w, h / bands, tone, level, windows(t, front, rows))
    for (const side of [-1, 1])
      m.end(side * w * 0.5, yp, z - d * 0.5, d * side, h / bands, tone, level * 0.7, windows(t, end, rows))
    if (i > 0) m.box(0, base + (i * h) / bands, z - d / 2, w + 0.2, 0.57, d + 0.2, metal)
  }
}
function roof(b: Block, w: number, y: number, d: number, z: number, beacon: boolean) {
  const { masonry: m, r } = b
  m.box(0, y, z - d * 0.5, w + 0.16, 0.29, d + 0.16, metal)
  const x = (r() - 0.5) * w * 0.42
  m.box(x, y + 0.86, z - d * 0.52, w * 0.46, 1.74, d * 0.54, slate)
  m.front(x, y + 0.97, z - d * 0.25 + 0.011, w * 0.39, 1.02, 0x343840, 0, grille)
  if (beacon) {
    const pole = 2.5 + r() * 5
    m.rod([x, y + 1.66, z - 2], [x, y + pole, z - 2], 0.069, 0.024, metal, 0, 4)
    m.box(x, y + pole, z - 2, 0.17, 0.19, 0.17, 0xff1812, b.style.night ? 2 : 0.22)
    b.glow(x, y + pole + 0.1, z - 1.8, 0.88, 0xff3026, 0.26)
  }
}
export function tower(b: Block, width: number, h: number, d: number, tint: number) {
  const {
    masonry: m,
    r,
    style: { night, office, water },
  } = b
  const fins = r() < 0.59,
    level = night ? 0.85 : 0.22
  const accent = water && r() > 0.6 ? 0xffcd74 : r() < 0.36 ? 0xad94ff : 0x6fb4ff
  const narrow = r() < 0.6
  const shoulder = narrow ? h * 0.73 : h
  curtainWall(b, width, 0, shoulder, 0, d, true, tint)
  if (fins) {
    const n = Math.round(width / 2.77)
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * width
      m.box(x, shoulder * 0.5, 0.064, 0.21, shoulder, 0.23, slate, 0, false)
      if (office || i === 0 || i === n)
        m.front(x, shoulder * 0.5, 0.186, 0.057, shoulder - 0.4, accent, level)
    }
  } else {
    for (let i = 1; i < 6; i++) m.box(0, (shoulder * i) / 6, -d / 2, width + 0.15, 0.24, d + 0.15, metal)
  }
  if (narrow) {
    const inset = 1.4
    m.box(0, shoulder - 0.6, -d / 2, width + 0.1, 1.32, d + 0.16, metal)
    curtainWall(b, width - 2 * inset, shoulder, h - shoulder, -inset, d - 2 * inset, false, tint)
    m.box(0, shoulder - 0.3, -d / 2, width + 0.2, 0.15, d + 0.25, accent, level)
    roof(b, width - inset * 2, h, d - 2 * inset, -inset, true)
  } else roof(b, width, h, d, 0, r() < 0.56)
  if (r() > 0.24)
    m.box(
      0,
      h - 0.16,
      -d / 2,
      width - (narrow ? 2.41 : -0.22),
      0.19,
      d - (narrow ? 2.4 : -0.24),
      accent,
      level,
    )
}

function arch(b: Block, x: number, y: number, z: number, radius: number, tone: number) {
  const m = b.masonry
  for (let i = 0; i < 10; i++) {
    const a = i * 0.1 * Math.PI,
      u = (i + 1) * 0.1 * Math.PI
    const r = radius,
      s = radius + (i === 4 || i === 5 ? 0.19 : 0.113)
    m.quad(
      [x + Math.cos(a) * r, y + Math.sin(a) * r, z],
      [x + Math.cos(a) * s, y + Math.sin(a) * s, z],
      [x + Math.cos(u) * s, y + Math.sin(u) * s, z],
      [x + Math.cos(u) * r, y + Math.sin(u) * r, z],
      tone,
      0.084,
    )
  }
}

function balcony(b: Block, w: number, y: number, baluster: boolean) {
  const m = b.masonry
  const depth = baluster ? 0.79 : 0.54
  m.box(0, y, depth * 0.43, w + 0.13, 0.16, depth + 0.22, baluster ? 0x9f9078 : slate)
  const count = Math.round(w / (baluster ? 0.34 : 0.87))
  for (let i = 0; i <= count; i++) {
    m.front((i / count - 0.5) * w, y + 0.53, depth, 0.042, 0.96, metal)
  }
  m.box(0, y + 1, depth, w + 0.13, 0.072, 0.079, metal)
  m.front(0, y + 0.26, depth + 0.008, w, 0.066, metal)
  if (!baluster) b.panes.front(0, y + 0.57, depth - 0.025, w, 0.75, 0x5b8ea9)
}

function equipment(b: Block, x: number, y: number) {
  const m = b.masonry
  m.box(x, y, 0.33, 1.24, 0.69, 0.58, 0xbdb9b2, 0.035)
  m.front(x - 0.15, y, 0.633, 0.806, 0.49, 0x5c636e, 0, grille)
  m.front(x + 0.39, y + 0.13, 0.633, 0.286, 0.092, 0xc26e4b)
  m.rod([x + 0.52, y - 0.314, 0.47], [x + 0.59, y - 0.58, 0.11], 0.034, 0.035, slate, 0, 4)
}

// Near floors have real piers and reveals, recessed windows with room
// textures, roof equipment and rails. Upper storeys step back into a crown.
export function facade(b: Block, w: number, base: number, variant: number) {
  const {
    masonry: m,
    r,
    style: { water, european, garden, garage, office, night, neon },
  } = b
  const classical = european || water
  const heritage = garden || classical
  const glass = office || (!heritage && !garage && variant % 4 === 1)
  const floor = classical ? 3.94 : garage ? 2.9 : 3.34
  const n = office ? 2 : garage ? 1 : classical ? 3 : 2 + Math.floor(r() * 2)
  const h = floor * n,
    top = base + h
  const depth = 9 + r() * 3.8
  const useBrick = (garden || garage) && variant % 3 !== 1
  const finish = classical
    ? [0xcfbaa2, 0xdfc9ae, 0xaa8972, 0xbeb1a4][variant % 4]
    : glass
      ? 0x405264
      : [0x565863, 0x525761, 0x848384, 0x795f54, 0x495868, 0x96908c][variant % 6]
  const face = useBrick ? 0xfff4ed : glass ? finish : classical ? 0xfff1d8 : 0xe4e9ff
  const trimTone = classical ? 0xebddc4 : glass ? metal : slate
  const sheet = useBrick ? brick : classical ? limestone : concrete
  const retail = b.style.id === 'neon' && variant % 4 !== 3
  const inset = retail ? 1.82 : 0
  m.box(0, base + h * 0.5, -(depth + inset) * 0.5 - 0.42, w, h, depth - inset, finish)
  // Leaving a recess between the piers lets a shadow travel over the
  // glazing as the lighting direction and viewing position change.
  const cols = Math.max(3, Math.round(w / (classical ? 2.4 : 2.65)))
  const bw = w / cols
  const offset = glass ? 0 : 0.12
  for (let j = 0; j < n; j++) {
    const y = base + j * floor
    const sill = glass ? 0.18 : classical ? 0.69 : 0.55
    const lintel = glass ? 0.12 : classical ? 0.82 : 0.44
    const hh = floor - sill - lintel
    const cy = y + sill + hh * 0.5
    for (let f = 0; f < 2; f++)
      m.front(
        (f - 0.5) * w * 0.5,
        y + floor * 0.5,
        -0.354 - (j === 0 ? inset : 0),
        w * 0.5,
        floor,
        face,
        classical ? 0.124 : 0.039,
        sheet,
      )
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * bw - w * 0.5
      const ww = bw - (classical ? 0.74 : glass ? 0.133 : 0.32)
      const lit = r() < (j === 0 ? 0.81 : 0.58)
      const index = lit ? Math.floor(r() * 12) : 12 + Math.floor(r() * 4)
      const emission = 0.56 + r() * 0.48
      const intensity = night ? (lit ? emission : 0.08) : 0.17
      m.front(
        x,
        cy,
        -0.298 - (j === 0 ? inset : 0),
        ww,
        hh,
        lit ? 0xe1e6fe : 0x727da4,
        intensity,
        room(index),
      )
      b.panes.front(x, cy, -0.227, ww, hh, 0x5a86a2)
      const jamb = classical ? 0.147 : 0.072
      for (const sign of [-1, 1]) {
        m.box(x + sign * ww * 0.5, cy, -0.184, jamb, hh, 0.341, trimTone, 0.023, false)
        m.front(x, cy + sign * hh * 0.5, -0.08, ww, jamb, trimTone)
      }
      m.front(x, cy, -0.197, 0.054, hh, metal)
      m.front(x, cy + hh * 0.27, -0.194, ww, 0.063, metal)
      if (classical) {
        m.box(x, y + sill - 0.058, 0.03, ww + 0.33, 0.166, 0.38, trimTone)
        if (j === 0) arch(b, x, y + floor - lintel - 0.12, 0.039, ww * 0.5, trimTone)
        else m.box(x, y + floor - lintel + 0.15, -0.033, ww + 0.39, 0.14, 0.32, trimTone)
      }
    }
    m.box(0, y + 0.046, offset, w, 0.19, 0.42, trimTone)
    if (heritage || glass || variant % 3 === 0)
      m.front(
        0,
        y + 0.138,
        0.224 + offset,
        w - 0.096,
        0.03,
        night ? 0xffb778 : 0xffdc91,
        night ? 0.79 : 0.048,
      )
    if (j === 0 && retail) upstairs(b, w, y, variant, cols)
    if (j === 0 && b.style.id === 'neon') marquees(b, w, y, variant)
    if (!garage && !glass && j === 0 && r() < 0.63 && !retail) balcony(b, w - 0.16, y + 0.22, classical)
    if (neon && !glass && j === 1 && variant % 2 === 0) equipment(b, w * 0.33, y + 0.12)
    if (j === 0 && neon && variant % 4 === 0 && !(retail && variant === 8)) {
      // A close foreground screen of timber fins across the upper dining room.
      const count = Math.round(w / (retail ? 0.322 : 0.228))
      for (let k = 1; k < count; k++) {
        const x = -w / 2 + (k * w) / count
        m.box(
          x,
          y + floor / 2,
          0.016,
          retail ? 0.043 : 0.064,
          floor - 0.14,
          retail ? 0.112 : 0.19,
          0x774730,
          0.137,
          false,
        )
      }
    }
  }
  for (const side of [-1, 1]) {
    m.box((side * (w - 0.118)) / 2, base + h * 0.5, -0.14, 0.21, h, 0.59, trimTone)
    if (classical) {
      m.rod(
        [side * (w - 0.27) * 0.5, base, 0.25],
        [side * (w - 0.27) * 0.5, top, 0.25],
        0.156,
        0.148,
        trimTone,
        0.097,
      )
      m.box(side * (w - 0.27) * 0.5, top - 0.21, 0.23, 0.485, 0.33, 0.51, trimTone)
    }
    if (neon && !glass)
      m.rod(
        [side * (w - 0.51) * 0.5, base, 0.32],
        [side * (w - 0.51) * 0.5, top, 0.32],
        0.043,
        0.043,
        0x535057,
        0,
        5,
      )
  }
  m.box(0, top, -depth / 2, w + 0.2, 0.37, depth + 0.89, trimTone)
  if (classical) {
    m.box(0, top - 0.36, 0, w + 0.106, 0.147, 0.69, finish)
    m.box(0, top + 0.28, -depth * 0.5, w + 0.3, 0.106, depth + 1.14, finish)
    const ridge = top + 1.8 + r() * 0.76
    m.quad(
      [-w / 2, top + 0.29, 0.4],
      [w / 2, top + 0.29, 0.4],
      [w / 2 - 0.69, ridge, -1.74],
      [-w / 2 + 0.69, ridge, -1.74],
      0x49515b,
      0,
      trim,
    )
    m.box(0, ridge, -3.43, w - 1.22, 0.127, 4.3, 0x3e414a)
    for (const side of [-1, 1]) m.box(side * w * 0.285, ridge - 0.21, -1.13, 0.74, 1.52, 0.68, finish)
  } else if (office || (!garage && !garden && r() > 0.21)) {
    const floors = office ? 11 + Math.floor(r() * 17) : 3 + Math.floor(r() * 9)
    const setback = office ? 0.51 : 1.27 + r()
    curtainWall(b, w, top, floors * 3.28, -setback, depth, variant % 3 !== 0, glass ? 0xc5e2ff : 0xb6c5e4)
    if (glass || office) {
      const count = Math.floor(w / 1.83)
      for (let i = 0; i <= count; i++) {
        const x = (i / count - 0.5) * w
        m.box(x, top + floors * 1.64, -setback + 0.15, 0.133, floors * 3.28, 0.37, slate, 0, false)
        if (office && i % 2 === 0)
          m.front(
            x,
            top + floors * 1.64,
            -setback + 0.346,
            0.047,
            floors * 3.28,
            0x9edfff,
            night ? 0.91 : 0.04,
          )
      }
    }
    roof(b, w, top + floors * 3.28, depth, -setback, true)
  } else roof(b, w, top, depth, 0, false)
}
