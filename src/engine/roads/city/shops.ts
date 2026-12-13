import { blade, fascia, grille, menu, noren, oak, product, stone, trim } from './atlas'
import { type Block } from './geometry'

const frame = 0x262a35,
  brass = 0xb29156,
  lacquer = 0x492e29
const warm = 0xffad54,
  ice = 0x86caff

function lantern(b: Block, x: number, y: number, z: number, drop: number, white: boolean) {
  const m = b.masonry,
    c = white ? 0xfff3d6 : 0xff922e
  const at = y - drop
  m.rod([x, y, z], [x, at + 0.19, z], 0.015, 0.015, frame, 0, 4)
  m.rod([x, at - 0.22, z], [x, at + 0.21, z], 0.12, 0.12, frame, 0, 8)
  for (const side of [-1, 1]) {
    m.rod([x, at, z], [x, at + 0.117 * side, z], 0.188, 0.162, c, b.style.night ? 2.54 : 0.52, 10, grille)
    m.rod(
      [x, at + 0.117 * side, z],
      [x, at + 0.179 * side, z],
      0.162,
      0.102,
      c,
      b.style.night ? 2.27 : 0.51,
      10,
      grille,
    )
  }
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3
    const px = Math.cos(a) * 0.18,
      pz = Math.sin(a) * 0.18
    m.rod(
      [x + px * 0.87, at - 0.151, z + pz * 0.87],
      [x + px * 0.87, at + 0.151, z + pz * 0.87],
      0.008,
      0.008,
      frame,
      0.091,
      3,
    )
  }
  b.glow(x, at, z + 0.16, 0.86, c, 0.22)
}
function interior(b: Block, w: number, h: number, d: number, shop: number) {
  const {
    masonry: m,
    style: { night, garage },
  } = b
  const food = shop === 0 || shop === 1 || shop === 3
  const cold = shop === 2 || shop === 8 || shop === 6
  const oakTone = cold ? 0x52616c : 0x8b553a
  const light = cold ? 0xbde5ff : 0xffb969
  const finish = food ? 0x73402a : cold ? 0x283541 : 0x5b483e
  const depth = garage ? 5.5 : d
  // Floor, two returns, display wall and suspended ceiling enclose a walk-in
  // shop. All surfaces are at their real depths behind the front glazing.
  m.horizontal(0, 0.19, -depth / 2, w, depth, cold ? 0x615f64 : 0xa36b47, night ? 0.36 : 0.08, stone)
  m.horizontal(0, h - 0.1, -depth / 2, w, -depth, oakTone, night ? 0.53 : 0.09, trim)
  const count = Math.max(2, Math.round(w / 4.2))
  const bay = w / count
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * bay - w / 2
    m.front(x, h / 2, -depth, bay, h, 0xffffff, night ? 1.49 : 0.37, product(shop))
    if (i > 0) m.box(x - bay / 2, h * 0.5, -depth + 0.04, 0.11, h, 0.13, frame, 0, false)
    m.box(x, h - 0.22, -depth + 0.15, bay - 0.15, 0.045, 0.35, light, night ? 1.8 : 0.24)
    if (shop !== 4 && shop !== 6 && shop !== 8) {
      m.box(x, h * 0.5 - 0.04, -depth + 0.13, bay - 0.1, 0.06, 0.27, finish, 0.32)
      m.front(x, h * 0.5 - 0.069, -depth + 0.274, bay - 0.1, 0.014, light, night ? 1.32 : 0.4)
    }
  }
  for (const side of [-1, 1]) {
    const xx = (w * 0.5 - 0.112) * side
    m.end(
      xx,
      h * 0.5,
      -depth * 0.5,
      -side * (depth - 0.18),
      h - 0.09,
      0xfff1de,
      night ? 0.96 : 0.36,
      product(shop),
    )
    m.box(
      xx - side * 0.054,
      h - 0.13,
      -depth * 0.51,
      0.078,
      0.087,
      depth - 0.237,
      light,
      night ? 1.74 : 0.4,
    )
    m.box(xx - side * 0.036, 0.59, -depth * 0.51, 0.051, 0.037, depth - 0.28, brass, 0.29)
    m.box(xx - 0.043 * side, h * 0.5, -depth * 0.26, 0.062, h - 0.28, 0.068, finish, 0.18)
    m.box(w * 0.46 * side, h - 0.18, -depth * 0.5, 0.07, 0.065, depth - 0.45, light, night ? 1.35 : 0.2)
  }
  // Counter with plinth and raised display case.
  const length = w * 0.58
  m.box(-w * 0.12, 0.73, -1.52, length, 1.04, 0.68, finish, 0.24)
  m.front(-w * 0.12, 0.8, -1.174, length - 0.2, 0.78, cold ? 0x6b879f : 0xb98258, 0.37, cold ? grille : oak)
  m.box(-w * 0.12, 1.28, -1.52, length + 0.09, 0.1, 0.78, cold ? 0x151b26 : 0xc48852, 0.48)
  m.front(-w * 0.12, 1.225, -1.126, length, 0.02, light, night ? 1.28 : 0.48)
  if (food) {
    for (let i = 0; i < 3; i++) {
      const x = -0.32 * w + i * 0.19 * w
      m.rod([x, 0.2, -0.62], [x, 0.89, -0.62], 0.062, 0.04, brass, 0.15)
      m.rod([x, 0.8, -0.62], [x, 0.9, -0.62], 0.22, 0.217, lacquer, 0.28, 8)
      m.rod([x, 0.2, -0.62], [x, 0.24, -0.62], 0.23, 0.19, frame)
      lantern(b, x, h - 0.12, -0.91, 0.54 + (i % 2) * 0.16, shop === 1)
    }
    for (let i = 0; i < 4; i++) {
      const x = w * -0.35 + i * 0.27
      m.box(x, 1.47, -1.49, 0.115, 0.29, 0.13, i % 3 === 1 ? 0xa07330 : 0x314c30, 0.53)
      m.front(x, 1.47, -1.42, 0.11, 0.14, 0xf3d5a2, 0.76)
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const x = w * (-0.29 + i * 0.19)
      m.box(x, 1.56, -1.42, 0.62, 0.48, 0.32, frame, 0.19)
      const [u, v, uu, vv] = product(shop)
      const dx = (uu - u) / 3,
        dy = (vv - v) / 3
      m.front(x, 1.56, -1.25, 0.59, 0.43, 0xffffff, night ? 0.94 : 0.5, [
        u + (i + 0.063) * dx,
        v + 1.1 * dy,
        u + (i + 0.94) * dx,
        v + 1.926 * dy,
      ])
    }
    m.box(0, h - 0.14, -0.96, w - 0.45, 0.06, 0.17, 0xffedcb, night ? 1.54 : 0.5)
  }
}

function board(b: Block, x: number, index: number) {
  const m = b.masonry
  m.box(x, 0.814, 0.66, 0.69, 1.02, 0.085, lacquer)
  m.front(x, 0.814, 0.708, 0.65, 0.975, 0xffffff, 0.42, menu)
  m.front(x, 1.203, 0.714, 0.613, 0.17, 0xffffff, 0.68, fascia(index))
  for (const i of [-1, 1])
    for (const k of [-1, 1]) {
      const ax = x + 0.313 * i
      m.rod([ax, 0.14, 0.64 + k * 0.29], [ax, 1.28, 0.64], 0.026, 0.023, brass, 0.1, 4)
    }
}

function curtains(b: Block, w: number, y: number) {
  const m = b.masonry
  m.rod([-w * 0.5, y, 0.54], [w * 0.5, y, 0.54], 0.026, 0.026, brass, 0.1)
  const n = 6
  for (let i = 0; i < n; i++) {
    const x = -w * 0.5 + ((i + 0.5) * w) / n
    const length = 0.69 + b.r() * 0.11
    const color = i < 4 ? 0xffffff : 0xffefd0
    // A split curtain with a slight kick at the hem.
    const ext = 0.51 + b.r() * 0.11
    const top = y - 0.09
    const half = (w / n) * 0.487
    m.quad(
      [x - half, top - length, ext],
      [x + half, top - length, ext + 0.03],
      [x + half, top, 0.54],
      [x - half, top, 0.54],
      color,
      0.49,
      i < 4 ? noren : trim,
    )
    for (const s of [-1, 1]) m.front(x + s * half * 0.8, y - 0.05, 0.568, 0.076, 0.13, color, 0.19)
  }
}

function garageDoor(b: Block, w: number, h: number, index: number) {
  const m = b.masonry
  const coating = [0xd73226, 0x1865a3, 0x396887, 0xda3d27][index % 4]
  const open = index % 4 !== 1
  if (!open) m.front(0, h * 0.5, -0.03, w, h, 0x8192a5, 0, grille)
  const drop = open ? (index % 3 === 1 ? 1.23 : 0.52) : h * 0.57
  m.front(0, h - drop / 2, 0.061, w, drop, 0x99a0ad, 0, grille)
  m.box(0, h - drop, 0.055, w, 0.09, 0.1, 0x131821)
  for (const side of [-1, 1]) {
    m.box(side * w * 0.447, h / 2, 0.08, 0.18, h, 0.21, coating, 0.13)
    for (let i = 0; i < 3; i++) m.front(side * w * 0.447, 0.39 + i * 0.22, 0.19, 0.18, 0.1, 0xffca35, 0.16)
  }
  // Car lift and service light rails.
  if (open)
    for (const s of [-1, 1]) {
      m.box(s * 1.43, 1.61, -0.56, 0.28, 2.94, 0.38, coating, 0.13)
      const lift = index % 3 === 1 ? 1.15 : 0.41
      m.box(s * 1.07, lift, -0.405, 1.11, 0.15, 0.63, 0xe8ae2a, 0.24)
      m.box(s * 1.43, lift + 0.15, -0.331, 0.32, 0.51, 0.18, frame, 0.18)
      m.box(s * 0.57, lift + 0.087, -0.367, 0.178, 0.092, 0.303, 0x232932, 0.129)
      m.front(s * 1.43, 1.59, -0.364, 0.044, 2.37, 0xe5f6ff, 1.35)
    }
  // Wheeled steel cabinet, drawers, work light and hanging air line.
  const cart = -w * 0.326
  m.box(cart, 0.754, 0.57, 1.176, 0.869, 0.589, coating, 0.171)
  m.box(cart, 1.21, 0.57, 1.244, 0.083, 0.631, frame, 0.22)
  for (let i = 0; i < 5; i++) {
    m.front(cart, 0.478 + i * 0.148, 0.874, 1.013, 0.117, coating, 0.103)
    m.front(cart, 0.528 + i * 0.148, 0.88, 0.98, 0.025, 0x999fa8, 0.282)
  }
  for (const s of [-1, 1]) {
    m.rod([cart + 0.46 * s, 0.231, 0.671], [cart + 0.46 * s, 0.231, 0.793], 0.097, 0.097, 0x232732, 0.14, 8)
    m.rod([cart + 0.46 * s, 0.231, 0.791], [cart + 0.46 * s, 0.231, 0.8], 0.052, 0.001, 0x808894, 0.29, 8)
  }
  if (open) {
    m.box(cart, 1.336, 0.6, 0.29, 0.176, 0.234, frame)
    m.box(cart, 1.61, 0.61, 0.161, 0.391, 0.122, 0xffe8a9, 0.84)
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 3
      const d = ((i + 1) * Math.PI) / 3
      m.rod(
        [cart + 0.102 * Math.cos(a), h - 0.056 * i, 0.47 + 0.106 * Math.sin(a)],
        [cart + 0.102 * Math.cos(d), h - 0.056 * (i + 1), 0.47 + 0.106 * Math.sin(d)],
        0.016,
        0.016,
        0xf98f2f,
        0.241,
        4,
      )
    }
    m.rod([cart + 0.103, h - 1.014, 0.47], [cart + 0.079, 1.96, 0.61], 0.018, 0.018, 0xe97812, 0.26, 4)
  }
  for (let i = 0; i < 2 + (index % 3); i++) {
    const x = w * 0.36,
      base = 0.145 + i * 0.228
    m.rod([x, base, 0.76], [x, base + 0.213, 0.76], 0.387, 0.387, 0x1d1f26, 0, 12)
    m.rod([x, base + 0.09, 0.76], [x, base + 0.113, 0.76], 0.39, 0.39, 0x3a3b42, 0, 12)
  }
}

function projectingSign(b: Block, w: number, y: number, index: number) {
  const {
    masonry: m,
    style: { night, signs },
  } = b
  const sign = signs[index]
  const h = index === 21 ? 6.39 : 3.7 + b.r() * 3.12,
    d = h * 0.258,
    x = w * 0.5 - 0.29,
    z = d * 0.5 + 1.16
  const center = y + h / 2
  const c = sign.hue
  // A blade at right angles to the shop. Both faces are typeset towards
  // passing traffic, one reads correctly even when driving in reverse.
  for (const side of [-1, 1]) {
    m.box(x, center + h * 0.37 * side, 0.59, 0.15, 0.135, 1.47, frame)
    m.box(x, center + h * 0.46 * side, z, 0.29, 0.055, d + 0.19, 0x637086)
  }
  m.box(x, center, z, 0.334, h, d, 0x282a3b)
  m.front(x, center, z + d * 0.5 + 0.007, 0.093, h - 0.17, c, night ? 1.15 : 0.23)
  for (const side of [-1, 1]) {
    m.end(
      x + side * 0.173,
      center,
      z,
      (d - 0.082) * side,
      h - 0.1,
      0xffffff,
      night ? 1.47 : 0.27,
      blade(index),
    )
    b.glow(x + side * 0.192, center, z, 3.1, c, 0.062)
  }
  b.glow(x, center, z + d * 0.5 + 0.11, 2.5, c, 0.073)
  b.light(x, y + 0.45, z + d * 0.55 + 0.3, c, night ? 32 : 5, 13)
}

export function storefront(b: Block, w: number, height: number, index: number, bladeIndex: number | null) {
  const {
    masonry: m,
    style: { night, signs, european, garden, water, garage, office, neon },
  } = b
  const sign = signs[index]
  const shop = sign.shop
  const bay = height - 1.17
  const dark = garage ? 0x272c36 : sign.serif ? 0x2d221f : 0x161f2e
  const pale = water || european
  const sideFinish = pale ? 0xc5b79e : sign.serif ? 0x6c4940 : 0x4e535e
  const fasciaColor = shop === 2 || shop === 8 ? sign.hue : shop === 6 ? ice : warm
  const width = w - 0.57
  const covered = sign.serif && !garage && !office && (pale || garden || shop === 3 || shop === 1)
  interior(b, width, bay, 3.16 + b.r() * 0.7, shop)
  // Structural piers, recessed door threshold and split transoms.
  for (const side of [-1, 1]) {
    m.box(side * (w - 0.32) * 0.5, height * 0.5, -1.95, 0.335, height, 4.29, sideFinish, 0, false)
    m.front(side * (w - 0.32) * 0.5, height * 0.5, 0.203, 0.33, height, sideFinish, 0, trim)
    m.box(side * (w - 0.32) * 0.5, 0.33, 0.09, 0.37, 0.37, 0.31, dark)
  }
  m.box(0, 0.19, 0.073, width, 0.096, 0.45, 0x746b62, 0.06)
  m.horizontal(0, 0.247, 0.07, width, 0.42, 0x927d75, 0.11, stone)
  if (!garage || shop !== 6) {
    const n = Math.min(10, Math.max(4, Math.round(w / 1.34)))
    const pane = width / n
    for (let i = 0; i <= n; i++) {
      const x = -width * 0.5 + i * pane
      m.box(x, bay * 0.5, 0.017, i === n - 2 ? 0.12 : 0.062, bay, 0.128, dark, 0.09, false)
      if (i < n) {
        b.panes.front(x + pane / 2, bay * 0.51, 0.027, pane - 0.065, bay - 0.27, 0x8ab2c9)
        m.front(x + 0.047, bay * 0.514, 0.086, 0.011, bay - 0.24, brass, 0.28)
      }
    }
    for (const y of [0.29, bay - 0.54, bay - 0.03]) m.box(0, y, 0.037, width, 0.068, 0.14, dark, 0.11)
    const door = width * 0.5 - pane * 2
    for (const i of [-1, 1]) m.box(door + 0.124 * i, 1.24, 0.147, 0.034, 0.69, 0.068, brass, 0.24)
  } else garageDoor(b, width, bay, index)

  // Cantilever light box and down-facing strip give shaded daylight depth
  // and a crisp lower highlight in the night reflection.
  const fasciaHeight = height - bay
  m.box(0, bay + fasciaHeight * 0.5, -1.5, w, fasciaHeight, 3.63, dark, 0, false)
  m.front(
    0,
    bay + fasciaHeight * 0.5,
    0.323,
    w - 0.08,
    fasciaHeight - 0.04,
    dark,
    0.14,
    sign.serif ? oak : trim,
  )
  m.box(0, bay + 0.035, 0.24, w, 0.121, 0.95, dark)
  m.box(0, height - 0.035, 0.2, w - 0.06, 0.106, 0.56, sideFinish)
  const fasciaWidth = Math.min(w - (garage ? 1.1 : 0.9), garage ? 6.1 : office ? 3.68 : 4.55)
  m.box(0, bay + 0.613, 0.361, fasciaWidth + 0.073, 0.938, 0.08, dark)
  m.front(
    0,
    bay + 0.615,
    0.407,
    fasciaWidth,
    0.899,
    0xffffff,
    night ? (neon ? 1.42 : 1.09) : 0.29,
    fascia(index),
  )
  m.box(0, bay - 0.036, 0.52, w - 0.61, 0.04, 0.043, fasciaColor, night ? 2.13 : 0.33)
  if (covered) {
    const awningColor = pale
      ? [0x791e27, 0x17372c, 0x1f3145, 0x744633][index % 4]
      : sign.serif
        ? 0x652135
        : 0x1c342d
    const x = width * 0.49
    m.quad(
      [-x, bay - 0.52, 1.28],
      [x, bay - 0.52, 1.28],
      [x, bay - 0.06, 0.14],
      [-x, bay - 0.06, 0.14],
      awningColor,
      0.18,
    )
    m.quad(
      [x, bay - 0.52, 1.28],
      [-x, bay - 0.52, 1.28],
      [-x, bay - 0.06, 0.14],
      [x, bay - 0.06, 0.14],
      awningColor,
      0.19,
    )
    m.front(0, bay - 0.617, 1.28, width * 0.98, 0.207, awningColor, 0.11)
    m.front(0, bay - 0.688, 1.284, width * 0.98, 0.017, 0xdfbd89, 0.22)
    for (let i = -5; i <= 5; i++) {
      const q = i * width * 0.086
      m.quad(
        [q - 0.038, bay - 0.51, 1.29],
        [q + 0.038, bay - 0.51, 1.29],
        [q + 0.038, bay - 0.05, 0.14],
        [q - 0.038, bay - 0.05, 0.14],
        0xeacda0,
        0.16,
      )
    }
  }
  if (neon && shop === 0) {
    curtains(b, width * 0.68, bay - 0.14)
    const at = -w * 0.5 + 0.279
    m.box(at, 1.81, 0.331, 0.609, 2.326, 0.176, frame)
    m.front(at, 1.81, 0.426, 0.544, 2.236, 0xffffff, night ? 1.61 : 0.32, blade(21))
    b.glow(at, 1.81, 0.493, 1.463, 0xff2caa, 0.132)
  }
  if (shop === 0 || shop === 1 || shop === 3) {
    board(b, -width * 0.385, index)
    for (const side of [-1, 1])
      lantern(b, width * 0.425 * side, bay - 0.04, 0.51, covered ? 0.91 : 0.53, false)
  }
  const tone = shop === 8 || shop === 2 || garage ? ice : warm
  b.glow(0, bay - 0.145, 0.85, w * 0.42, tone, 0.046)
  if (bladeIndex !== null) projectingSign(b, w, height - 0.3, bladeIndex)
  else b.light(0, bay - 0.57, 0.95, tone, night ? 15 : 3, 10)
}
