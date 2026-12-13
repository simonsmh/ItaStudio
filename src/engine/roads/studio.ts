import * as T from 'three'
import type { RoadOptions } from '../../studio/drive'
import { studioPhotometry, studioProbeLayer } from './studioPhotometry'
import { studioFloor, studioKey } from './studioRig'

// A continuous photographic sweep. Dimensions are metres. The same interior
// surfaces feed the perspective camera, wet-floor mirror and paint probe in
// both renderers. Light values below are linear radiance, including the white
// diffusers above 1.0, so reflections can retain detail beyond display white.
type Ring = [radius: number, height: number, radiance: number, coolness?: number, blue?: number]
const pi = Math.PI
const turn = pi * 2

function surface(name: string, points: number[], colors: number[], indices: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false }))
  mesh.name = name
  return mesh
}

function cyclorama() {
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function sweep(profile: Ring[], steps: number, section: (a: number, i: number) => number) {
    const base = points.length / 3
    for (let j = 0; j <= steps; j++) {
      const a = (turn * j) / steps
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
  }

  // The quarter-round runs tangent to the satin floor at radius 11. The
  // cove then becomes a true vertical wall before curling into the grid.
  // Broad cool bounces alternate with darker return panels. Bake that slow
  // falloff into the sweep itself to avoid a ring of expensive point lights.
  const shell: Ring[] = []
  // Relative radiance allows the physical floor pigment to continue up
  // the wall. In particular the lowest ring must be exactly (1,1,1).
  const arc = 3.2
  const wall = 11 + arc
  const sectors = 144
  for (let j = 0; j <= 27; j++) {
    const t = (j * pi) / 54
    const y = arc * (1 - Math.cos(t)) - 0.002
    shell.push([11 + arc * Math.sin(t), y, 1, 0])
  }
  for (const y of [3.39, 3.6, 3.85, 4.1, 4.45, 4.8, 5.2, 5.65, 6.1, 6.6, 7.1, 7.6, 8.1, 8.62]) {
    shell.push([wall, y, 1, 0])
  }
  // Continue the seamless sweep behind the lighting grid. A low, wide or
  // portrait lens can see high above the normal horizontal framing.
  const vault = 5.45
  for (let j = 1; j <= 12; j++) {
    const t = (j * pi) / 24
    shell.push([wall - vault * (1 - Math.cos(t)), 8.62 + vault * Math.sin(t), 1, 0])
  }
  shell.push([0, 8.62 + vault, 1, 0])
  sweep(shell, sectors, (angle, i) => {
    const y = shell[i][1]
    const edge = Math.sin(2 * angle) ** 2
    const wrap = Math.cos(angle)
    const bounce = Math.exp(-((y - 1.62) ** 2) / 3.7)
    const wash = Math.exp(-((y - 2.12) ** 2) / 3.14)
    const top = Math.exp(-((y - 8.62) ** 2) / 2.9)
    const blend = T.MathUtils.smoothstep(y, 0, 0.62)
    const back = 0.75 + 0.23 * bounce + wash * (0.46 + 0.29 * edge + 0.19 * wrap) + 0.51 * top
    return 1 + (back - 1) * blend
  })
  const cove = surface('Photographic sweep', points, colors, indices)
  // In the two-gel setup the amber and cyan beams also feather onto the
  // white sweep. Both maps are immutable, including for the CPU rasterizer.
  for (let i = 0; i < points.length; i += 3) {
    const a = Math.atan2(points[i], points[i + 2])
    const y = points[i + 1]
    const amount = T.MathUtils.smoothstep(y, 0, 1.2) * (1 - T.MathUtils.smoothstep(y, 5.5, 13.7))
    const warm = amount * Math.max(0, Math.cos(a)) ** 2
    const cool = amount * Math.max(0, Math.cos(a - pi * 0.7)) ** 2
    colors[i] *= 1 + 0.92 * warm - 0.26 * cool
    colors[i + 1] *= 1 + 0.17 * warm + 0.51 * cool
    colors[i + 2] *= 1 - 0.35 * warm + 0.71 * cool
  }
  const gels = surface('Two-tone sweep', points, colors, indices)
  points.length = colors.length = indices.length = 0

  // A continuous cove light above the wall, an inset service channel,
  // then the second sweep into the ceiling. Keep the break above a low
  // camera's field of view, including at full-frame landscape aspect.
  const crown: Ring[] = [
    [wall, 8.62, 0.245],
    [14.16, 8.73, 0.371],
    [14.14, 8.73, 0.62],
    [14.04, 8.73, 0.81],
    [14.04, 8.79, 0.068],
    [14.03, 8.83, 0.077],
    [14.03, 8.93, 0.033],
    [14.08, 8.97, 0.028],
    [14.14, 8.97, 0.022],
    [14.14, 9.09, 0.019],
    [14.06, 9.09, 0.061],
    [14.03, 9.13, 0.046],
    [14.03, 9.33, 0.037],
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
  sweep(crown, sectors, () => 1)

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
    80,
    () => 1,
  )
  const grid = surface('Studio ceiling and recessed strips', points, colors, indices)
  return { cove, gels, grid }
}

// An inward-facing (-Z) diffusion box with a rigid aluminium return, gasket
// and a shallow recessed silk. Four instances share this single topology.
// The inset dimensions are fractions of the frame, the depth is in metres.
function diffusionBox() {
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const segments = 5
  const count = 4 * (segments + 1)
  function border(x: number, y: number, z: number, light: number) {
    const start = points.length / 3
    for (let corner = 0; corner < 4; corner++) {
      const cx = (corner === 0 || corner === 3 ? 1 : -1) * (x - 0.012)
      const cy = (corner < 2 ? 1 : -1) * (y - 0.035)
      for (let k = 0; k <= segments; k++) {
        const angle = ((corner + k / segments) * pi) / 2
        points.push(cx + 0.012 * Math.cos(angle), cy + 0.035 * Math.sin(angle), z)
        colors.push(light, light, light)
      }
    }
    if (start > 0) {
      for (let i = 0; i < count; i++) {
        const a = start + i,
          b = start + ((i + 1) % count)
        indices.push(a - count, a, b, a - count, b, b - count)
      }
    }
  }
  border(0.483, 0.47, 0.195, 0.015)
  border(0.5, 0.5, 0.148, 0.02)
  border(0.5, 0.5, 0.008, 0.012)
  border(0.498, 0.494, 0, 0.048)
  border(0.493, 0.479, 0, 0.029)
  border(0.49, 0.466, 0.02, 0.009)
  border(0.488, 0.461, 0.02, 0.17)
  border(0.476, 0.427, 0.017, 0.51)
  border(0.439, 0.361, 0.012, 0.81)
  border(0.32, 0.185, 0.006, 0.95)
  const center = points.length / 3
  points.push(0, 0, 0.195, 0, 0, 0)
  colors.push(0.015, 0.015, 0.015, 1, 1, 1)
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    indices.push(center, i, j, center + 1, center - count + j, center - count + i)
  }
  return surface('Key softbox', points, colors, indices)
}

type StudioSettings = Pick<RoadOptions, 'time' | 'studio' | 'intensity'>

export function createStudio(night: boolean) {
  const group = new T.Group()
  const { cove, gels, grid } = cyclorama()
  const silk = diffusionBox()
  const panels = [
    silk,
    ...['Bounce board', 'Rim strip', 'Shoulder strip'].map((name) => {
      const mesh = new T.Mesh(silk.geometry, silk.material.clone())
      mesh.name = name
      return mesh
    }),
  ]
  group.add(cove, gels, grid, ...panels)
  // Keep the source and diffuser in the vehicle's reflections, while the
  // direct lens and its planar mirror both see the same uninterrupted cove.
  // The CPU scene packer reads this flag alongside the WebGL layer mask.
  for (const fixture of [grid, ...panels]) {
    fixture.layers.set(studioProbeLayer)
    fixture.userData.studioLamp = true
  }
  // District retains the individual source objects. Only transforms, light
  // values and material colours change when the photographer moves a slider.
  const lights = panels.map(() => ({ x: 0, y: 0, z: 0, color: 0, radius: 0, power: 0 }))
  let last = ''
  function update(_seconds: number, env: StudioSettings) {
    const key = [env.time, env.intensity, studioKey(env.studio)].join('/')
    if (last === key) return
    last = key
    const studio = studioPhotometry(env)
    const floor = studioFloor(env.studio, env.time === 'night')
    const split = env.studio?.preset === 'split'
    // Mesh identities must stay stable for the software renderer. Change
    // material visibility instead of dropping either mesh from its draw list.
    cove.material.visible = !split
    gels.material.visible = split
    for (const shell of [cove, gels]) {
      shell.rotation.y = studio.yaw
      shell.material.color.fromArray(floor.cove)
    }
    grid.rotation.y = studio.yaw
    grid.material.color.setScalar(studio.ceiling)
    for (const [i, box] of panels.entries()) {
      const { source, pitch, azimuth, span, breadth, radiance } = studio.panels[i]
      Object.assign(lights[i], source)
      box.position.set(source.x, source.y, source.z)
      box.rotation.set(pitch, azimuth, 0, 'YXZ')
      box.scale.set(span, breadth, 1)
      box.material.color.setHex(source.color).multiplyScalar(radiance)
    }
  }
  update(0, { time: night ? 'night' : 'day', intensity: 1 })
  return {
    tile: () => ({ group, lights }),
    update,
    dispose() {
      for (const mesh of [cove, gels, grid, silk]) mesh.geometry.dispose()
      for (const mesh of [cove, gels, grid, ...panels]) mesh.material.dispose()
      group.clear()
    },
  }
}
