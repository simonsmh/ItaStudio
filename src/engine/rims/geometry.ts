import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import type { WheelStyle } from '../../studio/types'

export type RimStyle = Exclude<WheelStyle, 'stock'>

const tau = 2 * Math.PI
const dark = 0x161720
const steel = 0xc9cfdb
const graphite = 0x424654

type Point = [x: number, y: number, z: number]
type Profile = [radius: number, z: number, colour?: number][]
// Cross sections of a forged spoke from centre to bead. Angles are radians.
type Section = [radius: number, angle: number, halfWidth: number, height: number, thickness: number]

// Build a single indexed mesh per finish and moving assembly. Distances are
// normalized to the bead radius. +Z faces out of the wheel well. The four
// wheels share the geometry even on cars with staggered axles and camber.
class Part {
  private positions: number[] = []
  private colours: number[] = []
  private triangles: number[] = []
  private colour = new Color()

  constructor(private painted = false) {}

  private point(x: number, y: number, z: number) {
    const index = this.positions.length / 3
    this.positions.push(x, y, z)
    if (!this.painted) this.colours.push(this.colour.r, this.colour.g, this.colour.b)
    return index
  }

  private quad(a: number, b: number, c: number, d: number) {
    this.triangles.push(a, b, c, a, c, d)
  }

  // Each step has its own normals along both edges of the machined bevel.
  turn(profile: Profile, steps: number, cx = 0, cy = 0, rotation = 0) {
    for (let i = 1; i < profile.length; i++) {
      const [r, z, tint] = profile[i - 1]
      const [r2, z2] = profile[i]
      this.colour.setHex(tint ?? graphite)
      const start = this.positions.length / 3
      const closed = r === 0 || r2 === 0
      const cap = closed ? this.point(cx, cy, r === 0 ? z : z2) : 0
      for (let j = 0; j < steps; j++) {
        const a = rotation + (tau * j) / steps
        const x = Math.cos(a),
          y = Math.sin(a)
        if (r) this.point(cx + r * x, cy + r * y, z)
        if (r2) this.point(cx + r2 * x, cy + r2 * y, z2)
      }
      for (let j = 0; j < steps; j++) {
        const next = (j + 1) % steps
        if (closed) {
          const a = start + 1 + j,
            b = start + 1 + next
          if (r) this.triangles.push(a, cap, b)
          else this.triangles.push(cap, a, b)
        } else {
          const a = start + j * 2,
            b = start + next * 2
          if (steps === 6) {
            // Duplicate the trailing edge for flat wrench faces.
            const u = b * 3
            const c = this.point(this.positions[u + 3], this.positions[u + 4], this.positions[u + 5])
            const d = this.point(this.positions[u], this.positions[u + 1], this.positions[u + 2])
            this.quad(a, a + 1, c, d)
          } else this.quad(a, a + 1, b + 1, b)
        }
      }
    }
  }

  // Sweep a closed cross-section. Repeating the two edges at each bevel
  // preserves the facet across its width, smoothing only along its length.
  private sweep(rings: Point[][], tint: number, caps = false) {
    this.colour.setHex(tint)
    const width = rings[0].length
    for (let j = 0; j < width; j++) {
      let last = -1
      for (const ring of rings) {
        const a = this.point(...ring[j])
        this.point(...ring[(j + 1) % width])
        if (last >= 0) this.quad(last, a, a + 1, last + 1)
        last = a
      }
    }
    if (caps) {
      for (const ring of [rings[0], rings[rings.length - 1]]) {
        const indices = ring.map((p) => this.point(...p))
        if (ring !== rings[0]) indices.reverse()
        for (let i = 2; i < indices.length; i++) this.triangles.push(indices[0], indices[i - 1], indices[i])
      }
    }
  }

  mark(cx: number) {
    this.sweep(
      [-0.015, 0.015].map((x) => [
        [cx + x - 0.027, -0.049, -0.095],
        [cx + x + 0.027, 0.049, -0.095],
        [cx + x + 0.027, 0.049, -0.105],
        [cx + x - 0.027, -0.049, -0.105],
      ]),
      0xf4f7ff,
      true,
    )
  }

  spoke(direction: number, rows: Section[], form?: 'blade' | 'channel') {
    const rings = rows.map(([r, offset, w, z, t]) => {
      const az = direction + offset
      const point = (u: number, h: number): Point => {
        const a = az + (w * u) / r
        return [r * Math.cos(a), r * Math.sin(a), z + t * h]
      }
      if (form === 'blade')
        return [
          point(-1, -0.27),
          point(-0.92, -0.055),
          point(-0.33, 0),
          point(0.37, -0.117),
          point(0.83, -0.34),
          point(0.96, -0.36),
          point(1, -0.54),
          point(0.93, -1),
          point(-0.95, -1),
        ]
      if (form === 'channel')
        return [
          point(-1, -0.48),
          point(-0.865, -0.12),
          point(-0.69, 0),
          point(-0.43, 0),
          point(-0.31, -0.071),
          point(0.31, -0.071),
          point(0.43, 0),
          point(0.69, 0),
          point(0.865, -0.12),
          point(1, -0.48),
          point(0.84, -1),
          point(-0.84, -1),
        ]
      return [
        point(-1, -0.45),
        point(-0.9, -0.15),
        point(-0.69, -0.04),
        point(0, 0),
        point(0.69, -0.04),
        point(0.9, -0.15),
        point(1, -0.45),
        point(0.83, -1),
        point(-0.83, -1),
      ]
    })
    this.sweep(rings, 0xffffff)
  }

  arc(
    centre: number,
    extent: number,
    inside: number,
    outside: number,
    z: number,
    height: number,
    tint: number,
  ) {
    const count = Math.max(3, Math.ceil(extent * 14))
    const rings = Array.from({ length: count + 1 }, (_, i) => {
      const a = centre + (i / count - 0.5) * extent
      const bevel = Math.min(0.024, (outside - inside) * 0.24, height * 0.33)
      const cut = i === 0 || i === count ? bevel : 0
      const point = (r: number, h: number): Point => [Math.cos(a) * r, Math.sin(a) * r, h]
      // For arcs the sweep runs anticlockwise, so the cross section runs in.
      return [
        point(outside - cut, z - height),
        point(outside - cut, z - bevel - cut),
        point(outside - bevel - cut, z - cut),
        point(inside + bevel + cut, z - cut),
        point(inside + cut, z - bevel - cut),
        point(inside + cut, z - height),
      ]
    })
    this.sweep(rings, tint, true)
  }

  finish(name: string) {
    const g = new BufferGeometry()
    g.name = name
    g.setIndex(this.triangles)
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    if (!this.painted) g.setAttribute('color', new Float32BufferAttribute(this.colours, 3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

function spokes(part: Part, style: RimStyle) {
  if (style === 'five') {
    for (let i = 0; i < 5; i++)
      part.spoke(
        (tau * i) / 5,
        [
          [0.245, 0, 0.135, -0.127, 0.083],
          [0.324, 0, 0.143, -0.112, 0.091],
          [0.45, 0.005, 0.125, -0.076, 0.103],
          [0.67, 0.01, 0.104, -0.026, 0.097],
          [0.85, 0.012, 0.103, -0.011, 0.092],
          [0.965, 0.012, 0.131, -0.016, 0.092],
        ],
        'channel',
      )
  } else if (style === 'split') {
    for (let i = 0; i < 5; i++) {
      const a = (tau * i) / 5
      part.spoke(a, [
        [0.239, 0, 0.117, -0.126, 0.088],
        [0.298, 0, 0.121, -0.109, 0.09],
        [0.392, 0, 0.129, -0.081, 0.092],
        [0.464, 0, 0.118, -0.074, 0.077],
      ])
      for (const s of [-1, 1])
        part.spoke(a, [
          [0.342, s * 0.14, 0.06, -0.103, 0.085],
          [0.434, s * 0.149, 0.066, -0.072, 0.083],
          [0.545, s * 0.174, 0.053, -0.045, 0.078],
          [0.72, s * 0.202, 0.042, -0.018, 0.074],
          [0.88, s * 0.224, 0.043, -0.006, 0.072],
          [0.963, s * 0.231, 0.061, -0.01, 0.075],
        ])
    }
  } else if (style === 'mesh') {
    for (let i = 0; i < 10; i++)
      for (const s of [-1, 1])
        part.spoke((tau * i) / 10, [
          [0.254, s * 0.03, 0.058, -0.122, 0.088],
          [0.331, s * 0.086, 0.045, -0.115, 0.08],
          [0.45, s * 0.191, 0.034, -0.087, 0.071],
          [0.623, s * 0.339, 0.033, -0.061 + s * 0.009, 0.065],
          [0.771, s * 0.435, 0.035, -0.046, 0.071],
          [0.882, s * 0.482, 0.049, -0.046, 0.073],
        ])
  } else if (style === 'aero') {
    // Directional turbine blades with open brake-cooling slots at the tips.
    part.turn(
      [
        [0.24, -0.126],
        [0.32, -0.076],
        [0.438, -0.038],
        [0.474, -0.036],
        [0.49, -0.054],
        [0.49, -0.128],
        [0.25, -0.177],
      ],
      80,
    )
    for (let i = 0; i < 10; i++)
      part.spoke(
        (tau * i) / 10,
        [
          [0.33, 0.217, 0.102, -0.076, 0.084],
          [0.465, 0.144, 0.146, -0.039, 0.081],
          [0.575, 0.087, 0.173, -0.022, 0.093],
          [0.692, 0.017, 0.202, -0.007, 0.09],
          [0.807, -0.076, 0.202, 0.002, 0.086],
          [0.923, -0.182, 0.181, -0.002, 0.08],
          [0.971, -0.214, 0.168, -0.016, 0.085],
        ],
        'blade',
      )
  } else {
    for (let i = 0; i < 16; i++)
      part.spoke((tau * i) / 16, [
        [0.26, 0, 0.05, -0.121, 0.078],
        [0.365, 0, 0.052, -0.076, 0.101],
        [0.43, 0, 0.039, -0.041, 0.1],
        [0.64, 0, 0.032, -0.014, 0.082],
        [0.895, 0, 0.034, -0.015, 0.082],
        [0.961, 0, 0.049, -0.017, 0.084],
      ])
  }
}

function barrel(face: Part, trim: Part, style: RimStyle) {
  // Rounded rolled lip, diamond-cut edge, recessed barrel and inboard bead.
  face.turn(
    [
      [0.918, -0.112],
      [0.934, -0.044],
      [0.95, -0.008],
      [0.96, 0.004],
      [0.989, 0.004],
      [1.003, -0.008],
      [1.003, -0.073],
    ],
    100,
  )
  trim.turn(
    [
      [0.924, -0.8, dark],
      [0.924, -0.146, graphite],
      [0.924, -0.087, graphite],
      [0.945, -0.082, dark],
      [0.987, -0.057, dark],
      [0.987, -0.816, graphite],
      [0.951, -0.83, dark],
      [0.924, -0.8],
    ],
    88,
  )
  trim.turn(
    [
      [0.96, 0.004, steel],
      [0.967, 0.01, 0x939caf],
      [0.981, 0.01, steel],
      [0.987, 0.003],
    ],
    100,
  )
  trim.turn(
    [
      [0.994, -0.006, dark],
      [1.009, -0.008, 0x303039],
      [1.027, -0.016, dark],
      [1.034, -0.063],
    ],
    100,
  )
  if (style !== 'mesh') return
  face.turn(
    [
      [0.848, -0.121],
      [0.857, -0.058],
      [0.877, -0.036],
      [0.931, -0.036],
      [0.946, -0.022],
      [0.947, -0.077],
    ],
    96,
  )
  for (let i = 0; i < 30; i++) {
    const angle = (i * tau) / 30
    trim.turn(
      [
        [0, -0.02, steel],
        [0.011, -0.02, graphite],
        [0.017, -0.024, dark],
        [0.017, -0.038],
      ],
      6,
      0.902 * Math.cos(angle),
      0.902 * Math.sin(angle),
      angle,
    )
  }
}

function hub(face: Part, trim: Part) {
  face.turn(
    [
      [0.102, -0.155],
      [0.121, -0.119],
      [0.156, -0.111],
      [0.27, -0.111],
      [0.297, -0.123],
      [0.309, -0.151],
      [0.309, -0.213],
      [0.226, -0.286],
      [0.155, -0.273],
      [0.102, -0.155],
    ],
    64,
  )
  // Recessed badge with a chrome double slash and raised hexagonal fasteners.
  trim.turn(
    [
      [0, -0.103, 0x161721],
      [0.108, -0.103, dark],
      [0.112, -0.113, steel],
      [0.12, -0.102, 0xe3e8f1],
      [0.127, -0.102, graphite],
      [0.137, -0.125],
    ],
    48,
  )
  for (const x of [-0.024, 0.024]) trim.mark(x)
  for (let i = 0; i < 5; i++) {
    const angle = (tau * (i + 0.5)) / 5
    const x = 0.211 * Math.cos(angle),
      y = 0.211 * Math.sin(angle)
    trim.turn(
      [
        [0, -0.101, dark],
        [0.042, -0.101, 0x353841],
        [0.051, -0.107, 0x6c6f7f],
        [0.056, -0.114],
      ],
      16,
      x,
      y,
    )
    trim.turn(
      [
        [0, -0.079, 0x8b93a2],
        [0.026, -0.079, steel],
        [0.034, -0.085, graphite],
        [0.034, -0.108],
      ],
      6,
      x,
      y,
      angle,
    )
  }
}

function rotor(trim: Part) {
  // Stepped hat, brushed ring and lightly countersunk cooling holes.
  trim.turn(
    [
      [0, -0.233, graphite],
      [0.282, -0.233, 0x31323a],
      [0.356, -0.328, 0x676b7a],
      [0.452, -0.33, 0x454754],
      [0.472, -0.346, graphite],
      [0.526, -0.346, 0x8a8b97],
      [0.536, -0.353, 0x777984],
      [0.549, -0.353, 0x92939d],
      [0.554, -0.353, 0x696b77],
      [0.61, -0.353, 0x888992],
      [0.615, -0.353, 0x757784],
      [0.642, -0.353, 0x737482],
      [0.663, -0.353, 0x6e707a],
      [0.669, -0.353, 0x777984],
      [0.722, -0.353, 0x898a94],
      [0.733, -0.353, 0x9a9ba4],
      [0.754, -0.359, 0x5c6069],
      [0.754, -0.372, dark],
      [0.74, -0.375, dark],
      [0.74, -0.407, 0x727683],
      [0.754, -0.408, 0x434652],
      [0.754, -0.427, graphite],
      [0, -0.427],
    ],
    80,
  )
  for (let i = 0; i < 22; i++) {
    const angle = (tau * i) / 22
    for (let j = 0; j < 3; j++) {
      const a = angle + j * 0.052,
        r = 0.579 + j * 0.061
      trim.turn(
        [
          [0, -0.352, dark],
          [0.013, -0.352, 0x474951],
          [0.017, -0.35, 0xa5a7ad],
          [0.021, -0.354],
        ],
        8,
        r * Math.cos(a),
        r * Math.sin(a),
      )
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    trim.turn(
      [
        [0, -0.317, 0x9a9daa],
        [0.023, -0.317, 0x262630],
        [0.026, -0.333],
      ],
      8,
      0.407 * Math.cos(a),
      0.407 * Math.sin(a),
    )
  }
}

function caliper() {
  // The caliper steers with the wheel and stays upright as the disc rotates.
  const p = new Part()
  // The stamped inboard splash shield is fixed to the upright.
  p.turn(
    [
      [0.6, -0.47, dark],
      [0.74, -0.47, 0x2b2c33],
      [0.777, -0.446, dark],
      [0.79, -0.452, 0x1c1d23],
      [0.842, -0.555, dark],
      [0.899, -0.649],
    ],
    72,
  )
  p.arc(0, 0.798, 0.569, 0.816, -0.268, 0.224, 0xb82421)
  p.arc(0, 0.59, 0.621, 0.824, -0.24, 0.117, 0xf13723)
  for (const side of [-1, 1]) {
    p.arc(0.225 * side, 0.21, 0.577, 0.792, -0.254, 0.09, 0xdc2018)
    p.arc(0.344 * side, 0.05, 0.63, 0.78, -0.262, 0.062, 0x4b2123)
  }
  p.arc(0, 0.35, 0.687, 0.72, -0.236, 0.019, 0xe8e5dc)
  p.arc(0, 0.268, 0.665, 0.677, -0.235, 0.019, dark)
  return p.finish('rim-caliper')
}

export function createRim(style: RimStyle) {
  const face = new Part(true),
    trim = new Part()
  barrel(face, trim, style)
  spokes(face, style)
  hub(face, trim)
  rotor(trim)
  return { face: face.finish('rim-' + style), trim: trim.finish('rim-hardware'), caliper: caliper() }
}
