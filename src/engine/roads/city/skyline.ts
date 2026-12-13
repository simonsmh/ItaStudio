import * as T from 'three'
import { Block } from './geometry'
import { type DistrictStyle } from './style'
import { tower } from './facades'
import { litWall, wall } from './atlas'

// These are distant solids in the two vanishing points, outside the road's
// rolling range. Their relief remains visible as the camera orbits the car.
export function skyline(style: DistrictStyle, seed: number, material: T.Material, halo: T.Material) {
  const b = new Block(style, 0, seed + 329)
  b.group.name = 'Distant skyline'
  b.group.rotation.y = Math.PI * 0.5
  const { masonry: m, r } = b
  for (const side of [-1, 1] as const) {
    b.at(0, side, 215)
    m.horizontal(0, -0.16, -64, 16, 141, 0x3e4550)
    for (const s of [-1, 1]) {
      // Distant axial pools of light through the humid air. They sit at
      // lamp height so that viaducts occlude them on the approach.
      const hue = s < 0 ? 0xffb778 : 0x77b0f9
      b.glow(s * 6.83, 5.37, 0.32, 28.4, hue, 0.061)
      for (let j = 0; j < 4; j++) {
        const z = j * 13
        m.box(s * 6.83, 2.64, -z, 0.22, 5.28, 0.223, 0x606673)
        m.box(s * 6.83, 5.37, -z, 0.51, 0.34, 0.51, hue, style.night ? 2.14 : 0.026)
        b.glow(s * 6.83, 5.37, 0.32 - z, 1.87, hue, 0.592)
      }
    }
    for (let j = -1; j <= 1; j++) {
      b.at(j * 9.26, side, 325 + j * 12)
      const height = [26.7, 17.4, 29.1][j + 1]
      m.box(0, height * 0.5, -4.02, 9.34, height, 8, 0x596685)
      m.front(0, height * 0.5, 0, 9.33, height, 0xe2c19f, style.night ? 0.92 : 0.091, litWall)
    }
    for (let i = -6; i <= 6; i++) {
      const x = i * 14 + r() * 3 - 1.5 + (i === 0 ? -9.87 : 0)
      const depth = 192 + r() * 38
      b.at(x, side, depth)
      const height =
        (style.office || style.neon ? 21 : 9) +
        r() * (style.garden || style.european ? 16 : i === 0 ? 13 : 37)
      const width = i === 0 ? 6.89 : 10 + r() * 6
      const glass = style.office || style.neon || style.water
      if (glass) tower(b, width, height, 12 + r() * 3, 0xd7e8ff)
      else {
        m.box(0, height * 0.5, -5.05, width, height, 10, 0x646577)
        m.front(
          0,
          height * 0.5,
          0,
          width,
          height,
          0xffe4bf,
          style.night ? 0.7 : 0.081,
          i % 2 === 0 ? litWall : wall,
        )
        m.box(0, height, -4.9, width + 0.34, 0.31, 10.36, 0x2c2a32)
      }
      if (style.neon) {
        // Warm window ribbons and a small aviation beacon on the crowns.
        const c = i % 2 === 0 ? 0xffbc6f : 0xbddeff
        m.front(0, 7, 0.78, width - 0.81, 0.34, c, style.night ? 1.53 : 0.15)
        m.front(-width * 0.45, 11, 0.78, 0.61, 17, c, style.night ? 1.25 : 0.16)
        m.box(0, height + 2.67, -2, 0.35, 5.35, 0.35, 0x3d3b47)
        m.box(0, height + 5.43, -2, 0.4, 0.4, 0.4, 0xff4a21, 1.2)
      }
    }
  }
  m.mesh(b.group, material, 'City at infinity')
  b.halos.mesh(b.group, halo, 'Distant lights')
  return b.group
}
