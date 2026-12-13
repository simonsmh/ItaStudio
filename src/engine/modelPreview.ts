// Orthographic depth and material-ID buffers. No GL context, synchronous GPU
// readback, DOM or external texture is needed for the inspection preview.
export type Triple = [number, number, number]
export const directions = ['left', 'right', 'front', 'rear', 'roof'] as const
export type Direction = (typeof directions)[number]
export type Angle = 0 | 90 | -90 | 180
export type Projection = { width: number; height: number; pixels: Uint32Array }
export type ProjectionSet = Record<Direction, Projection>
export const materialMask = 0xffffff

type Target = Projection & { depth: Float32Array }
function target(width: number, height: number, far: boolean): Target {
  return {
    width,
    height,
    pixels: new Uint32Array(width * height),
    depth: new Float32Array(width * height).fill(far ? Infinity : -Infinity),
  }
}
function pair(w: number, h: number, size: number, both = true) {
  const ratio = size / Math.max(w, h)
  const width = Math.max(1, Math.round(w * ratio)),
    height = Math.max(1, Math.round(h * ratio))
  return {
    width,
    height,
    near: target(width, height, false),
    far: both ? target(width, height, true) : undefined,
    remaining: 100_000_000,
    partial: false,
  }
}
type Pair = ReturnType<typeof pair>

export function projectionBuffer(size: Triple) {
  const [x, y, z] = size
  return {
    xy: pair(x, y, x >= z ? 880 : 520),
    zy: pair(z, y, z > x ? 880 : 520),
    xz: pair(x, z, 880, false),
  }
}
export type BufferSet = ReturnType<typeof projectionBuffer>
function packed(id: number, facing: number, top: number) {
  // Monochrome orientation shading. Only the selected materials and inspection
  // categories determine the final colours, never the source's paint textures.
  const shine = Math.max(0, 0.88 * facing + 0.47 * top)
  const light = Math.round(66 + 110 * facing + 35 * top + 38 * shine * shine * shine * shine)
  return (light << 24) | id
}
function raster(
  plane: Pair,
  id: number,
  facing: number,
  top: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
) {
  if (plane.partial) return
  const { width: w, height: h, near, far } = plane
  ax *= w
  bx *= w
  cx *= w
  ay *= h
  by *= h
  cy *= h
  const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5))
  const x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
  const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5))
  const y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
  if (x1 < x0 || y1 < y0) return
  const ex = bx - ax,
    ey = by - ay,
    fx = cx - ax,
    fy = cy - ay
  const determinant = ex * fy - ey * fx
  if (Math.abs(determinant) < 1e-9) return
  // Bound pathological overdraw from meshes containing duplicated triangles.
  // Geometry and UV inspection continue even if a projection is truncated.
  plane.remaining -= (x1 - x0 + 1) * (y1 - y0 + 1)
  if (plane.remaining < 0) {
    plane.partial = true
    return
  }
  const du = fy / determinant,
    dv = -ey / determinant
  const frontPixel = packed(id, Math.abs(facing), facing < 0 ? -top : top)
  const backPixel = packed(id, Math.abs(facing), facing < 0 ? top : -top)
  for (let y = y0; y <= y1; y++) {
    const dx = x0 + 0.5 - ax,
      dy = y + 0.5 - ay
    let u = (dx * fy - dy * fx) / determinant,
      v = (dy * ex - dx * ey) / determinant
    let i = y * w + x0
    for (let x = x0; x <= x1; x++, u += du, v += dv, i++) {
      if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) continue
      const depth = az + u * (bz - az) + v * (cz - az)
      if (depth > near.depth[i]) {
        near.depth[i] = depth
        near.pixels[i] = frontPixel
      }
      if (far && depth < far.depth[i]) {
        far.depth[i] = depth
        far.pixels[i] = backPixel
      }
    }
  }
}

// Positions are normalized to the original world-aligned bounding box. Normals
// are physical (before normalization), so lighting survives elongated panels.
export function projectTriangle(
  set: BufferSet,
  id: number,
  p: Float32Array,
  a: number,
  b: number,
  c: number,
  nx: number,
  ny: number,
  nz: number,
) {
  const x = p[a],
    y = p[a + 1],
    z = p[a + 2],
    u = p[b],
    v = p[b + 1],
    w = p[b + 2],
    r = p[c],
    s = p[c + 1],
    t = p[c + 2]
  raster(set.xy, id, nz, ny, x, 1 - y, z, u, 1 - v, w, r, 1 - s, t)
  raster(set.zy, id, nx, ny, z, 1 - y, x, w, 1 - v, u, t, 1 - s, r)
  raster(set.xz, id, ny, 0, x, z, y, u, w, v, r, t, s)
}

function image({ width, height, pixels }: Target): Projection {
  return { width, height, pixels }
}
export function finishProjections(set: BufferSet): ProjectionSet {
  return {
    left: image(set.xy.near),
    right: image(set.xy.far!),
    front: image(set.zy.far!),
    rear: image(set.zy.near),
    roof: image(set.xz.near),
  }
}

// Same yaw convention as normalizeCar. The canonical front points toward -X.
const orientations = {
  0: { left: 'left', right: 'right', front: 'front', rear: 'rear', flip: [false, true, false, true] },
  180: { left: 'right', right: 'left', front: 'rear', rear: 'front', flip: [true, false, true, false] },
  '-90': { left: 'rear', right: 'front', front: 'left', rear: 'right', flip: [true, false, false, true] },
  90: { left: 'front', right: 'rear', front: 'right', rear: 'left', flip: [false, true, true, false] },
} as const

export function orientedProjection(planes: ProjectionSet, angle: Angle, view: Direction): Projection {
  const orientation = orientations[angle]
  const source = view === 'roof' ? planes.roof : planes[orientation[view]]
  const turn = view === 'roof' ? angle : 0
  const flip = view !== 'roof' && orientation.flip[directions.indexOf(view)]
  if (!turn && !flip) return source
  const { width: w, height: h, pixels } = source
  const quarter = Math.abs(turn) === 90
  const out: Projection = {
    width: quarter ? h : w,
    height: quarter ? w : h,
    pixels: new Uint32Array(w * h),
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i =
        turn === -90
          ? x * h + (h - 1 - y)
          : turn === 90
            ? (w - 1 - x) * h + y
            : turn === 180
              ? (h - 1 - y) * w + w - 1 - x
              : y * w + w - 1 - x
      out.pixels[i] = pixels[y * w + x]
    }
  return out
}

export function pickMaterial(view: Projection, u: number, v: number) {
  if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) return 0
  return view.pixels[Math.floor(v * view.height) * view.width + Math.floor(u * view.width)] & materialMask
}

export type PreviewRole = 'paint' | 'focus' | 'protected' | 'wheel' | 'glass' | 'other'
const palette: Record<PreviewRole, Triple> = {
  paint: [157, 93, 252],
  focus: [255, 181, 66],
  protected: [83, 112, 144],
  wheel: [67, 70, 85],
  glass: [63, 122, 148],
  other: [167, 164, 180],
}
// Render material IDs using a deterministic false-colour legend and a slight
// silhouette rim. The caller reuses ImageData on hover and checkbox changes.
export function paintProjection(view: Projection, roles: PreviewRole[], rgba: Uint8ClampedArray) {
  const { pixels, width: w, height: h } = view
  for (let i = 0, j = 0; i < pixels.length; i++, j += 4) {
    const packed = pixels[i],
      id = packed & materialMask
    if (!id) {
      rgba[j + 3] = 0
      continue
    }
    const role = roles[id] ?? 'other'
    const rgb = palette[role]
    const y = (i / w) | 0
    const edge =
      i % w === 0 ||
      (i + 1) % w === 0 ||
      y === 0 ||
      y === h - 1 ||
      (pixels[i - 1] & materialMask) !== id ||
      (pixels[i + 1] & materialMask) !== id ||
      (pixels[i - w] & materialMask) !== id ||
      (pixels[i + w] & materialMask) !== id
    const brightness = (packed >>> 24) / 255
    const reflected = Math.max(0, 1 - Math.abs(y / h - 0.43) * 11)
    const value = 0.38 + brightness * 0.72 + (0.5 - y / h) * 0.11
    const shine =
      (role === 'wheel' ? 4 : 16) * reflected +
      (edge ? (role === 'focus' ? 68 : role === 'paint' ? 30 : 12) : 0) +
      Math.max(0, brightness - 0.8) * 95
    rgba[j] = rgb[0] * value + shine
    rgba[j + 1] = rgb[1] * value + shine
    rgba[j + 2] = rgb[2] * value + shine
    rgba[j + 3] = 255
  }
}

// Wheel centres are already in canonical car metres, before translating the
// vehicle into the road scene. Hide the farther pair for a side/end view.
export function hubMarker(
  hub: { x: number; y: number; z: number; radius: number; width: number },
  view: Direction,
  length: number,
  width: number,
  height: number,
) {
  const { x, y, z, radius: r, width: w } = hub
  if (view === 'roof')
    return { x: 0.5 + x / length, y: 0.5 + z / width, rx: r / length, ry: w / (2 * width), round: false }
  const front = view === 'front' || view === 'rear'
  const sign = view === 'front' || view === 'left' ? 1 : -1
  if ((front ? -x : z) * sign < 0) return
  return {
    x: 0.5 + sign * (front ? z / width : x / length),
    y: 1 - y / height,
    rx: front ? w / (2 * width) : r / length,
    ry: r / height,
    round: !front,
  }
}
