import * as T from 'three'
import { white, type UV } from './atlas'
import { randomSource, type DistrictStyle } from './style'
import type { CityLight } from '../city'

export type P = [number, number, number]
export type Side = 1 | -1

// Local +Z is towards the road, so the lettering and normals have the same
// handedness on both pavements. Build indexed quads in a handful of streams
// instead of allocating a new object, material or draw call for every fitting.
export class Batch {
  private positions: number[] = []
  private uvs: number[] = []
  private colors: number[] = []
  private intensity: number[] = []
  private indices: number[] = []
  private color = new T.Color()
  private last = -1
  x = 0
  depth = 0
  side: Side = 1
  local(x: number, y: number, z: number): P {
    return [this.x - this.side * x, y, this.side * (this.depth - z)]
  }
  quad(a: P, b: P, c: P, d: P, color: number, light = 0, uv: UV = white) {
    const i = this.intensity.length
    if (this.last !== color) {
      this.color.setHex(color)
      this.last = color
    }
    const { x, side, depth } = this
    const { r, g, b: blue } = this.color
    for (const point of [a, b, c, d]) {
      this.positions.push(x - side * point[0], point[1], side * (depth - point[2]))
      this.colors.push(r, g, blue)
      this.intensity.push(light)
    }
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    this.uvs.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3])
  }
  front(x: number, y: number, z: number, w: number, h: number, c: number, l = 0, uv?: UV) {
    const a = x - w / 2,
      b = x + w / 2,
      s = y - h / 2,
      t = y + h / 2
    this.quad([a, s, z], [b, s, z], [b, t, z], [a, t, z], c, l, uv)
  }
  end(x: number, y: number, z: number, d: number, h: number, c: number, l = 0, uv?: UV) {
    const a = z + d / 2,
      b = z - d / 2,
      s = y - h / 2,
      t = y + h / 2
    this.quad([x, s, a], [x, s, b], [x, t, b], [x, t, a], c, l, uv)
  }
  horizontal(x: number, y: number, z: number, w: number, d: number, c: number, l = 0, uv?: UV) {
    const a = x - w / 2,
      b = x + w / 2,
      s = z + d / 2,
      t = z - d / 2
    this.quad([a, y, s], [b, y, s], [b, y, t], [a, y, t], c, l, uv)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: number, l = 0, closed = true) {
    const a = x - w / 2,
      b = x + w / 2,
      s = y - h / 2,
      t = y + h / 2,
      u = z + d / 2,
      v = z - d / 2
    this.front(x, y, u, w, h, c, l)
    this.end(a, y, z, -d, h, c, l)
    this.end(b, y, z, d, h, c, l)
    if (closed) {
      this.front(x, y, v, -w, h, c, l)
      this.horizontal(x, t, z, w, d, c, l)
    }
    if (s > 0.14) this.horizontal(x, s, z, w, -d, c, l)
  }
  // Circular sign facing along the direction of travel.
  plate(x: number, y: number, z: number, r: number, color: number, l = 0, uv: UV = white) {
    this.color.setHex(color)
    this.last = color
    const center = this.intensity.length,
      segments = 24
    for (let i = -1; i < segments; i++) {
      const a = (i * 2 * Math.PI) / segments
      const u = i === -1 ? 0 : Math.cos(a),
        v = i === -1 ? 0 : Math.sin(a)
      this.positions.push(...this.local(x, y + Math.abs(r) * v, z - r * u))
      this.uvs.push(uv[0] + (uv[2] - uv[0]) * (u + 1) * 0.5, uv[1] + (uv[3] - uv[1]) * (v + 1) * 0.5)
      this.colors.push(this.color.r, this.color.g, this.color.b)
      this.intensity.push(l)
      if (i >= 0) this.indices.push(center, center + 1 + i, center + 1 + ((i + 1) % segments))
    }
  }
  // A tapered cylindrical length. It also serves as the basic unit for
  // cable runs, framed steelwork and the irregular trunk of each tree.
  rod(a: P, b: P, r1: number, r2: number, c: number, l = 0, sides = 6, uv?: UV) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    const length = Math.hypot(dx, dy, dz)
    if (length < 1e-5) return
    const hor = Math.hypot(dx, dz)
    const ux = hor < 1e-6 ? 1 : dz / hor,
      uz = hor < 1e-6 ? 0 : -dx / hor
    const vx = (dy * uz) / length,
      vy = (dz * ux - dx * uz) / length,
      vz = (-dy * ux) / length
    let aa: P = [a[0] + r1 * ux, a[1], a[2] + r1 * uz],
      bb: P = [b[0] + r2 * ux, b[1], b[2] + r2 * uz]
    for (let i = 1; i <= sides; i++) {
      const angle = (i * Math.PI * 2) / sides,
        cos = Math.cos(angle),
        sin = Math.sin(angle)
      const x = ux * cos + vx * sin,
        y = vy * sin,
        z = uz * cos + vz * sin
      const na: P = [a[0] + r1 * x, a[1] + r1 * y, a[2] + r1 * z],
        nb: P = [b[0] + r2 * x, b[1] + r2 * y, b[2] + r2 * z]
      if (uv) {
        const interval = (uv[2] - uv[0]) / sides
        this.quad(aa, na, nb, bb, c, l, [uv[0] + (i - 1) * interval, uv[1], uv[0] + i * interval, uv[3]])
      } else this.quad(aa, na, nb, bb, c, l)
      aa = na
      bb = nb
    }
  }
  // Catmull-Rom centreline, parallel-transported cross sections and
  // shared ring vertices for smooth bark normals at the major forks.
  bough(points: P[], radii: number[], color: number, sides: number, uv: UV) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const path = curve.getPoints((points.length - 1) * 2)
    const tangent = new T.Vector3(),
      u = new T.Vector3(1, 0, 0),
      v = new T.Vector3()
    this.color.setHex(color)
    this.last = color
    for (let k = 0; k < path.length; k++) {
      const p = path[k]
      tangent.subVectors(path[Math.min(k + 1, path.length - 1)], path[Math.max(k - 1, 0)]).normalize()
      if (Math.abs(tangent.dot(u)) > 0.977) u.set(0, 0, 1)
      u.addScaledVector(tangent, -tangent.dot(u)).normalize()
      v.crossVectors(tangent, u)
      const radius = 0.5 * (radii[Math.floor(k * 0.5)] + radii[Math.ceil(k * 0.5)])
      for (let i = 0; i <= sides; i++) {
        const a = (i * 2 * Math.PI) / sides
        const size = radius * (1 + 0.063 * Math.sin(a * 4))
        const dx = size * Math.cos(a),
          dy = size * Math.sin(a)
        const j = this.intensity.length
        this.positions.push(
          ...this.local(p.x + u.x * dx + v.x * dy, p.y + u.y * dx + v.y * dy, p.z + u.z * dx + v.z * dy),
        )
        this.uvs.push(
          uv[0] + ((uv[2] - uv[0]) * i) / sides,
          uv[1] + ((uv[3] - uv[1]) * k) / (path.length - 1),
        )
        this.colors.push(this.color.r, this.color.g, this.color.b)
        this.intensity.push(0.041)
        if (k > 0 && i > 0) {
          const base = j - sides - 2
          this.indices.push(base, base + 1, j, base, j, j - 1)
        }
      }
    }
  }
  // The uv coordinates are corners and the intensity attribute holds the
  // radius for view-facing glow sprites. Positions stay in tile space.
  glow(x: number, y: number, z: number, radius: number, color: number, gain: number) {
    const p: P = [x, y, z]
    this.quad(p, p, p, p, color, radius, [-1, -1, 1, 1])
    for (let i = this.colors.length - 12; i < this.colors.length; i++) this.colors[i] *= gain
  }
  mesh(group: T.Group, material: T.Material, name: string, cast = false, receive = false) {
    if (!this.positions.length) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2))
    geo.setAttribute('lightLevel', new T.Float32BufferAttribute(this.intensity, 1))
    geo.setIndex(this.indices)
    if (!('isShaderMaterial' in material)) geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, material)
    mesh.name = name
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    mesh.matrixAutoUpdate = false
    group.add(mesh)
    return mesh
  }
}

export class Block {
  readonly group = new T.Group()
  readonly lights: CityLight[] = []
  readonly masonry = new Batch()
  readonly panes = new Batch()
  readonly leaves = new Batch()
  readonly halos = new Batch()
  readonly r: () => number
  constructor(
    readonly style: DistrictStyle,
    readonly index: number,
    seed: number,
  ) {
    this.r = randomSource(seed + Math.imul(index + 1, 0x6174325d))
    this.group.name = 'District · ' + style.id + ' · ' + index
  }
  at(x: number, side: Side, depth: number) {
    for (const stream of [this.masonry, this.panes, this.leaves, this.halos]) {
      stream.x = x
      stream.side = side
      stream.depth = depth
    }
    return this.masonry
  }
  light(x: number, y: number, z: number, color: number, power: number, radius: number) {
    const [px, py, pz] = this.masonry.local(x, y, z)
    this.lights.push({ x: px, y: py, z: pz, color, power, radius })
  }
  glow(x: number, y: number, z: number, radius: number, color: number, gain: number) {
    if (this.style.night) this.halos.glow(x, y, z, radius, color, gain)
  }
}

export function architecturalMaterial(map: T.Texture, leaves = false, fogScale = 1) {
  const material = new T.MeshPhongMaterial({
    shininess: 23,
    specular: leaves ? 0x080809 : 0x252434,
    map,
    vertexColors: true,
    side: leaves ? T.DoubleSide : T.FrontSide,
    alphaTest: leaves ? 0.47 : 0,
  })
  // Preserve direct lighting and dynamic shadows while allowing local
  // spill, warm interiors and true HDR sources to share the same atlas.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float lightLevel;\nvarying float vLightLevel;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLightLevel=lightLevel;',
      )
    if (fogScale !== 1)
      shader.vertexShader = shader.vertexShader.replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth *= ' + fogScale.toFixed(3) + ';\n#endif',
      )
    shader.fragmentShader =
      'varying float vLightLevel;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vLightLevel;',
      )
  }
  material.customProgramCacheKey = () => 'district-phong-' + fogScale
  return material
}

export function glassMaterial() {
  const m = new T.MeshStandardMaterial({
    roughness: 0.13,
    metalness: 0.33,
    vertexColors: true,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    envMapIntensity: 1.1,
  })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      diffuseColor.a += 0.54 * pow(grazing, 2.4);
      #include <opaque_fragment>`,
    )
  }
  m.customProgramCacheKey = () => 'district-storefront-glass'
  return m
}

export function haloMaterial(night: boolean, fogScale = 1) {
  return new T.ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { fogDensity: { value: (night ? 0.015 : 0.011) * fogScale } },
    vertexShader: `
      attribute float lightLevel;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vDepth;
      void main(){
        vUv = uv;
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position,1.);
        mv.xy += uv*lightLevel;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vDepth;
      uniform float fogDensity;
      void main(){
        float d = length(vUv);
        if(d>=1.)discard;
        float fog = vDepth*fogDensity;
        float profile = pow(1.-d,3.) + 0.62 * exp(-d*d*60.);
        gl_FragColor = vec4(vColor * profile * exp(-fog*fog),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}
