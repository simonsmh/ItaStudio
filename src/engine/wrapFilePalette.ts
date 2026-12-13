import type { Palette } from './wrapFilePng'

export type Indexed = Palette & { indices: Uint8Array }

function indexed(indices: Uint8Array, rgb: Uint8Array, alpha: Uint8Array): Indexed {
  let used = alpha.length
  while (used && alpha[used - 1] === 255) used--
  return { indices, rgb, alpha: alpha.subarray(0, used) }
}

// Lossless indexed mode covers flat vinyl fills, stripes and logo artwork.
// Distinguish all four bytes, including pixels with the same RGB and different alpha.
export function exactPalette(pixels: Uint8Array): Indexed | undefined {
  const seen = new Map<number, number>()
  const indices = new Uint8Array(pixels.length / 4)
  const rgb = new Uint8Array(768),
    alpha = new Uint8Array(256)
  for (let i = 0; i < pixels.length; i += 4) {
    const key = (pixels[i] << 24) | (pixels[i + 1] << 16) | (pixels[i + 2] << 8) | pixels[i + 3]
    let index = seen.get(key)
    if (index === undefined) {
      if (seen.size === 256) return
      index = seen.size
      seen.set(key, index)
      rgb[3 * index] = pixels[i]
      rgb[3 * index + 1] = pixels[i + 1]
      rgb[3 * index + 2] = pixels[i + 2]
      alpha[index] = pixels[i + 3]
    }
    indices[i >> 2] = index
  }
  return indexed(indices, rgb.subarray(0, 3 * seen.size), alpha.subarray(0, seen.size))
}

// Bin solid colours at five bits per channel. Use a separate four-dimensional
// histogram for antialiased edges. A completely clear pixel never shares a
// palette entry with a painted one, even for very small transparent holes.
const opaque = 32768
function keyAt(p: Uint8Array, i: number) {
  const r = p[i],
    g = p[i + 1],
    b = p[i + 2],
    a = p[i + 3]
  return a === 255
    ? ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    : opaque | ((a >> 5) << 12) | ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
}

type Bucket = { key: number; count: number; value: number[] }
const weights = [0.299, 0.587, 0.114, 0.72]

function range(bins: Bucket[]) {
  const sum = [0, 0, 0, 0],
    sumSq = [0, 0, 0, 0]
  let mass = 0
  for (const bin of bins) {
    mass += bin.count
    for (let k = 0; k < 4; k++) {
      const v = bin.value[k]
      sum[k] += bin.count * v
      sumSq[k] += bin.count * v * v
    }
  }
  const centre = sum.map((s) => s / mass)
  let axis = 0,
    score = 0
  for (let k = 0; k < 4; k++) {
    const spread = weights[k] * (sumSq[k] - sum[k] * centre[k])
    if (spread > score) {
      score = spread
      axis = k
    }
  }
  return { bins, centre, score: bins.length > 1 ? score : 0, axis, solid: bins[0].key < opaque }
}

// Split the highest-variance group at its weighted mean. Two nearest-colour
// passes refine the result. Working on histogram bins bounds the expensive
// search independently of how much of the template the illustration fills.
export async function quantize(
  pixels: Uint8Array,
  limit: number,
  tick: () => Promise<void>,
): Promise<Indexed> {
  const counts = new Uint32Array(opaque * 2)
  const sums = new Float64Array(opaque * 2 * 4)
  let clear = false
  for (let i = 0; i < pixels.length; i += 4) {
    if ((i & 131071) === 0) await tick()
    const a = pixels[i + 3]
    if (a === 0) {
      clear = true
      continue
    }
    const key = keyAt(pixels, i)
    counts[key]++
    for (let k = 0; k < 3; k++) sums[key * 4 + k] += (pixels[i + k] * a) / 255
    sums[key * 4 + 3] += a
  }
  const solid: Bucket[] = [],
    edges: Bucket[] = []
  for (let i = 0; i < counts.length; i++) {
    const count = counts[i]
    if (!count) continue
    const value = []
    for (let k = 0; k < 4; k++) value.push(sums[4 * i + k] / count)
    const target = i < opaque ? solid : edges
    target.push({ key: i, count, value })
  }
  const boxes = [solid, edges].filter((a) => a.length).map(range)
  const start = +clear
  while (boxes.length && boxes.length + start < limit) {
    if ((boxes.length & 7) === 0) await tick()
    let split = 0
    for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[split].score) split = i
    const box = boxes[split]
    if (box.score <= 0) break
    const { axis, bins, centre } = box
    const left: Bucket[] = [],
      right: Bucket[] = []
    for (const bin of bins) (bin.value[axis] < centre[axis] ? left : right).push(bin)
    if (!left.length || !right.length) {
      box.score = 0
      continue
    }
    boxes[split] = range(left)
    boxes.push(range(right))
  }

  const size = boxes.length + start
  const centres = new Float64Array(size * 4)
  const nearest = new Uint8Array(counts.length)
  const colours = [false, true].map((solid) =>
    boxes.flatMap((box, i) => (box.solid === solid ? [i + start] : [])),
  )
  for (let i = 0; i < boxes.length; i++) centres.set(boxes[i].centre, (i + start) * 4)
  for (let pass = 0; pass < 2; pass++) {
    const totals = new Float64Array(size * 4)
    const mass = new Uint32Array(size)
    for (const group of [edges, solid]) {
      const candidates = colours[+(group === solid)]
      for (let i = 0; i < group.length; i++) {
        if ((i & 1023) === 0) await tick()
        const { key, count, value } = group[i]
        let best = Infinity,
          to = 0
        for (const index of candidates) {
          const j = index * 4
          const r = value[0] - centres[j],
            g = value[1] - centres[j + 1]
          const b = value[2] - centres[j + 2],
            a = value[3] - centres[j + 3]
          const d = 0.299 * r * r + 0.587 * g * g + 0.114 * b * b + 0.72 * a * a
          if (d < best) {
            best = d
            to = index
          }
        }
        nearest[key] = to
        mass[to] += count
        for (let k = 0; k < 4; k++) totals[to * 4 + k] += count * value[k]
      }
    }
    for (let j = start; j < size; j++)
      if (mass[j]) {
        for (let k = 0; k < 4; k++) centres[j * 4 + k] = totals[j * 4 + k] / mass[j]
      }
  }

  const indices = new Uint8Array(pixels.length / 4)
  for (let i = 0; i < pixels.length; i += 4) {
    if ((i & 262143) === 0) await tick()
    if (pixels[i + 3]) indices[i >> 2] = nearest[keyAt(pixels, i)]
  }
  const rgb = new Uint8Array(size * 3),
    alpha = new Uint8Array(size)
  for (let j = start; j < size; j++) {
    const a = centres[j * 4 + 3]
    alpha[j] = Math.round(a)
    for (let k = 0; k < 3; k++) rgb[j * 3 + k] = Math.min(255, Math.round((centres[j * 4 + k] * 255) / a))
  }
  return indexed(indices, rgb, alpha)
}
