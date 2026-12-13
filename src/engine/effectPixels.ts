// Bounded workspace, shared by the synchronous Canvas print passes. No
// filters reference DOM IDs, external SVG resources or browser CSS effects.
let plane = new Float32Array(0)
let spare = new Float32Array(0)
let nearest = new Uint32Array(0)
let indices = new Uint32Array(0)
let sites = new Int32Array(0)
let values = new Float32Array(0)
let starts = new Float32Array(0)

function planes(count: number) {
  if (plane.length < count) plane = new Float32Array(Math.ceil(count / 65536) * 65536)
  return plane
}

function paintAlpha(pixels: Uint8ClampedArray, color: string, opacity: number) {
  const rgb = Number.parseInt(color.slice(1), 16)
  const r = rgb >> 16,
    g = (rgb >> 8) & 255,
    b = rgb & 255
  for (let i = 0, j = 0; i < pixels.length; i += 4) {
    pixels[i] = r
    pixels[i + 1] = g
    pixels[i + 2] = b
    pixels[i + 3] = plane[j++] * opacity
  }
}

// Three box pairs approximate a Gaussian. Interpolate adjacent radii to
// make the variance continuous even for a feather under one pixel wide.
function blurRadius(sigma: number) {
  return Math.floor((Math.sqrt(1 + 4 * sigma * sigma) - 1) * 0.5)
}
export function blurSupport(sigma: number) {
  return sigma > 0 ? 3 * (blurRadius(sigma) + 1) : 0
}
function blurRows(input: Float32Array, output: Float32Array, width: number, height: number, sigma: number) {
  const radius = blurRadius(sigma)
  const t = (sigma * sigma - radius * (radius + 1)) / (2 * (radius + 1))
  const outer = t / (2 * radius + 3)
  const inner = (1 - t) / (2 * radius + 1) + outer
  for (let y = 0; y < height; y++) {
    const row = y * width
    let sum = 0
    for (let i = 0; i <= radius && i < width; i++) sum += input[row + i]
    for (let x = 0; x < width; x++) {
      const left = x - radius - 1
      const a = left >= 0 ? input[row + left] : 0
      const b = x + radius + 1 < width ? input[row + x + radius + 1] : 0
      output[x * height + y] = inner * sum + outer * (a + b)
      sum += b
      if (x >= radius) sum -= input[row + x - radius]
    }
  }
}

export function blurAlpha(image: ImageData, sigma: number, color = '#ffffff', opacity = 1) {
  const { width: w, height: h, data } = image
  const p = planes(w * h)
  if (spare.length < w * h) spare = new Float32Array(p.length)
  for (let i = 0; i < w * h; i++) p[i] = data[i * 4 + 3]
  if (sigma > 0) {
    for (let pass = 0; pass < 3; pass++) {
      blurRows(p, spare, w, h, sigma)
      blurRows(spare, p, h, w, sigma)
    }
  }
  paintAlpha(data, color, opacity)
}

// Exact separable squared Euclidean distance transform. The lower envelope
// of parabolas is linear in pixel count, independent of keyline thickness.
// There is no ring of repeated offset sprites around sharp corners.
const far = 1e12
function distanceLine(base: number, step: number, count: number) {
  let n = 0
  for (let x = 0; x < count; x++) {
    const v = plane[base + x * step]
    if (v >= far * 0.5) continue
    let start = -Infinity
    while (n > 0) {
      const j = sites[n - 1]
      start = ((v - values[n - 1]) / (x - j) + x + j) * 0.5
      if (start > starts[n - 1]) break
      n--
    }
    sites[n] = x
    values[n] = v
    indices[n] = nearest[base + x * step]
    starts[n] = n ? start : -Infinity
    n++
  }
  if (!n) return
  let k = 0
  for (let x = 0; x < count; x++) {
    while (k + 1 < n && starts[k + 1] <= x) k++
    const d = x - sites[k]
    plane[base + x * step] = values[k] + d * d
    nearest[base + x * step] = indices[k]
  }
}

export function outlineAlpha(image: ImageData, radius: number, color: string, opacity: number) {
  const { width: w, height: h, data } = image
  const p = planes(w * h)
  if (nearest.length < w * h) nearest = new Uint32Array(p.length)
  const edge = Math.max(w, h)
  if (sites.length < edge) {
    indices = new Uint32Array(edge)
    sites = new Int32Array(edge)
    starts = new Float32Array(edge)
    values = new Float32Array(edge)
  }
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3]
    // A near-transparent pixel from resampling must not turn into an
    // opaque island. Retain fractional coverage on true silhouette edges.
    p[i] = a < 32 ? far : (1 - a / 255) ** 2
    nearest[i] = i
  }
  for (let y = 0; y < h; y++) distanceLine(y * w, 1, w)
  for (let x = 0; x < w; x++) distanceLine(x, w, h)
  const reach = radius + 0.5
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3]
    if (p[i] >= reach * reach) {
      p[i] = 0
      continue
    }
    const k = nearest[i]
    let gain = data[k * 4 + 3]
    const d = Math.sqrt(p[i])
    // Dilation should follow the full edge profile. Using just the first
    // nonzero sample makes a feathered keyline fainter as print DPI rises.
    // Follow the nearest silhouette normal, never beyond the stroke radius.
    // Stationary translucent islands keep their actual interior alpha.
    if (gain < 255 && i !== k && d < radius) {
      const x = i % w,
        y = Math.floor(i / w),
        dx = ((k % w) - x) / d,
        dy = (Math.floor(k / w) - y) / d
      for (let j = 1; j <= 6 && gain < 255; j++) {
        const r = d + ((radius - d) * j) / 6
        const u = Math.round(x + dx * r),
          v = Math.round(y + dy * r)
        if (u < 0 || u >= w || v < 0 || v >= h) break
        const alpha = data[4 * (u + v * w) + 3]
        if (alpha < 32) break
        gain = Math.max(gain, alpha)
      }
    }
    const dilation = gain * Math.min(1, reach - d)
    p[i] = a === 255 ? dilation : Math.max(0, ((dilation - a) * 255) / (255 - a))
  }
  paintAlpha(data, color, opacity)
}
