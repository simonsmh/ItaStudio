import model from '../data/focal-contrast.json'
import type { SubjectBounds, SubjectPixels, FocusSuggestion } from './subject'

// Small local patch ranker. Nine ReLU units on a 5×5 grid of lightness,
// variation, two colour differences and opacity, plus 14 shape/contrast terms.
// Calibrated offline from reviewed built-in eye centres. No identity lookup,
// external model, network or estimated probabilities. Scores are comparable
// only between candidate patches in the current preview.
export function contrastPeak(
  p: SubjectPixels,
  bounds: SubjectBounds,
  solid: boolean,
): FocusSuggestion | undefined {
  const { weights, bias, out, base } = model
  let best = -Infinity,
    runner = -Infinity,
    px = 0,
    py = 0,
    size = 0
  candidates(p, bounds, (x, y, d, values) => {
    let score = base
    for (let k = 0; k < out.length; k++) {
      const w = weights[k]
      let sum = bias[k]
      for (let j = 0; j < values.length; j++) sum += w[j] * values[j]
      score += Math.max(0, sum) * out[k]
    }
    if (score <= runner) return
    const separate = (x - px) ** 2 + (y - py) ** 2 > (1.7 * Math.max(size, d)) ** 2
    if (score > best) {
      if (separate) runner = best
      best = score
      px = x
      py = y
      size = d
    } else if (separate) runner = score
  })
  // Opaque art has no useful silhouette prior. Abstain on low scores and
  // similar competing regions, including many two-character illustrations.
  const distinct = best >= (solid ? 5 : 3.2) && best - runner >= (solid ? 3 : 1.8)
  if (!distinct && (solid || best < 1.75 || best - runner < 2.4)) return
  if (p.data[4 * (py * p.width + px) + 3] < 128) return
  return {
    x: px / p.width,
    y: py / p.height,
    width: Math.min(0.92, Math.max(0.055, (4.4 * size) / p.width)),
    bounds,
    method: 'contrast',
    confidence: distinct ? 'distinct' : 'rough',
  }
}

// Contrast around a pair of darker patches, typically the lash line in
// illustrations. The returned point is a region to review, not a pair of eyes.
export function candidates(
  p: SubjectPixels,
  b: SubjectBounds,
  rank: (x: number, y: number, d: number, values: Float64Array) => void,
) {
  const { width: w, height: h, data } = p,
    stride = w + 1,
    n = (h + 1) * stride
  const luma = new Float64Array(n),
    square = new Float64Array(n),
    warmth = new Float64Array(n),
    red = new Float64Array(n),
    opacity = new Float64Array(n)
  for (let y = 0; y < h; y++) {
    let l = 0,
      q = 0,
      c = 0,
      a = 0,
      r = 0
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        j = (y + 1) * stride + x + 1,
        f = data[i + 3] / 255
      const v = (data[i] + data[i + 1] * 2 + data[i + 2]) * 0.25
      l += v * f
      q += v * v * f
      c += (data[i] - data[i + 2]) * f
      r += (data[i] - data[i + 1]) * f
      a += f
      luma[j] = luma[j - stride] + l
      square[j] = square[j - stride] + q
      warmth[j] = warmth[j - stride] + c
      red[j] = red[j - stride] + r
      opacity[j] = opacity[j - stride] + a
    }
  }
  const left = b.left * w,
    top = b.top * h,
    bw = (b.right - b.left) * w,
    bh = (b.bottom - b.top) * h
  const mean = (plane: Float64Array, x0: number, y0: number, x1: number, y1: number) =>
    (plane[x1 + stride * y1] -
      plane[x1 + stride * y0] -
      plane[x0 + stride * y1] +
      plane[x0 + stride * y0]) /
    ((x1 - x0) * (y1 - y0))
  const minSize = Math.max(4, Math.round(bh * 0.016))
  const maxSize = Math.min(bw * 0.33, bh * 0.31)
  const values = new Float64Array(139)
  for (let d = minSize; d <= maxSize; d = Math.ceil(d * 1.25)) {
    const outer = Math.max(Math.round(d * 0.82), Math.round(d * 0.72) + 1),
      half = Math.round(d * 0.53),
      inner = Math.round(d * 0.25)
    const above = Math.round(d * 0.25),
      below = Math.round(d * 0.12),
      chin = Math.round(d * 0.69)
    const step = Math.max(1, Math.round(d * 0.18))
    const maxY = Math.min(h - outer, top + bh * 0.65),
      maxX = Math.min(w - outer, left + bw * 0.96)
    const offsets = Array.from({ length: 6 }, (_, i) => Math.round((i - 2.5) * 0.48 * d))
    for (let y = Math.max(outer, Math.round(top + bh * 0.023)); y <= maxY; y += step) {
      const v = (y - top) / bh
      for (let x = Math.max(outer, Math.round(left + bw * 0.04)); x <= maxX; x += step) {
        const fill = mean(luma, x - half, y + below, x + half, y + chin)
        if (fill < 136) continue
        const l = mean(luma, x - outer, y - above, x - inner, y + below)
        const r = mean(luma, x + inner, y - above, x + outer, y + below)
        if (fill - Math.max(l, r) < 5) continue
        const centre = mean(luma, x - inner, y - above, x + inner, y + below)
        const surround = mean(opacity, x - outer, y - outer, x + outer, y + chin)
        if (surround < 0.945 || mean(opacity, x - half, y - above, x + half, y + chin) < 0.95) continue
        values[0] = Math.abs((x - left) / bw - 0.5)
        values[1] = v
        values[2] = Math.log(d / bh)
        values[3] = Math.abs(Math.log(d / (bh * 0.044)))
        values[4] = Math.max(0, v - (bw / bh < 0.75 ? 0.15 : 0.29))
        values[5] = surround
        values[6] = fill
        values[7] = Math.abs(l - r)
        values[8] = fill - (l + r) * 0.5
        values[9] = centre - (l + r) * 0.5
        values[10] = mean(warmth, x - half, y + below, x + half, y + chin)
        values[11] = mean(red, x - half, y + below, x + half, y + chin)
        values[12] = Math.abs(values[10] - 28)
        values[13] = Math.sqrt(
          Math.max(0, mean(square, x - half, y + below, x + half, y + chin) - fill * fill),
        )
        if (values[8] < 15 || values[9] < -20 || values[10] < 0 || values[12] > 54 || values[13] > 56)
          continue
        let k = 14
        for (let j = 0; j < 5; j++)
          for (let i = 0; i < 5; i++) {
            const a = Math.max(0, x + offsets[i]),
              u = Math.max(0, y + offsets[j]),
              c = Math.min(w, x + offsets[i + 1]),
              z = Math.min(h, y + offsets[j + 1])
            const l = mean(luma, a, u, c, z)
            values[k++] = l
            values[k++] = Math.sqrt(Math.max(0, mean(square, a, u, c, z) - l * l))
            values[k++] = mean(warmth, a, u, c, z)
            values[k++] = mean(red, a, u, c, z)
            values[k++] = mean(opacity, a, u, c, z)
          }
        rank(x, y, d, values)
      }
    }
  }
}
