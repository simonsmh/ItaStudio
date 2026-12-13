import * as T from 'three'

// A continuous photographic sweep. Dimensions are metres. The same interior
// surfaces feed the perspective camera, wet-floor mirror and paint probe in
// both renderers. Light values below are linear radiance, including the white
// diffusers above 1.0, so reflections can retain detail beyond display white.
type Ring = [radius: number, height: number, radiance: number, coolness?: number, blue?: number]
const pi = Math.PI
const turn = pi * 2

function cyclorama(night: boolean) {
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  // Inward faces only. A high-angle camera behind a light box can see
  // through its back, just like the open back of a real photographic set.
  function sweep(
    profile: Ring[],
    start: number,
    span: number,
    steps: number,
    section: (a: number, i: number) => number,
  ) {
    const base = points.length / 3
    for (let j = 0; j <= steps; j++) {
      const a = start + (span * j) / steps
      const x = Math.sin(a),
        z = Math.cos(a)
      for (let i = 0; i < profile.length; i++) {
        const [radius, y, value, tint = 0.028, blue = 1.52 * tint] = profile[i]
        const brightness = value * section(a, i)
        points.push(radius * x, y, radius * z)
        colors.push(brightness * (1 - tint), brightness, brightness * (1 + blue))
        if (j < steps && i < profile.length - 1) {
          const p = base + j * profile.length + i,
            q = p + profile.length
          indices.push(p, p + 1, q)
          if (profile[i + 1][0] !== 0) indices.push(q, p + 1, q + 1)
        }
      }
    }
    if (span >= turn) return
    // Exposed ends of the curved softboxes are visible at portrait FOVs.
    // Close each one up to the ceiling with a dark aluminium return.
    for (const side of [-1, 1]) {
      const a = side < 0 ? start : start + span
      const x = Math.sin(a),
        z = Math.cos(a)
      const first = points.length / 3
      const shade = night ? 0.62 : 1
      for (let i = 0; i < profile.length; i++) {
        const [radius, y] = profile[i]
        const r = radius * x,
          s = radius * z
        points.push(r, y, s, r, 12.63, s)
        const lo = shade * (0.044 + 0.055 * T.MathUtils.smoothstep(12.56 - y, 0, 0.81))
        colors.push(lo, lo, lo * 1.07, 0.026 * shade, 0.027 * shade, 0.029 * shade)
        if (i > 0 && profile[i - 1][0] > radius) {
          const k = first + 2 * i
          if (side > 0) indices.push(k - 2, k, k - 1, k, k + 1, k - 1)
          else indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
        }
      }
    }
  }

  // The quarter-round runs tangent to the satin floor at radius 11. The
  // cove then becomes a true vertical wall before curling into the grid.
  // Broad cool bounces alternate with darker return panels. Bake that slow
  // falloff into the sweep itself to avoid a ring of expensive point lights.
  const shell: Ring[] = []
  // Match the linear satin floor before the common film and tone-mapping pass.
  const footing = night ? [0.048, 0.0504, 0.0567] : [0.09286, 0.09951, 0.10848]
  const base = footing[1]
  const stop = night ? 0.48 : 1
  const arc = 3.2
  const wall = 11 + arc
  const sectors = 144
  for (let j = 0; j <= 27; j++) {
    const t = (j * pi) / 54
    const y = arc * (1 - Math.cos(t)) - 0.002
    const tint = T.MathUtils.smoothstep(y, 0, 0.46)
    const red = T.MathUtils.lerp(1 - footing[0] / base, 0.044, tint)
    const blue = T.MathUtils.lerp(footing[2] / base - 1, 0.044 * 1.52, tint)
    shell.push([11 + arc * Math.sin(t), y, base, red, blue])
  }
  for (const y of [3.28, 3.36, 3.43, 3.47, 3.51, 3.54, 3.57, 3.59]) {
    shell.push([wall, y, base, 0.044])
  }
  sweep(shell, 0, turn, sectors, (angle, i) => {
    const y = shell[i][1]
    const edge = Math.sin(2 * angle) ** 2
    const body = Math.cos(4 * angle) ** 2
    const bounce = Math.exp(-((y - 1.62) ** 2) / 3.7)
    const wash = Math.exp(-((y - 2.12) ** 2) / 3.14)
    const top = Math.exp(-((y - 3.63) ** 2) / 0.08)
    const blend = T.MathUtils.smoothstep(y, 0, 0.62)
    const back =
      base * 0.49 +
      stop * (0.031 * bounce + 0.108 * wash * (0.26 + 0.65 * edge + 0.48 * body) + 0.064 * top)
    return 1 + (back / base - 1) * blend
  })

  // Recessed grazing slot between two tiers of absorptive panels.
  const reveal: Ring[] = [
    [wall, 3.59, 0.155],
    [wall, 3.613, 0.177],
    [14.185, 3.625, 0.315],
    [14.165, 3.625, 0.413],
    [14.157, 3.637, 0.572],
    [14.157, 3.673, 0.598],
    [14.153, 3.678, 0.328],
    [14.145, 3.688, 0.046],
    [14.145, 3.73, 0.033],
    [14.15, 3.735, 0.024],
    [14.19, 3.74, 0.024],
    [14.19, 3.786, 0.031],
    [14.16, 3.786, 0.097],
    [14.16, 3.829, 0.084],
    [14.16, 3.913, 0.062],
    [14.16, 4.108, 0.051],
    [14.16, 4.74, 0.043],
    [14.16, 5.31, 0.052],
    [14.16, 5.83, 0.069],
    [14.16, 6.24, 0.092],
    [14.16, 6.55, 0.139],
    [14.16, 6.84, 0.201],
    [14.16, 6.97, 0.245],
  ]
  sweep(reveal, 0, turn, sectors, (a, i) => {
    const spread = Math.cos(4 * a) ** 2
    const factor = i <= 6 ? 0.53 + 0.47 * (1 - spread) : i < 12 ? 1 : 0.73 + 0.27 * spread
    return factor * (night ? 0.64 : 1)
  })

  // A continuous cove light above the wall, an inset service channel,
  // then the second sweep into the ceiling. Keep the fittings higher than
  // the tallest editor camera so overhead views of a large SUV remain open.
  const crown: Ring[] = [
    [14.16, 6.97, 0.245],
    [14.16, 7.08, 0.371],
    [14.14, 7.08, 0.62],
    [14.04, 7.08, 0.81],
    [14.04, 7.14, 0.068],
    [14.03, 7.18, 0.077],
    [14.03, 7.28, 0.033],
    [14.08, 7.32, 0.028],
    [14.14, 7.32, 0.022],
    [14.14, 7.44, 0.019],
    [14.06, 7.44, 0.061],
    [14.03, 7.48, 0.046],
    [14.03, 8.5, 0.037],
    [14.03, 9.53, 0.068],
  ]
  for (let j = 1; j <= 14; j++) {
    const t = (j * pi) / 28
    crown.push([11.26 + 2.77 * Math.cos(t), 9.53 + 2.77 * Math.sin(t), 0.067 + 0.056 * Math.sin(t)])
  }
  crown.push(
    [10.82, 12.3, 0.095],
    [10.74, 12.3, 0.051],
    [10.74, 12.42, 0.027],
    [10.67, 12.42, 0.035],
    [10.67, 12.3, 0.094],
    [10, 12.3, 0.15],
    [9.95, 12.3, 0.055],
    [9.91, 12.44, 0.038],
    [9.91, 12.63, 0.023],
    [8.82, 12.63, 0.061],
    [4.83, 12.63, 0.097],
    [0, 12.63, 0.088],
  )
  sweep(crown, 0, turn, sectors, () => (night ? 0.61 : 1))

  // Four large curved silk banks, recessed edge seals and continuous
  // soft strips. Their changing elevation shapes the shoulder highlight
  // as the vehicle is orbited. The broad dark gaps act as negative fill.
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2
    const level = (night ? 0.73 : 1) * (i % 2 ? 0.84 : 1)
    const tint = i % 2 ? -0.017 : 0.044
    const panel: Ring[] = [
      [9.66, 12.63, 0.025],
      [9.66, 12.12, 0.038],
      [9.62, 12.04, 0.064],
      [9.57, 12.0, 0.125],
      [9.51, 11.98, 0.09],
      [9.45, 11.965, 0.221],
      [9.39, 11.954, 0.69, tint],
      [9.06, 11.859, 1.68, tint],
      [8.15, 11.634, 2.77, tint],
      [7.31, 11.5, 3.16, tint],
      [6.18, 11.36, 2.36, tint],
      [5.67, 11.35, 1.48, tint],
      [5.58, 11.35, 0.62, tint],
      [5.54, 11.35, 0.104],
      [5.46, 11.35, 0.067],
      [5.43, 11.39, 0.04],
      [5.43, 11.69, 0.028],
      [5.43, 12.63, 0.072],
    ]
    const half = i % 2 ? 0.592 : 0.68
    sweep(panel, a - half, 2 * half, 36, (angle, j) => {
      const edge = T.MathUtils.smoothstep(half - Math.abs(angle - a), 0, 0.138)
      return level * (j >= 6 && j <= 12 ? 0.082 + 0.918 * edge : 1)
    })
    const narrow: Ring[] = [
      [4.95, 12.63, 0.048],
      [4.95, 11.67, 0.032],
      [4.92, 11.64, 0.096],
      [4.86, 11.64, 0.58],
      [4.76, 11.64, 1.53],
      [4.42, 11.64, 1.75],
      [4.36, 11.64, 0.65],
      [4.29, 11.64, 0.083],
      [4.27, 11.69, 0.052],
      [4.27, 12.63, 0.075],
    ]
    sweep(narrow, a - 0.732, 1.464, 32, () => level)
  }
  // An overhead diffuser and its rebated circular frame.
  sweep(
    [
      [3.91, 12.63, 0.057],
      [3.91, 12.18, 0.076],
      [3.87, 12.13, 0.127],
      [3.78, 12.13, 0.051],
      [3.77, 12.21, 0.023],
      [3.68, 12.21, 0.055],
      [3.62, 12.17, 0.12],
      [3.46, 12.17, 0.24],
      [3.21, 12.17, 0.53],
      [2.3, 12.17, 0.86],
      [1.1, 12.17, 1.17],
      [0, 12.17, 1.28],
    ],
    0,
    turn,
    80,
    () => (night ? 0.58 : 1),
  )

  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false }))
}

export function createStudio(night: boolean) {
  const group = new T.Group()
  const shell = cyclorama(night)
  shell.name = 'Photographic sweep'
  group.add(shell)
  const lights = [
    { x: -2.6, y: 7.9, z: 3.28, power: 28, radius: 14, color: 0xfcfcff },
    { x: 2.6, y: 7.9, z: -3.28, power: 18, radius: 14, color: 0xfff8ef },
    { x: 1.1, y: 7.46, z: 5.74, power: 16, radius: 15, color: 0xe8f1ff },
    { x: -1.1, y: 7.46, z: -5.74, power: 17, radius: 15, color: 0xe3ecff },
  ]
  return {
    tile: () => ({ group, lights }),
    dispose() {
      shell.geometry.dispose()
      shell.material.dispose()
      group.clear()
    },
  }
}
