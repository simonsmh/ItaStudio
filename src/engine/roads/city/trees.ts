import * as T from 'three'
import { type Block, type P } from './geometry'
import { type DistrictStyle, randomSource } from './style'
import { bark, stone } from './atlas'

// Each quadrant represents one branch, with open gaps for the building
// lights to shine through. Branches face different directions in 3D.
export function branchTexture(style: DistrictStyle) {
  const canvas = document.createElement('canvas')
  if (style.garage) {
    canvas.width = canvas.height = 1
    return new T.CanvasTexture(canvas)
  }
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  const r = randomSource(579)
  const flowers = style.neon
  for (let tile = 0; tile < 4; tile++) {
    c.save()
    c.translate((tile % 2) * 512, Math.floor(tile / 2) * 512)
    c.beginPath()
    c.rect(5, 5, 502, 502)
    c.clip()
    function leaf(x: number, y: number, scale: number) {
      c.save()
      c.translate(x, y)
      c.rotate(r() * Math.PI * 2)
      c.scale(scale, scale)
      if (flowers) {
        const colors = ['#f5a7b9', '#f4bada', '#ffcfdf', '#de859c', '#fff2ef', '#f7d8e6']
        c.fillStyle = colors[Math.floor(r() * colors.length)]
        c.beginPath()
        for (let j = 0; j < 5; j++) {
          c.rotate(Math.PI * 0.4)
          c.moveTo(0, 0)
          c.quadraticCurveTo(-7, -3, -2, -10)
          c.lineTo(0, -8)
          c.lineTo(2, -10)
          c.quadraticCurveTo(7, -3, 0, 0)
          c.closePath()
        }
        c.fill()
        c.fillStyle = '#bd623e'
        c.beginPath()
        c.arc(0, 0, 1.9, 0, Math.PI * 2)
        c.fill()
      } else {
        c.fillStyle = 'hsl(' + (75 + r() * 52) + 'deg ' + (28 + r() * 32) + '% ' + (21 + r() * 37) + '%)'
        c.beginPath()
        c.moveTo(0, -12)
        c.quadraticCurveTo(10, -1, 0, 12)
        c.quadraticCurveTo(-10, 1, 0, -12)
        c.fill()
        c.fillStyle = '#e4e7a766'
        c.fillRect(0, -8, 0.87, 19)
      }
      c.restore()
    }
    for (let i = 0; i < 24; i++) {
      const a = r() * 2 * Math.PI,
        d = Math.sqrt(r())
      const x = 255 + Math.cos(a) * d * 195,
        y = 213 + Math.sin(a) * d * 153
      c.lineWidth = 2 + r() * 4
      c.strokeStyle = '#522e29'
      c.beginPath()
      c.moveTo(252, 510)
      c.quadraticCurveTo(258 + r() * 62 - 29, 362, x, y)
      c.stroke()
      for (let j = 0; j < 30; j++) {
        const angle = r() * 2 * Math.PI,
          mag = Math.sqrt(r()) * 65
        leaf(x + Math.cos(angle) * mag, y + Math.sin(angle) * mag, 0.44 + r() * 0.72)
      }
    }
    c.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.name = flowers ? 'Prunus · blossom sprays' : 'Canopy · leaf sprays'
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 2
  return tex
}

export function tree(b: Block, size: number) {
  const {
    masonry: m,
    leaves,
    r,
    style: { night, neon },
  } = b
  // Raised stone rim and unlit soil at the foot of the trunk.
  m.box(0, 0.202, 0, 1.36, 0.115, 1.23, 0x625f5b)
  m.horizontal(0, 0.261, 0, 1.148, 0.994, 0x302421, 0, stone)
  // Roadside pruning: low branches bend up along the kerb. The crown
  // can spread over the road above the vehicles and the chase camera.
  const clear = m.depth - 7.011
  function train([x, y, z]: P): P {
    if (z <= 0) return [x, y, z]
    const lift = Math.max(0, z - clear * 0.38)
    const rise = y + Math.max(0, 4.67 - y) * 0.43 * (1 - Math.exp(-1.41 * lift))
    const t = Math.min(1, Math.max(0, (rise - 4.586) / 1.738))
    const trimmed = clear * Math.tanh(z / clear)
    return [x, rise, trimmed + (z - trimmed) * t * t * (3 - 2 * t)]
  }
  function limb(a: P, d: P, r1: number, r2: number, color: number, level: number, faces: number) {
    m.rod(train(a), train(d), r1, r2, color, level, faces, bark)
  }
  const lean = (r() - 0.5) * (neon ? 0.187 : 0.138),
    knot = size * ((neon ? 0.194 : 0.253) + r() * 0.145)
  const fork: P = [lean * size, knot, 0.031 * size]
  const elbow: P = [lean * 0.59 * size, knot * 0.66, -0.018 * size]
  const color = neon ? 0xb8a4a7 : 0xb5ab9c
  m.bough(
    [[0, 0.18, 0], train(elbow), train(fork)],
    [0.038 * size, 0.026 * size, 0.022 * size],
    color,
    10,
    bark,
  )
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + r() * 0.38
    limb([Math.sin(a) * 0.39, 0.24, Math.cos(a) * 0.36], [0, 0.51, 0], 0.07, 0.11, color, 0.039, 5)
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5 + r() * 0.85
    const xx = Math.cos(a),
      zz = Math.sin(a)
    const off = 0.089 + r() * 0.108
    const joint: P = [(lean + xx * off) * size, knot + size * (0.101 + r() * 0.244), zz * size * off]
    const division: P = [joint[0] - 0.057 * size * xx, joint[1] - 0.08 * size, joint[2] - 0.089 * size * zz]
    m.bough([train(fork), train(division), train(joint)], [0.093, 0.077, 0.055], color, 6, bark)
    for (let j = 0; j < 4; j++) {
      const u = a + (j - 1.5) * 0.81 + r() * 0.33
      const dx = Math.cos(u),
        dz = Math.sin(u)
      const spread = size * (0.109 + r() * 0.136)
      const tip: P = [
        joint[0] + dx * spread,
        joint[1] + (0.031 + r() * 0.172) * size,
        joint[2] + dz * spread,
      ]
      const splice: P = [
        (tip[0] + joint[0]) * 0.5 + (r() - 0.5) * 0.34,
        (tip[1] + joint[1]) * 0.47,
        (tip[2] + joint[2]) * 0.5,
      ]
      limb(joint, splice, 0.048, 0.035, color, 0.054, 5)
      limb(splice, tip, 0.035, 0.018, color, 0.054, 4)
      for (let k = 0; k < 3; k++) {
        const angle = u + r() * 2.74
        const l = size * (0.124 + r() * 0.119)
        let x = Math.cos(angle) * l,
          z = Math.sin(angle) * l
        const [px, py, pz] = train(tip)
        const rise = (0.126 + r() * 0.227) * size
        const sx = dx * 1.11 * l
        let sz = dz * 0.88 * l,
          slant = (r() - 0.5) * l
        // Rotate the whole spray about its stem so pruning doesn't stretch
        // individual flowers at the lower edge of the canopy.
        const reach = Math.abs(z) + Math.max(sz, 0)
        const room = m.depth - 6.72 - pz
        if (py >= 4.236) {
          slant = Math.sign(slant) * Math.min(Math.abs(slant), py - 4.236)
        } else if (reach > room) {
          const ratio = Math.max(0, room / reach)
          z *= ratio
          if (sz > 0) sz *= ratio
          x = (x >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, l * l - z * z))
        }
        const id = Math.floor(r() * 4),
          s = (id % 2) * 0.5 + 0.005,
          t = Math.floor(id / 2) * 0.5 + 0.005
        const shade = Math.floor(r() * 4)
        leaves.quad(
          [px - x, py - slant, pz - z],
          [px + x, py + slant, pz + z],
          [px + x + sx, py + rise + slant, pz + z + sz],
          [px - x + sx, py + rise - slant, pz - z + sz],
          [0xffffff, 0xbcb6cd, 0xd9c4e4, 0xffe4cc][shade],
          night ? (neon ? 0.27 : 0.081) : 0.088,
          [s, t, s + 0.49, t + 0.49],
        )
      }
    }
  }
}
