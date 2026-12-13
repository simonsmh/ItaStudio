import marks from '../data/landmarks.json'
import { contrastPeak } from './focalContrast'
import type { Asset } from './types'

/** Normalized image coordinates. Excludes faint particles and stray pixels, not a cutting path. */
export type SubjectBounds = { left: number; top: number; right: number; bottom: number }
export type SubjectPixels = { width: number; height: number; data: Uint8Array | Uint8ClampedArray }
export type FocusSuggestion = {
  x: number
  y: number
  width: number
  bounds: SubjectBounds
  method: 'contrast' | 'upper-body' | 'silhouette'
  confidence: 'distinct' | 'rough'
}

// One record per original file, in 1/10,000ths of its width or height.
// [left, top, right, bottom, ...zero, one or two visible eye centres as (x, y)].
// Short records also cover helmets, opaque visors and mechanical designs.
// The source's own eye data always wins. User marks are applied later by assetById.
const records: Record<string, number[]> = marks
function record(id: string) {
  return Object.hasOwn(records, id) ? records[id] : undefined
}
export function subjectBounds({ id }: Pick<Asset, 'id'>): SubjectBounds | undefined {
  const row = record(id)
  return row
    ? { left: row[0] / 10000, top: row[1] / 10000, right: row[2] / 10000, bottom: row[3] / 10000 }
    : undefined
}

// A handful of legacy crops centred on the collar, an accessory, or the midpoint
// of the entire canvas. Single-eye portraits keep their face-centre anchor unless
// an individual correction was reviewed here.
const corrected: Record<string, number[]> = {
  yinlin: [0.35, 0.465, 0.65],
  kafka: [0.42, 0.465, 0.65],
  exusiai: [0.354, 0.141, 0.46],
  endmin: [0.51, 0.331, 0.24],
  'kafka-full': [0.496, 0.318, 0.12],
  'lily-splash': [0.52, 0.325, 0.137],
}
export function withLandmarks<T extends Pick<Asset, 'id' | 'focus' | 'eyes' | 'width' | 'height'>>(
  source: T,
): T {
  const row = record(source.id)
  if (!row || source.eyes || !source.focus) return source
  let focus = source.focus
  const eyes: number[][] = []
  for (let i = 4; i < row.length; i += 2) eyes.push([row[i] / 10000, row[i + 1] / 10000])
  if (Object.hasOwn(corrected, source.id)) focus = corrected[source.id]
  else if (eyes.length === 2) {
    const x = (eyes[0][0] + eyes[1][0]) / 2,
      y = (eyes[0][1] + eyes[1][1]) / 2
    // Keep a good existing anchor stable. Measure error in source pixels,
    // especially on tall full-body cutouts where x/y ratios differ greatly.
    if (
      Math.hypot((x - focus[0]) * source.width, (y - focus[1]) * source.height) >
      Math.max(1, focus[2] * source.width * 0.025)
    ) {
      focus = [x, y, focus[2]]
    }
  }
  if (eyes.length) return { ...source, focus, eyes }
  return focus === source.focus ? source : { ...source, focus }
}

// 0.4% alpha² mass at each edge trims isolated flecks without finding a
// spurious outline around a broad, nearly transparent lighting effect.
function trim(hist: Float64Array, weight: number) {
  const limit = weight * 0.004
  let lo = 0,
    hi = hist.length - 1,
    s = 0
  while (lo < hi && s + hist[lo] <= limit) s += hist[lo++]
  s = 0
  while (hi > lo && s + hist[hi] <= limit) s += hist[hi--]
  return [lo / hist.length, (hi + 1) / hist.length]
}
export function visibleBounds({ width, height, data }: SubjectPixels): SubjectBounds | undefined {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 16384 ||
    height > 16384 ||
    data.length !== 4 * width * height
  )
    return
  const cols = new Float64Array(width),
    rows = new Float64Array(height)
  let mass = 0
  for (let y = 0, p = 3; y < height; y++)
    for (let x = 0; x < width; x++, p += 4) {
      const opacity = data[p]
      if (opacity < 24) continue
      const w = opacity * opacity
      cols[x] += w
      rows[y] += w
      mass += w
    }
  if (!mass) return
  const [left, right] = trim(cols, mass)
  const [top, bottom] = trim(rows, mass)
  return { left, top, right, bottom }
}

const limit = 256
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))

// A two-click correction is one existing Focus record. Keep the eye-line midpoint
// fixed and measure the span in *physical pixels*; display coordinates alone
// would distort the width on a tilted portrait or a tall canvas.
export function focusFromEyes(
  first: { x: number; y: number },
  second: { x: number; y: number },
  aspect: number,
) {
  if (
    !Number.isFinite(aspect) ||
    aspect <= 0 ||
    ![first.x, first.y, second.x, second.y].every((t) => t >= 0 && t <= 1)
  )
    return
  const span = Math.hypot(second.x - first.x, (second.y - first.y) / aspect)
  if (span < 0.002) return
  return { x: (first.x + second.x) * 0.5, y: (first.y + second.y) * 0.5, width: clamp(span * 3.8, 0.02, 1) }
}

/** Local, advisory only. Pass a downsampled RGBA preview, at most 256×256. */
export function suggestFocus(p: SubjectPixels): FocusSuggestion | undefined {
  const { width: w, height: h, data } = p
  if (w > limit || h > limit || w < 8 || h < 8) return
  const bounds = visibleBounds(p)
  if (!bounds) return
  const b = bounds,
    bw = (b.right - b.left) * w,
    bh = (b.bottom - b.top) * h
  if (bw < 7 || bh < 7) return
  let visible = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] >= 128) visible++
  if (visible < 60) return
  const solid = visible > w * h * 0.94
  const peak = contrastPeak(p, b, solid)
  if (peak) return peak
  if (solid) return

  // No credible contrast peak. Use only the opaque silhouette. For upright
  // cutouts sample the upper part of the body. Near-square icons and landscape
  // art use the actual centre of mass, not the centre of the file.
  const upright = bw < bh * 0.78
  const top = Math.floor(b.top * h),
    bottom = Math.ceil(b.bottom * h)
  const left = Math.floor(b.left * w),
    right = Math.ceil(b.right * w)
  const xWeights = new Float64Array(w),
    yWeights = new Float64Array(h)
  let mass = 0
  for (let y = top; y < bottom; y++) {
    const fy = upright ? Math.max(0, 1 - Math.abs((y - top) / bh - 0.14) / 0.128) : 1
    if (fy <= 0) continue
    for (let x = left; x < right; x++) {
      const a = data[(y * w + x) * 4 + 3]
      if (a < 128) continue
      const weight = a * a * fy
      xWeights[x] += weight
      yWeights[y] += weight
      mass += weight
    }
  }
  if (!mass) return
  function median(hist: Float64Array) {
    let remaining = mass * 0.5
    for (let i = 0; i < hist.length; i++) if ((remaining -= hist[i]) <= 0) return i
    return hist.length - 1
  }
  const x = median(xWeights),
    y = median(yWeights)
  if (data[(y * w + x) * 4 + 3] < 128) return
  return {
    x: (x + 0.5) / w,
    y: (y + 0.5) / h,
    width: clamp((upright ? 0.24 * bh : 0.46 * bw) / w, 0.04, 0.95),
    method: upright ? 'upper-body' : 'silhouette',
    confidence: 'rough',
    bounds,
  }
}

// The imported thumbnail is already local and stripped of metadata. Never draw
// an arbitrary source URL and never persist a suggestion until accepted.
export async function suggestAssetFocus(
  asset: Pick<Asset, 'type' | 'thumb'>,
): Promise<FocusSuggestion | undefined> {
  if (
    asset.type !== 'custom' ||
    !/^data:image\/(?:png|jpeg|webp|avif);base64,/.test(asset.thumb) ||
    typeof document === 'undefined'
  )
    return
  try {
    const img = new Image()
    img.src = asset.thumb
    await img.decode()
    const scale = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return suggestFocus(ctx.getImageData(0, 0, canvas.width, canvas.height))
  } catch {
    return
  }
}
