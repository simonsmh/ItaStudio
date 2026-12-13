import { officeGlass, type UV } from './atlas'
import type { Block, P } from './geometry'

const ivory = 0xffe3b2,
  aqua = 0x78dfff,
  rose = 0xff568b,
  blue = 0x467dd6
const roof = 0x5f7792

/** The WFC's swept faces, open trapezoidal sky portal and upper deck.
 * The long elevation faces the opposite promenade, rather than the grid.
 * The portal is open through the entire thickness including its soffit. */
export function worldFinancialCenter(b: Block, x: number) {
  const m = b.at(x, -1, 67)
  const l = b.style.night ? 1.89 : 0.133
  const p = (u: number, y: number, v: number): P => [u * 0.782 - v * 0.623, y, u * 0.623 + v * 0.782]
  const edge = (a: P, d: P, r = 0.069, c = aqua, power = l) => m.rod(a, d, r, r, c, power, 4)
  const [u, v, right, top] = officeGlass(18, 58, 23208)
  for (let i = 0; i < 4; i++) {
    const t = i / 4,
      q = (i + 1) / 4
    const y = t * 19.42,
      h = q * 19.42
    const a = 3.116 - t * 0.831,
      c = 3.116 - q * 0.831
    const z = 2.688 - 1.965 * t * t,
      d = 2.688 - 1.965 * q * q
    const uv: UV = [u, v + (top - v) * t, right, v + (top - v) * q]
    for (const s of [-1, 1]) {
      const A = p(-s * a, y, s * z),
        B = p(s * a, y, s * z),
        C = p(s * c, h, s * d),
        D = p(-s * c, h, s * d)
      m.quad(A, B, C, D, 0xb7e4ff, b.style.night ? 0.953 : 0.143, uv)
      m.quad(B, p(a * s, y, -s * z), p(c * s, h, -s * d), C, 0x7ab0dc, b.style.night ? 0.712 : 0.132, uv)
      edge(A, D, 0.068, aqua, l * 0.74)
      edge(B, C, 0.083, aqua, l * 0.9)
      if (s === 1) {
        edge(p(s * (a * 0.942), y, z + 0.063), p(s * c * 0.942, h, d + 0.063), 0.039, ivory, l * 0.64)
        edge(p(-a, h, d + 0.101), p(a, h, d + 0.101), 0.041, aqua, l * 0.72)
      }
    }
  }
  const y = 19.42,
    h = 24.03
  for (const s of [-1, 1]) {
    const A = p(2.285 * s, y, 0.723),
      B = p(2.39 * s, h, 0.393)
    const C = p(0.737 * s, y, 0.723),
      D = p(1.782 * s, h, 0.393)
    const E = p(2.285 * s, y, -0.723),
      F = p(2.39 * s, h, -0.393)
    const G = p(0.737 * s, y, -0.723),
      H = p(1.782 * s, h, -0.393)
    const uv = officeGlass(4, 12, s * 39)
    if (s === 1) {
      m.quad(C, A, B, D, 0xb5d5fc, 0.67, uv)
      m.quad(A, E, F, B, roof, 0.367)
      m.quad(E, G, H, F, blue, 0.237, uv)
      m.quad(G, C, D, H, ivory, l * 0.29)
    } else {
      m.quad(A, C, D, B, 0xaadafc, 0.729, uv)
      m.quad(E, A, B, F, roof, 0.367)
      m.quad(G, E, F, H, blue, 0.237, uv)
      m.quad(C, G, H, D, ivory, l * 0.29)
    }
    edge(A, B, 0.079)
    edge(C, D, 0.104, ivory, l * 1.07)
    edge(E, F, 0.047, aqua, l * 0.79)
    edge(G, H, 0.052, aqua, l * 0.86)
    edge(B, p(2.39 * s, h + 0.59, 0.411), 0.079)
  }
  m.quad(p(-0.737, y, 0.723), p(0.737, y, 0.723), p(0.737, y, -0.723), p(-0.737, y, -0.723), roof, 0.39)
  m.quad(p(-2.39, h, -0.399), p(2.39, h, -0.399), p(2.39, h, 0.399), p(-2.39, h, 0.399), aqua, l * 0.41)
  m.quad(
    p(-2.39, h, 0.411),
    p(2.39, h, 0.411),
    p(2.39, h + 0.59, 0.411),
    p(-2.39, h + 0.59, 0.411),
    0xc6e7ff,
    0.98,
    officeGlass(18, 2, 8622),
  )
  m.quad(
    p(-2.39, h + 0.59, 0.411),
    p(2.39, h + 0.59, 0.411),
    p(2.39, h + 0.59, -0.411),
    p(-2.39, h + 0.59, -0.411),
    roof,
    0.31,
  )
  edge(p(-2.41, h + 0.588, 0.438), p(2.41, h + 0.588, 0.438), 0.108)
  edge(p(-2.41, h + 0.033, 0.431), p(2.41, h + 0.033, 0.431), 0.059, ivory)
}

/** Five small Sky Hotel globes in the negative space between the large
 * spheres, plus the open-legged observation podium at the foot of the Pearl. */
export function capsules(b: Block) {
  const {
    masonry: m,
    style: { night },
  } = b
  const l = night ? 1.674 : 0.17
  for (let i = 0; i < 5; i++) {
    const y = 8.334 + i * 1.136
    const x = -0.233,
      z = 0.224
    m.rod([x, y - 0.454, z], [x, y - 0.141, z], 0.349, 0.752, rose, l * 0.45, 12)
    m.rod([x, y - 0.141, z], [x, y + 0.141, z], 0.752, 0.752, 0x6b87cd, l * 0.32, 12)
    m.rod([x, y + 0.141, z], [x, y + 0.455, z], 0.752, 0.349, rose, l * 0.57, 12)
    m.rod([x, y + 0.096, z], [x, y + 0.169, z], 0.787, 0.787, ivory, l, 12)
  }
  for (const y of [0.254, 1.316, 1.561]) {
    m.rod([0, y, 0], [0, y + 0.135, 0], 3.73 - y * 0.579, 3.73 - y * 0.579, ivory, l * 0.87, 16)
  }
  m.rod([0, 0.331, 0], [0, 1.39, 0], 3.522, 2.847, 0x93c6fc, 0.44, 16, officeGlass(62, 4, 44651))
  for (const y of [17.214, 18.61]) {
    m.rod([0, y, 0], [0, y + 0.103, 0], 0.267, 0.267, rose, l, 8)
  }
}

/** The Huangpu terminal's long canopy rises in successive tensile spans.
 * Its footprint sits entirely above the quay, in front of the office podiums. */
export function quayside(b: Block) {
  const m = b.at(16.19, -1, 50.25)
  const l = b.style.night ? 1.171 : 0.11
  function arch(x: number, height: number, z: number): P {
    return [x, height, z]
  }
  m.box(0, 0.38, -1.92, 16.35, 0.73, 3.782, 0x324657, 0.116)
  m.front(0, 0.399, -0.018, 15.97, 0.605, ivory, 0.748, officeGlass(54, 2, 12853))
  m.box(0, 0.787, -1.6, 16.51, 0.071, 3.284, ivory, l)
  for (let j = -2; j <= 2; j++) {
    const x = j * 3.297
    const h = 1.387 + 0.098 * (j + 2)
    m.rod([x, 0.739, -0.927], [x, 2.846, -1.322], 0.089, 0.028, roof, l * 0.581, 4)
    for (let i = 0; i < 4; i++) {
      const a = x + (i - 2) * 0.825,
        c = a + 0.825
      const y = h + 0.701 * Math.sin(i * Math.PI * 0.25),
        d = h + 0.701 * Math.sin((i + 1) * Math.PI * 0.25)
      m.quad(
        arch(a, 0.891, 0.04),
        arch(c, 0.891, 0.04),
        arch(c, d, 0.04),
        arch(a, y, 0.04),
        0x376085,
        l * 0.461,
      )
      m.quad(
        arch(a, y, 0.05),
        arch(c, d, 0.05),
        arch(c, d + 0.186, -1.864),
        arch(a, y + 0.186, -1.864),
        ivory,
        l * 0.69,
      )
      m.rod(arch(a, y, 0.086), arch(c, d, 0.086), 0.077, 0.077, ivory, l * 1.23, 4)
      m.front(a, (y + 0.87) / 2, 0.071, 0.056, y - 0.868, ivory, l * 0.699)
    }
  }
}
