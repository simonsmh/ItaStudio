import * as T from 'three'

export type Point = [number, number, number]
export type Finish = number | T.Color
export const turn = Math.PI * 2
export const limit = (n: number) => Math.max(0, Math.min(1, n))
export const ease = (a: number, b: number, x: number) => {
  const u = limit((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}
export const period = turn / (8 * 48)

// Keep geometry stable when tiles are recycled, rendered in another order or exported.
export function random(seed: number) {
  let state = seed | 0
  return (min = 0, max = 1) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return min + (max - min) * (state / 4294967296)
  }
}
export type Random = ReturnType<typeof random>

// Architectural finishes repeat on thousands of vertices. Decode sRGB once.
const colors = new Map<number, T.Color>()
function linear(hex: number) {
  let paint = colors.get(hex)
  if (!paint) {
    paint = new T.Color(hex)
    colors.set(hex, paint)
  }
  return paint
}

function grow(values: Float32Array) {
  const next = new Float32Array(values.length * 2)
  next.set(values)
  return next
}

// Geometry is baked in tile coordinates so a road can curve all of it together.
// All props of a given finish use a single indexed draw and one shared material.
export class Batch {
  private positions = new Float32Array(768)
  private colors = new Float32Array(768)
  private uv = new Float32Array(512)
  private indices: Uint16Array | Uint32Array = new Uint16Array(1536)
  private normals: number[] = []
  private indexCount = 0
  private count = 0

  vertex(x: number, y: number, z: number, u: number, v: number, tint: Finish, light = 1) {
    const c = typeof tint === 'number' ? linear(tint) : tint
    const i = this.count++
    if (i * 3 === this.positions.length) {
      this.positions = grow(this.positions)
      this.colors = grow(this.colors)
      this.uv = grow(this.uv)
    }
    if (i === 65535) this.indices = new Uint32Array(this.indices)
    this.positions[i * 3] = x
    this.positions[i * 3 + 1] = y
    this.positions[i * 3 + 2] = z
    this.uv[i * 2] = u
    this.uv[i * 2 + 1] = v
    this.colors[i * 3] = c.r * light
    this.colors[i * 3 + 1] = c.g * light
    this.colors[i * 3 + 2] = c.b * light
    return i
  }

  // Heightfields carry their own normals across the outermost tile rows.
  normal(x: number, y: number, z: number) {
    const length = Math.hypot(x, y, z)
    this.normals.push(x / length, y / length, z / length)
  }

  // Ground contact is baked into the terrain vertices. It remains visible on
  // lower shadow settings and does not require another blended layer or draw.
  occlude(x: number, z: number, rx: number, rz: number, strength: number) {
    const sx = 1 / (rx * rx),
      sz = 1 / (rz * rz)
    for (let i = 0; i < this.normals.length; i += 3) {
      const dx = this.positions[i] - x
      if (Math.abs(dx) > rx) continue
      const dz = this.positions[i + 2] - z
      const weight = 1 - dx * dx * sx - dz * dz * sz
      if (weight <= 0) continue
      const shade =
        1 - strength * weight * weight * ease(24, 22, this.positions[i]) * ease(-24, -22, this.positions[i])
      this.colors[i] *= shade
      this.colors[i + 1] *= shade
      this.colors[i + 2] *= shade
    }
  }

  quad(a: number, b: number, c: number, d: number) {
    this.tri(a, b, d)
    this.tri(b, c, d)
  }

  tri(a: number, b: number, c: number) {
    if (this.indexCount === this.indices.length) {
      const next =
        this.indices instanceof Uint16Array
          ? new Uint16Array(this.indexCount * 2)
          : new Uint32Array(this.indexCount * 2)
      next.set(this.indices)
      this.indices = next
    }
    this.indices[this.indexCount++] = a
    this.indices[this.indexCount++] = b
    this.indices[this.indexCount++] = c
  }

  face(a: Point, b: Point, c: Point, d: Point, tint: Finish, light = 1, u = 1, v = 1) {
    const i = this.vertex(...a, 0, 0, tint, light)
    this.vertex(...b, u, 0, tint, light)
    this.vertex(...c, u, v, tint, light)
    this.vertex(...d, 0, v, tint, light)
    this.quad(i, i + 1, i + 2, i + 3)
  }

  triangle(a: Point, b: Point, c: Point, tint: Finish, light = 1) {
    const i = this.vertex(...a, 0, 0, tint, light)
    this.vertex(...b, 1, 0, tint, light)
    this.vertex(...c, 0.5, 1, tint, light)
    this.tri(i, i + 1, i + 2)
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: Finish,
    light = 1,
    scale = 1,
  ) {
    const l = x - w / 2,
      r = x + w / 2,
      t = y + h / 2,
      b = y - h / 2,
      n = z - d / 2,
      f = z + d / 2
    const u = w / scale,
      v = h / scale,
      s = d / scale
    this.face([l, b, f], [r, b, f], [r, t, f], [l, t, f], tint, light, u, v)
    this.face([r, b, n], [l, b, n], [l, t, n], [r, t, n], tint, light, u, v)
    this.face([r, b, f], [r, b, n], [r, t, n], [r, t, f], tint, light, s, v)
    this.face([l, b, n], [l, b, f], [l, t, f], [l, t, n], tint, light, s, v)
    this.face([l, t, f], [r, t, f], [r, t, n], [l, t, n], tint, light, u, s)
    this.face([l, b, n], [r, b, n], [r, b, f], [l, b, f], tint, light * 0.64, u, s)
  }

  // Tapered utility poles, timber, trunks and curved branches share the same basis.
  rod(
    from: Point,
    to: Point,
    r0: number,
    r1: number,
    tint: Finish,
    segments = 7,
    light = 1,
    cap = true,
    v0 = 0,
    v1 = 1,
  ) {
    const axis = new T.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize()
    const normal = new T.Vector3(0, Math.abs(axis.y) > 0.92 ? 0 : 1, Math.abs(axis.y) > 0.92 ? 1 : 0)
      .cross(axis)
      .normalize()
    const binormal = new T.Vector3().crossVectors(axis, normal)
    const start = this.count
    for (let j = 0; j <= segments; j++) {
      const a = (turn * j) / segments,
        s = Math.sin(a),
        c = Math.cos(a)
      const dx = c * normal.x + s * binormal.x,
        dy = c * normal.y + s * binormal.y,
        dz = c * normal.z + s * binormal.z
      const i = this.vertex(
        from[0] + r0 * dx,
        from[1] + r0 * dy,
        from[2] + r0 * dz,
        j / segments,
        v0,
        tint,
        light * 0.92,
      )
      this.vertex(to[0] + r1 * dx, to[1] + r1 * dy, to[2] + r1 * dz, j / segments, v1, tint, light)
      if (j) this.quad(i - 2, i, i + 1, i - 1)
      if (cap && j > 1 && j < segments) {
        this.tri(start, i, i - 2)
        this.tri(start + 1, i - 1, i + 1)
      }
    }
  }

  build(material: T.Material, cast = true, receive = true) {
    if (!this.indexCount) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(this.positions.subarray(0, this.count * 3), 3))
    geo.setAttribute('color', new T.BufferAttribute(this.colors.subarray(0, this.count * 3), 3))
    geo.setAttribute('uv', new T.BufferAttribute(this.uv.subarray(0, this.count * 2), 2))
    geo.setIndex(new T.BufferAttribute(this.indices.subarray(0, this.indexCount), 1))
    if (this.normals.length === this.count * 3)
      geo.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    else {
      geo.computeVertexNormals()
      if (this.normals.length) geo.getAttribute('normal').array.set(this.normals)
    }
    geo.computeBoundingSphere()
    const mesh = new T.Mesh(geo, material)
    mesh.name = material.name
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    return mesh
  }
}
