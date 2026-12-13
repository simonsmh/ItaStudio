import { districtPanel, fascia, grille, oak, product, type UV } from './atlas'
import type { Block, Side } from './geometry'

const iron = 0x252737,
  trim = 0x687382,
  ivory = 0xffebc5,
  amber = 0xffae4f,
  paper = 0xffffff

/** A second, recessed tenant. The slab, reveals and fixtures are inside the
 * glass: a passing camera sees the rows shift against the rear room texture. */
export function upstairs(b: Block, w: number, y: number, variant: number, cols: number) {
  const {
    masonry: m,
    style: { night, signs },
  } = b
  const bar = variant % 4 === 0,
    food = (bar || variant % 4 === 2) && variant !== 8
  const tone = food ? 0xffb564 : 0x86dfff
  const shelf = food ? 0x602f22 : iron
  const back = -2.03
  const top = y + 3.25
  const tenant = (variant + 7 + b.index * 5) % signs.length
  m.horizontal(0, top, -1.13, w, -1.86, shelf, 0.2)
  m.front(0, y + 0.29, -0.267, w, 0.56, shelf, 0.094)
  m.horizontal(0, y + 0.18, -1.13, w, 1.86, shelf)
  for (const s of [-1, 1]) m.end(s * (w * 0.5 - 0.077), y + 1.68, -1.1, -s * 1.85, 3.12, shelf, 0.247)
  // A warm bar with a rack of bottles, or cool-lit upper floor retail shelving.
  const bay = (w - 0.2) / cols
  for (let i = 0; i < cols; i++) {
    const x = (i + 0.5 - cols * 0.5) * bay
    const light = night ? 0.92 : 0.28
    if (i !== 1 || !food) {
      m.front(x, y + 1.534, back, bay - 0.11, 2.43, food ? 0xffd7a9 : paper, light, product(food ? 0 : 5))
      m.front(x, y + 2.771, back + 0.02, bay - 0.033, 0.049, ivory, night ? 2.1 : 0.4)
    }
    if (food) {
      m.front(x - 0.27, y + 0.99, -1.128, bay * 0.53, 0.67, 0x5c3029, 0.26, oak)
      const height = y + 2.11 + (i % 2) * 0.077
      m.front(x - 0.324, (height + top) * 0.5, -0.71, 0.019, top - height, iron)
      // Tapered paper shades with a dark cap and a hot lower lip.
      m.rod(
        [x - 0.324, height, -0.71],
        [x - 0.324, height + 0.233, -0.71],
        0.218,
        0.104,
        amber,
        night ? 1.429 : 0.39,
        6,
      )
      m.front(x - 0.324, height + 0.244, -0.706, 0.145, 0.052, iron)
      m.front(x - 0.324, height - 0.024, -0.615, 0.302, 0.042, ivory, night ? 2.3 : 0.5)
      b.glow(x - 0.324, height - 0.015, -0.49, 0.793, amber, 0.115)
    } else {
      m.horizontal(x, y + 2.914, -1.26, bay - 0.196, -0.061, paper, night ? 1.96 : 0.37)
      m.front(x, y + 1.106, -0.923, bay - 0.226, 1.369, 0xffedda, light * 0.77, product(5))
      m.end(x + bay * 0.5 - 0.104, y + 1.096, -1.148, 0.422, 1.392, iron, 0.14)
      m.front(x, y + 1.796, -0.884, bay - 0.16, 0.056, tone, night ? 1.59 : 0.19)
    }
  }
  if (food) {
    m.box(0, y + 0.914, -0.68, w - 0.258, 0.128, 0.568, 0x985634, 0.38, false)
    m.front(0, y + 0.821, -0.424, w - 0.29, 0.055, amber, night ? 1.46 : 0.24)
    m.front(0, y + 0.513, -0.513, w - 0.286, 0.54, 0x633121, 0.428, oak)
  }
  if (!bar) {
    const l = night ? 1.216 : 0.289
    const sw = Math.min(w - 0.43, 4.76)
    m.box(0, y + 2.827, 0.075, sw, 0.81, 0.343, iron, 0.153, false)
    m.front(0, y + 2.827, 0.259, sw - 0.114, 0.716, paper, l, fascia(tenant))
    m.front(0, y + 2.385, 0.258, sw, 0.035, signs[tenant].hue, l * 1.54)
    b.glow(0, y + 2.44, 0.283, 2, signs[tenant].hue, 0.055)
  }
}

function lightbox(b: Block, x: number, y: number, z: number, w: number, h: number, uv: UV, tone: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  m.box(x, y, z, w + 0.086, h + 0.098, 0.193, iron, 0.12, false)
  m.front(x, y, z + 0.108, w, h, paper, night ? 1.34 : 0.329, uv)
  m.front(x, y + h / 2 + 0.032, z + 0.113, w, 0.033, tone, night ? 1.9 : 0.238)
  b.glow(x, y + h * 0.36, z + 0.16, Math.min(w, 2.55), tone, 0.057)
}

export function marquees(b: Block, w: number, y: number, variant: number) {
  const m = b.masonry
  if (variant === 8 || variant === 6) hiFi(b, w)
  // Keep sightlines between the blade signs, the window and the street tree.
  const key = (variant * 7 + b.index + Math.abs(Math.floor(m.x * 0.14))) % 9
  if (variant === 8 || key === 4) {
    const width = Math.min(w * 0.62, 4.96)
    lightbox(b, -0.084 * w, y + 5.036, 0.476, width, width * 0.57, districtPanel('theatre'), 0xff5b76)
    for (const s of [-1, 1])
      m.box(
        -0.084 * w + width * 0.407 * s,
        y + 5.036,
        0.121,
        0.077,
        width * 0.46,
        0.514,
        trim,
        0.079,
        false,
      )
  } else if (key === 1 || key === 5) {
    lightbox(b, -0.303 * w, y + 3.72, 0.523, 1.961, 3.019, districtPanel('poster'), 0xff9159)
  }
  // Store directory bolted to the outside pier. A real return is visible
  // from the side, unlike the large flat image behind the glass.
  if (variant % 4 === 1 || key === 6) {
    const x = 0.5 * w - 0.48
    lightbox(b, x, 1.936, 0.348, 0.843, 0.867, districtPanel('directory'), 0xffb355)
    m.front(x, 1.371, 0.422, 0.786, 0.18, ivory, 0.23, grille)
  }
}

export function arcade(b: Block, side: Side) {
  const m = b.at(20.5, side, 11.14)
  const l = b.style.night ? 1.94 : 0.377
  for (const s of [-1, 1]) {
    const x = s * 2.922
    m.box(x, 3.01, 0, 0.278, 5.77, 0.368, iron, 0.038)
    m.front(x, 3.2, 0.194, 0.128, 5.245, 0xe23226, l)
    m.front(x, 3.2, 0.201, 0.028, 5.21, ivory, l)
    m.box(x, 0.548, 0, 0.393, 0.822, 0.443, 0x49424b)
    m.box(x, 5.893, 0, 0.437, 0.152, 0.483, amber, l)
    m.rod([x, 3.1, 0], [s * 1.988, 4.279, 0], 0.08, 0.08, 0xc73c29, l * 0.61, 5)
    b.glow(x, 5.818, 0.13, 0.925, 0xff4122, 0.189)
  }
  m.box(0, 4.899, 0, 6.288, 1.731, 0.422, 0x7b1423, 0.184)
  m.front(0, 4.899, 0.232, 5.964, 1.6, paper, l * 0.819, districtPanel('arcade'))
  for (const y of [4.034, 5.781]) m.box(0, y, 0.093, 6.506, 0.076, 0.425, 0xf3352d, l)
  b.glow(0, 5, 0.342, 3.6, 0xff3d29, 0.136)
  b.light(0, 4.053, 0.347, 0xff573c, b.style.night ? 52 : 7, 14)
}

/** Reserved curb bay, independent of the through lanes, tactile paving and
 * shop entrances. Signs face oncoming traffic as well as the queue. */
export function taxiRank(b: Block, x: number, side: Side) {
  const m = b.at(x, side, 7.811)
  const l = b.style.night ? 1.72 : 0.36
  for (const s of [-1, 1]) {
    m.box(s * 1.614, 1.526, -0.773, 0.106, 2.795, 0.111, iron)
    m.box(s * 1.614, 0.293, -0.773, 0.223, 0.339, 0.211, trim)
    m.rod([s * 1.614, 2.133, -0.773], [s * 1.614, 2.579, 0.76], 0.055, 0.048, trim, 0, 5)
    m.box(s * 1.614, 2.574, 0.061, 0.088, 0.118, 1.946, iron)
    m.box(s * 0.881, 0.342, -0.255, 0.164, 0.425, 0.393, trim)
    for (const y of [0.79, 1.046, 1.303]) m.front(s * 0.76, y, -0.646, 1.544, 0.021, ivory, 0.38)
    b.panes.front(s * 0.767, 1.423, -0.69, 1.532, 2.145, 0x608096)
    m.front(s * 1.614, 1.348, -0.705, 0.108, 0.174, amber, 0.939)
  }
  m.box(0, 2.656, 0.067, 3.858, 0.136, 1.996, 0x344855)
  m.box(0, 2.601, 1.041, 3.908, 0.04, 0.065, amber, l)
  m.box(0, 2.554, -0.296, 3.18, 0.038, 0.123, ivory, l * 1.3)
  m.box(0, 0.554, -0.25, 2.48, 0.119, 0.385, 0x935630, 0.164)
  m.front(0, 0.939, -0.391, 2.472, 0.246, 0x935630, 0.238, oak)
  m.box(0.004, 2.239, 0.864, 1.31, 0.609, 0.125, iron)
  for (const s of [-1, 1])
    m.front(0, 2.239, 0.864 + s * 0.071, s * 1.22, 0.566, paper, l, districtPanel('taxistop'))
  m.box(-1.816, 1.389, 0.635, 0.086, 2.529, 0.08, trim)
  m.box(-1.816, 2.277, 0.635, 0.098, 0.47, 0.913, iron)
  for (const s of [-1, 1])
    m.end(-1.816 + s * 0.058, 2.277, 0.635, s * 0.876, 0.416, paper, l, districtPanel('taxistop'))
  lightbox(b, -1.816, 1.393, 0.712, 0.47, 0.72, districtPanel('poster'), 0xff9444)
  for (let i = 0; i < 6; i++) m.horizontal(-1.756 + i * 0.671, 0.159, 1.103, 0.472, 0.184, 0xf6b535, 0.22)
  m.horizontal(1.448, 0.145, 0.196, 0.303, 1.724, 0xefb02f, 0.14, grille)
  b.glow(-0.02, 2.155, 0.94, 1.525, amber, 0.089)
  b.light(0, 2.247, 0.634, 0xffcf84, b.style.night ? 20 : 2, 8)
}

function hiFi(b: Block, w: number) {
  const {
    masonry: m,
    style: { night },
  } = b
  const x = -w * 0.107
  const width = Math.min(w * 0.32, 2.612)
  // The two demonstration speakers flank an independent LED wall and
  // face the viewer, just behind the shop glazing and above the island.
  m.box(x, 2.139, -1.748, width + 0.061, 1.319, 0.121, iron, 0.112, false)
  m.front(x, 2.139, -1.679, width, 1.262, paper, night ? 1.43 : 0.437, districtPanel('theatre'))
  for (const s of [-1, 1]) {
    const u = x + s * (width * 0.5 + 0.323)
    m.box(u, 1.865, -1.481, 0.444, 1.081, 0.342, 0x292434, 0.144)
    m.front(u, 1.864, -1.307, 0.393, 1.057, 0x171624, 0.158)
    for (const [y, r] of [
      [1.61, 0.168],
      [1.984, 0.143],
      [2.231, 0.074],
    ]) {
      m.rod([u, y, -1.293], [u, y, -1.243], r, r * 0.674, 0x94b6e5, night ? 0.574 : 0.171, 10)
      m.rod([u, y, -1.242], [u, y, -1.223], r * 0.475, r * 0.209, 0x3b5ba1, 0.381, 8)
    }
  }
  m.front(x, 2.798, -1.648, width + 0.084, 0.019, 0x4bd4ff, night ? 1.8 : 0.31)
}
