import { type Block, type P, type Side } from './geometry'
import { fascia, limestone, brick, grille, stone, oak, product, room, trim } from './atlas'

const iron = 0x282f39,
  silver = 0x788592,
  stonework = 0xb9ac99,
  gold = 0xaa7842
const warm = 0xffc06b,
  cool = 0x8ddafa

function planter(b: Block, x: number, z: number, width: number) {
  const { masonry: m, leaves } = b
  m.box(x, 0.422, z, width, 0.531, 0.676, 0x77716d)
  m.front(x, 0.415, z + 0.347, width, 0.434, 0xc3bdb1, 0.054, limestone)
  m.box(x, 0.689, z, width + 0.109, 0.083, 0.757, stonework)
  m.horizontal(x, 0.74, z, width - 0.06, 0.568, 0x362925)
  for (let i = 0; i < Math.ceil(width / 0.208); i++) {
    const px = x - width * 0.496 + i * 0.208
    const t = 0.005 + 0.5 * (i % 2)
    const h = 0.443 + b.r() * 0.427,
      lean = b.r() * 0.236 - 0.118
    const c = i % 3 === 0 ? 0xd8e8ad : 0x91b67e
    leaves.quad(
      [px - 0.38, 0.68, z + 0.063],
      [px + 0.38, 0.68, z - 0.12],
      [px + 0.38 + lean, 0.68 + h, z + 0.033],
      [px - 0.38 + lean, 0.68 + h, z + 0.15],
      c,
      0.089,
      [t, 0.005, t + 0.49, 0.495],
    )
  }
}

export function lobby(b: Block, w: number, h: number, index: number) {
  const {
    masonry: m,
    panes,
    style: { night },
  } = b
  const accent = index % 2 === 0 ? cool : warm
  const depth = 5.434
  m.horizontal(0, 0.217, -depth * 0.5, w, depth, 0xc6c8c7, 0.14, stone)
  m.horizontal(0, h - 0.113, -depth * 0.5, w, -depth, 0x626b6c, 0.16, trim)
  for (let j = 0; j < 3; j++) {
    const x = ((j - 1) * w) / 3
    m.front(x, h * 0.5, -depth, w / 3, h, 0xe4f5ff, night ? 0.873 : 0.254, room([6, 1, 3][(j + index) % 3]))
    m.box(x, h - 0.173, -1.77, w * 0.273, 0.047, 0.176, accent, night ? 1.83 : 0.39)
    m.box(x, h - 0.173, -4.2, w * 0.269, 0.047, 0.191, 0xe3f4ff, night ? 1.27 : 0.36)
  }
  // A suspended steel and glass canopy with tie rods and a reception desk.
  m.box(-w * 0.181, 0.793, -2.896, w * 0.315, 1.118, 1.161, iron, 0.17)
  m.front(-w * 0.181, 0.77, -2.304, w * 0.31, 1.067, 0xe2e9e4, 0.216, limestone)
  m.box(-w * 0.181, 1.411, -2.896, w * 0.32, 0.099, 1.215, 0xd0d7d9, 0.24)
  m.front(-w * 0.181, 1.314, -2.279, w * 0.31, 0.049, accent, 0.927)
  m.box(0, h - 0.051, -depth * 0.5, w, 0.209, depth + 0.45, silver)
  const width = Math.min(w * 0.569, 8.9)
  m.box(0, 3.533, 1.14, width, 0.117, 2.493, iron)
  m.front(0, 3.531, 2.39, width, 0.082, accent, night ? 1.4 : 0.158)
  m.box(0, 4.169, 0.061, width, 1.21, 0.24, iron)
  m.front(0, 4.169, 0.201, 4.614, 1.139, 0xffffff, night ? 1.014 : 0.281, fascia(index))
  for (const side of [-1, 1]) {
    const x = width * 0.411 * side
    m.rod([x, 3.54, 2.199], [x, h, 0.164], 0.043, 0.043, silver, 0.222)
    m.rod(
      [side * w * 0.346, 0.154, -0.754],
      [side * w * 0.346, h, -0.754],
      0.246,
      0.246,
      0xc0bcb7,
      0.18,
      12,
    )
    m.box(w * 0.485 * side, h * 0.5, -depth * 0.5, 0.37, h, depth + 0.213, silver)
    m.end(side * (w * 0.5 - 0.66), h * 0.5, -depth * 0.5, -depth * side, h, 0x5682a8, 0.532, room(0))
    m.front(side * w * 0.485, h * 0.5, 0.119, 0.16, h, accent, night ? 0.866 : 0.095)
    planter(b, side * w * 0.352, 0.789, w * 0.228)
  }
  for (let i = 0; i < 10; i++) {
    const x = (i / 10 - 0.5) * w
    m.box(x, h * 0.5, 0.012, 0.061, h, 0.151, iron, 0.061, false)
    panes.front(x + w * 0.05, h * 0.5, 0.017, w * 0.1 - 0.059, h - 0.17, 0x8ed3ee)
    m.front(x + 0.069, h * 0.5, 0.093, 0.018, h, 0xa6cfed, 0.259)
    if (i === 4 || i === 5) m.box(x + w * 0.05, 1.214, 0.183, w * 0.084, 0.087, 0.082, silver, 0.326)
  }
  for (const y of [0.224, 2.737]) m.box(0, y, 0.046, w, 0.093, 0.139, iron)
  b.light(0, 3.365, 2.42, accent, night ? 30 : 5, 11)
  b.glow(0, 3.447, 2.42, 2.06, accent, 0.062)
}

export function terrace(b: Block, w: number, h: number, index: number) {
  const {
    masonry: m,
    panes,
    style: { night },
  } = b
  const plaster = index % 2 ? 0xffecd7 : 0xe1c8ba
  m.box(0, h * 0.5, -4.61, w, h, 8.472, 0x6c5c54)
  for (let j = 0; j < 3; j++) {
    const x = ((j - 1) * w) / 3
    m.front(x, h * 0.5, -0.334, w / 3, h, plaster, 0.034, index % 3 === 0 ? limestone : brick)
    if (j !== 1) {
      m.front(x, 2.184, -0.286, w * 0.218, 2.323, 0xffeada, night ? 0.651 : 0.313, room((j + index) % 10))
      panes.front(x, 2.184, -0.214, w * 0.218, 2.323, 0x7ba3c3)
      m.front(x, 2.18, -0.182, 0.06, 2.334, iron)
      m.front(x, 2.732, -0.177, w * 0.222, 0.062, iron)
      for (const d of [-1, 1]) {
        m.box(x + d * w * 0.113, 2.18, -0.19, 0.11, 2.471, 0.345, stonework)
        m.box(x, 2.18 + d * 1.21, -0.131, w * 0.244, 0.136, 0.443, stonework)
      }
      planter(b, x, 0.489, 1.58)
    } else {
      for (let i = 0; i < 3; i++) m.box(x, 0.2 + i * 0.107, 0.438 - i * 0.26, 1.924, 0.121, 0.77, stonework)
      m.front(x, 1.978, -0.271, 1.423, 3.221, index % 2 ? 0x26453c : 0x2a3448, 0.159)
      m.front(x, 3.257, -0.221, 1.311, 0.421, 0xb68d60, 0.813, grille)
      m.front(x, 1.687, -0.214, 1.253, 2.364, 0x465751, 0.089, trim)
      m.box(x + 0.419, 1.546, -0.108, 0.082, 0.243, 0.143, gold, 0.198)
      for (const s of [-1, 1]) {
        m.box(0.839 * s, 1.988, -0.121, 0.163, 3.421, 0.48, stonework)
        m.box(1.086 * s, 2.768, 0.018, 0.13, 0.28, 0.16, warm, night ? 1.71 : 0.178)
      }
      m.box(0, 3.719, 0.203, 2.362, 0.153, 1.067, stonework)
    }
  }
  b.light(0.78, 2.674, 0.537, warm, night ? 13 : 2, 9)
}

function streetCycle(b: Block) {
  const m = b.masonry
  const saddle: P = [-0.169, 1.112, 0.095],
    head: P = [0.417, 1.01, 0.095],
    crank: P = [0, 0.459, 0.095]
  const rear: P = [-0.596, 0.463, 0.095],
    front: P = [0.596, 0.463, 0.095]
  for (const center of [rear, front]) {
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI * 0.1,
        d = a + Math.PI * 0.1
      const p: P = [center[0] + Math.cos(a) * 0.316, center[1] + Math.sin(a) * 0.316, 0.095]
      const q: P = [center[0] + Math.cos(d) * 0.316, center[1] + Math.sin(d) * 0.316, 0.095]
      m.rod(p, q, 0.022, 0.022, 0x18191e, 0.051, 5)
      if (i % 2 === 0) m.rod(p, center, 0.004, 0.004, silver, 0.097, 3)
    }
    m.rod([center[0], center[1], 0.027], [center[0], center[1], 0.167], 0.032, 0.032, silver, 0.078, 6)
  }
  for (const [a, d] of [
    [rear, saddle],
    [rear, crank],
    [crank, saddle],
    [saddle, head],
    [head, front],
    [crank, head],
  ]) {
    m.rod(a, d, 0.021, 0.021, 0x1b5d65, 0.124, 6)
  }
  m.box(saddle[0], 1.125, 0.091, 0.282, 0.052, 0.14, iron)
  m.rod(head, [0.484, 1.157, 0.094], 0.017, 0.017, silver)
  m.rod([0.484, 1.157, -0.135], [0.484, 1.157, 0.308], 0.017, 0.017, iron)
  m.rod([0.029, 0.461, 0.143], [0.134, 0.431, 0.168], 0.012, 0.012, silver)
}

export function gardenWalk(b: Block, side: Side) {
  const m = b.at(0, side, 9.18)
  for (let i = 0; i < 8; i++) {
    const x = -21 + i * 6
    m.horizontal(x, 0.128, -4.711, 6, 6.037, 0xb8b0ae, 0.026, stone)
    if (i % 2 === 1) {
      m.box(x, 0.494, 0, 3.87, 0.147, 0.759, iron)
      for (let k = 0; k < 4; k++)
        m.horizontal(x, 0.573, 0.268 - k * 0.173, 3.812, 0.146, 0xf5d5bb, 0.124, oak)
      for (const s of [-1, 1]) m.box(x + 1.427 * s, 0.322, 0, 0.158, 0.366, 0.631, iron)
    } else {
      planter(b, x, 0.031, 3.677)
    }
  }
  b.at(b.index % 2 === 0 ? 6.784 : -1.678, side, 8.526)
  streetCycle(b)
}

// The round basin is assembled as concentric rings. Jets follow a ballistic
// arc from the inner lip and land inside the catchment.
function fountain(b: Block) {
  const m = b.masonry
  const blue = 0x8fd0e6
  const steps = 34
  function ring(y: number, r: number, v: number, s: number, c: number, l: number) {
    m.rod([0, y, 0], [0, v, 0], r, s, c, l, steps)
  }
  ring(0.116, 2.7, 0.38, 2.668, stonework, 0.062)
  ring(0.38, 2.616, 0.637, 2.544, 0xb3a093, 0.136)
  ring(0.637, 2.603, 0.718, 2.614, stonework, 0.218)
  ring(0.718, 2.617, 0.721, 0.005, 0x4f9db7, 0.574)
  ring(0.72, 0.507, 1.537, 0.27, stonework, 0.117)
  ring(1.537, 0.279, 1.889, 1.163, stonework, 0.16)
  ring(1.889, 1.17, 1.953, 1.123, 0x95ada9, 0.167)
  ring(1.953, 1.128, 1.96, 0.001, blue, 0.691)
  ring(1.954, 0.29, 2.54, 0.139, stonework, 0.2)
  ring(2.54, 0.133, 2.649, 0.57, stonework, 0.131)
  for (let i = 0; i < 15; i++) {
    const dx = Math.cos((i * Math.PI * 2) / 15),
      dz = Math.sin((i * Math.PI * 2) / 15)
    let p: P = [dx * 2.42, 0.724, dz * 2.42]
    for (let j = 1; j <= 9; j++) {
      const t = j / 9,
        r = 2.42 - t * 1.863
      const q: P = [dx * r, 0.724 + 1.27 * t + 3.75 * t * (1 - t), dz * r]
      m.rod(p, q, 0.014, 0.021, 0xb5e7ff, 0.77, 4)
      p = q
    }
    m.rod([dx * 0.547, 2.645, dz * 0.547], [dx * 0.66, 1.984, dz * 0.66], 0.024, 0.041, blue, 0.53, 4)
    m.rod([dx * 1.117, 1.94, dz * 1.117], [dx * 1.297, 0.735, dz * 1.297], 0.029, 0.036, blue, 0.61, 4)
  }
  b.glow(0, 1.15, 1.681, 1.34, blue, 0.116)
  b.light(0, 1.11, 1.786, blue, 23, 10)
}

function civicClock(b: Block) {
  const {
    masonry: m,
    style: { night },
  } = b
  const stone = 0xd5c4af,
    zinc = 0x36514e
  m.box(0, 7.02, -1.824, 4.131, 14.02, 4.125, stone)
  for (let j = 0; j < 3; j++) m.front(0, 2.335 + 4.675 * j, 0.244, 4.136, 4.706, 0xffe9c9, 0.167, limestone)
  for (const y of [0.47, 4, 8.618, 13.15, 14.07]) m.box(0, y, -1.836, 4.587, 0.251, 4.629, stone, 0.122)
  for (const s of [-1, 1]) {
    m.rod([1.953 * s, 0.39, 0.262], [1.953 * s, 13.862, 0.262], 0.17, 0.174, stone, 0.153, 10)
    m.rod([1.953 * s, 14.07, 0.262], [1.953 * s, 15.131, 0.262], 0.219, 0.028, zinc)
    m.front(s * 0.86, 6.36, 0.269, 1.038, 2.983, 0x523c33, 0.238, grille)
  }
  m.rod([0, 14.165, -1.768], [0, 18.868, -1.768], 2.804, 0.132, zinc, 0.216, 8)
  m.rod([0, 18.838, -1.768], [0, 20.302, -1.768], 0.128, 0.024, gold, 0.248, 7)
  m.rod([0, 10.936, 0.229], [0, 10.936, 0.592], 1.565, 1.526, 0x574b45, 0.146, 36)
  m.rod([0, 10.936, 0.591], [0, 10.936, 0.609], 1.429, 0.001, 0xffe6ae, night ? 1.34 : 0.18, 36)
  for (let i = 0; i < 12; i++) {
    const x = Math.sin((i * Math.PI) / 6),
      y = Math.cos((i * Math.PI) / 6)
    m.rod(
      [x * 1.096, 10.936 + 1.096 * y, 0.623],
      [x * 1.336, 10.936 + 1.336 * y, 0.623],
      0.033,
      0.03,
      iron,
      0.074,
      4,
    )
  }
  m.rod([0, 10.936, 0.651], [0.887, 11.493, 0.651], 0.044, 0.037, iron, 0.04, 4)
  m.rod([0, 10.936, 0.656], [-0.75, 11.319, 0.656], 0.067, 0.057, iron, 0.038, 4)
}

export function plaza(b: Block, side: Side) {
  const m = b.at(0, side, 12.45)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 3; j++) {
      m.horizontal(-21 + 6 * i, 0.137, -2.81 - j * 5.357, 6.02, 5.387, 0xc5beb4, 0.092, limestone)
    }
  // Return the side facades around the plaza. Their ground floor forms
  // a colonnade, with recessed retail windows facing the fountain.
  for (const s of [-1, 1]) {
    const x = 23.814 * s
    for (let storey = 0; storey < 4; storey++) {
      const y = storey === 0 ? 2.42 : 2.918 + storey * 3.94
      const h = storey === 0 ? 4.912 : 3.94
      for (let bay = 0; bay < 5; bay++) {
        const z = -1.131 - 3.031 * bay
        const lit = (bay + storey * 4) % 3 !== 1
        m.end(x, y, z, -s * 3.036, h, 0xfaf1e2, 0.138, limestone)
        const material = storey === 0 ? product(bay % 2 === 1 ? 1 : 5) : room(lit ? bay + storey : 14)
        m.end(
          x - s * 0.071,
          y,
          z,
          -s * 1.814,
          2.467,
          lit ? 0xffead1 : 0x9db2c8,
          b.style.night ? (lit ? 0.753 : 0.23) : 0.236,
          material,
        )
        m.end(x - s * 0.091, y, z, -s * 0.055, 2.467, iron, 0.092)
        m.end(x - s * 0.094, y + 0.453, z, -s * 1.822, 0.061, iron, 0.092)
        m.box(x - s * 0.121, y - 1.236, z, 0.311, 0.157, 2.049, stonework, 0.085)
        if (storey === 0) {
          m.rod(
            [x - s * 0.41, 0.131, z + 1.487],
            [x - s * 0.41, 4.73, z + 1.487],
            0.224,
            0.153,
            stonework,
            0.166,
            10,
          )
          m.end(x - s * 0.182, 4.254, z, -s * 2.261, 0.617, 0xffffff, 0.861, fascia(bay % 2 === 1 ? 1 : 5))
        }
      }
      m.box(x - s * 0.211, y + h / 2, -7.17, 0.513, 0.224, 15.199, stonework, 0.092)
    }
    m.box(x - s * 0.418, 16.911, -7.176, 0.826, 0.534, 15.217, stonework, 0.176)
  }
  b.at(side === -1 ? 6.61 : -6.61, side, 15.53)
  fountain(b)
  b.at(side === -1 ? -5.82 : 5.82, side, 20.3)
  civicClock(b)
  for (const s of [-1, 1]) {
    b.at(s * 16.28, side, 15.72)
    planter(b, 0, 0, 3.628)
  }
}
