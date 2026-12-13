import { clamp, type Scheme, type Paint } from './types'

export function rgb(h: string) {
  const n = Number.parseInt(h.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const hex = (a: number[]) =>
  '#' +
  a
    .map((c) =>
      Math.round(clamp(c, 0, 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
export function toHsl(color: string) {
  const [r, g, b] = rgb(color).map((n) => n / 255),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min,
    light = (max + min) / 2
  if (!delta) return [0, 0, light]
  const hue = max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return [(hue * 60 + 360) % 360, delta / (1 - Math.abs(2 * light - 1)), light]
}
export function hsl(h: number, s: number, l: number) {
  h = ((h % 360) + 360) % 360
  const a = s * Math.min(l, 1 - l)
  return hex(
    [0, 8, 4].map((n) => {
      const k = (n + h / 30) % 12
      return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
    }),
  )
}
export const mix = (a: string, b: string, n: number) =>
  hex(rgb(a).map((x, i) => x * (1 - n) + rgb(b)[i] * n))
// Weighted median hue clusters. Ignore white margins, near-transparent pixels and line art.
export function extractColors(rgba: ArrayLike<number>) {
  const bins = Array.from({ length: 24 }, () => ({ weight: 0, r: 0, g: 0, b: 0 }))
  for (let i = 0; i < rgba.length; i += 4) {
    const [r, g, b, a] = [rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]]
    if (a < 100) continue
    const [h, s, l] = toHsl(hex([r, g, b]))
    if (l > 0.95 || l < 0.055 || s < 0.09) continue
    const weight = (a / 255) * (0.15 + s * s * 2) * (1 - Math.abs(l - 0.5))
    const entry = bins[Math.round(h / 15) % 24]
    entry.weight += weight
    entry.r += r * weight
    entry.g += g * weight
    entry.b += b * weight
  }
  const result: string[] = []
  for (const { weight, r, g, b } of bins.sort((a, b) => b.weight - a.weight)) {
    if (!weight) break
    const color = hex([r / weight, g / weight, b / weight])
    if (result.every((c) => rgb(c).reduce((v, q, i) => v + (q - rgb(color)[i]) ** 2, 0) > 40 ** 2))
      result.push(color)
    if (result.length === 5) break
  }
  return result.length ? result : ['#8994a3']
}
export function sample(img: CanvasImageSource) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, 96, 96)
  return extractColors(ctx.getImageData(0, 0, 96, 96).data)
}
export function recommendations(source: string, scheme: Scheme) {
  const [h, s] = toHsl(source)
  return [0, 1, 2].map((i): Pick<Paint, 'primary' | 'accent' | 'line' | 'base'> => {
    const near = scheme === 'analogous'
    const offset = near ? [32, -33, 18][i] : [180, 158, 199][i]
    return {
      base:
        i === 1 ? hsl(h + offset, 0.36, 0.105) : i === 2 ? hsl(h + offset, 0.62, 0.8) : hsl(h, 0.34, 0.973),
      primary: hsl(h, clamp(s * 1.38, 0.6, 0.95), [0.46, 0.55, 0.32][i]),
      accent: hsl(h + offset, near ? 0.7 : 0.92, [0.61, 0.64, 0.51][i]),
      line: near ? hsl(h - offset * 0.56, 0.58, 0.84) : hsl(h + offset + 20, 0.86, 0.78),
    }
  })
}

// Linear relative luminance avoids treating a saturated blue like a bright yellow.
const linear = Array.from({ length: 256 }, (_, i) => {
  const channel = i / 255
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
})
function luminance([r, g, b]: number[]) {
  return linear[r] * 0.2126 + linear[g] * 0.7152 + linear[b] * 0.0722
}
// Ratios refer to the unlit artwork underneath the lettering. They exclude
// decorative outlines, reflections, the camera and physical print conditions.
export function textContrast(color: string, opacity: number, samples: number[][]) {
  if (!samples.length || !/^#[0-9a-f]{6}$/i.test(color)) return
  const ink = rgb(color)
  const ratios = samples
    .map((pixel) => {
      const bg = luminance(pixel) + 0.05
      const fg = luminance(pixel.map((v, i) => Math.round(v * (1 - opacity) + ink[i] * opacity))) + 0.05
      return Math.max(fg, bg) / Math.min(fg, bg)
    })
    .sort((a, b) => a - b)
  const low = ratios.filter((r) => r < 3).length / ratios.length
  return {
    sampleCount: ratios.length,
    median: +ratios[Math.floor(ratios.length / 2)].toFixed(2),
    lowFraction: +low.toFixed(3),
    review: low > 0.2,
  }
}
export function labelContrast(paint: Paint, samples: number[][]) {
  const background = (samples.length ? samples : [rgb(paint.base)]).map(luminance)
  const dark = mix('#0e0b1d', paint.primary, 0.16)
  const inks = [dark, '#ffffff'].map((color) => {
    const a = luminance(rgb(color)) + 0.05
    const ratios = background.map((b) => Math.max(a, b + 0.05) / Math.min(a, b + 0.05))
    // Cap the score so a few extremely dark pixels cannot outweigh a pale panel.
    const score = ratios.reduce((s, r) => s + Math.min(r, 7), 0)
    const mixed = ratios.filter((v) => v < 3).length > ratios.length * 0.13
    return { color, score, mixed }
  })
  const useDark = inks[0].score > inks[1].score
  const { color, mixed } = inks[useDark ? 0 : 1]
  return { color, stroke: useDark ? '#ffffff' : dark, outline: mixed ? 7 : 2 }
}
