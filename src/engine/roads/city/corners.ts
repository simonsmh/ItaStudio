import { type Block, type Side } from './geometry'
import { brick, concrete, grille, product, room, stone, wall } from './atlas'

// A cross street has a floor below the viaduct and lit returns in both
// directions. It keeps the oblique views into gaps between blocks occupied.
export function serviceLane(b: Block, side: Side, width: number) {
  const x = 24 - width * 0.5
  const {
    style: { night, neon, office, garage, european, garden, water },
  } = b
  const m = b.at(x, side, 12.37)
  const threshold = office ? 0.154 : 0.118
  const height = european || water ? 4.89 : garage ? 5.04 : 4.378
  const c = night ? 0x77839f : 0xc9cccf
  for (let j = 0; j < 4; j++) {
    m.horizontal(0, threshold, -3 - j * 6, width + 0.168, 6, c, 0.029, concrete)
    for (const s of [-1, 1])
      m.horizontal(s * (width * 0.5 - 0.49), threshold + 0.01, -3 - j * 6, 0.741, 6, c, 0.026, stone)
  }
  const clad = water || european ? 0xebe0c5 : garden ? 0xe6bbac : 0xb4bed8
  const accent = neon ? 0xd56edd : 0xffd292
  for (const dir of [-1, 1]) {
    const q = width * 0.5 * dir
    m.end(q, 0.5 * height, -0.77, -4.03 * dir, height, clad, 0.08, garden || garage ? brick : concrete)
    m.end(
      q - dir * 0.048,
      1.76,
      -0.739,
      -3.194 * dir,
      2.852,
      0xffffff,
      night ? 0.918 : 0.31,
      product(neon ? 2 : garage ? 6 : 3),
    )
    m.end(q - dir * 0.059, height - 0.676, -0.749, -3.872 * dir, 0.148, accent, night ? 1.104 : 0.17)
    for (let j = 0; j < 3; j++) {
      m.end(
        q - dir * 0.047,
        5.99 + j * 3.08,
        -1.14,
        -3.02 * dir,
        2.199,
        0xcacfe4,
        night ? 0.685 : 0.184,
        room((b.index + j + 4) % 12),
      )
      m.end(
        q - dir * 0.041,
        6.03 + j * 3.08,
        -5.453,
        -4.02 * dir,
        2.199,
        0xd8cace,
        night ? 0.39 : 0.153,
        room((b.index + j + 9) % 12),
      )
    }
    m.box(q - dir * 0.177, 2.12, -5.49, 0.35, 4.24, 3.76, 0x464856)
    m.end(q - dir * 0.354, 1.97, -5.59, -3.106 * dir, 3.58, 0x74717c, 0.057, grille)
    for (let k = 0; k < 3; k++) {
      m.box(q - dir * 0.35, 3.166 + k * 0.174, -5.57, 0.09, 0.058, 3.24, accent, 0.742)
    }
  }
  m.front(0, 4.382, -16.3, width + 0.314, 8.96, 0xb4bfd6, night ? 0.77 : 0.26, wall)
  m.box(0, 0.021, -15.97, width + 0.498, 0.281, 1.338, 0x6b666a)
  if (neon) {
    for (let i = 0; i < 6; i++) {
      const x = -width * 0.45 + i * width * 0.178
      const y = 5.012 + 0.092 * (i - 2.5) ** 2
      m.rod([x, y - 0.26, -1.867], [x, y + 0.17, -1.867], 0.154, 0.143, 0xff6244, night ? 1.38 : 0.22, 8)
      m.box(x, y + 0.187, -1.867, 0.136, 0.074, 0.13, 0x36232d)
      if (i < 5)
        m.rod(
          [x, y + 0.234, -1.867],
          [x + width * 0.178, 5.246 + 0.092 * (i - 1.5) ** 2, -1.867],
          0.013,
          0.013,
          0x28232d,
          0,
          3,
        )
      b.glow(x, y, -1.68, 0.753, 0xff4821, 0.132)
    }
  }
}
