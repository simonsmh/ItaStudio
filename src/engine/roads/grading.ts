// Shared by photography controls, WebMCP, the WebGL film and the CPU rasterizer.
// A grade is a camera setting. It never changes paint, art, reflection probes or lighting.
export const filmLooks = ['neutral', 'chrome', 'tungsten', 'amber', 'pastel', 'noir'] as const
export type FilmLook = (typeof filmLooks)[number]
export const filmLabels: Record<FilmLook, string> = {
  neutral: '原色',
  chrome: '铬蓝',
  tungsten: '钨丝夜色',
  amber: '琥珀',
  pastel: '柔粉',
  noir: '银盐黑白',
}

export type Grade = {
  look: FilmLook
  /** Blend of the selected emulsion. Manual controls are independent. */
  strength: number
  /** Camera white balance in kelvins. A higher setting warms the photograph. */
  temperature: number
  /** Green (-1) to magenta (+1). */
  tint: number
  /** Extra scene-linear highlight roll-off. */
  shoulder: number
  vignette: number
  grain: number
}

export const defaultGrade: Readonly<Grade> = {
  look: 'neutral',
  strength: 1,
  temperature: 6500,
  tint: 0,
  shoulder: 0,
  vignette: 0,
  grain: 0,
}

export function resolveGrade(value?: Partial<Grade>): Grade {
  const slider = (key: Exclude<keyof Grade, 'look'>, low = 0, high = 1) => {
    const v = value?.[key]
    return typeof v === 'number' && Number.isFinite(v)
      ? Math.min(high, Math.max(low, v))
      : defaultGrade[key]
  }
  return {
    look: filmLooks.find((look) => look === value?.look) ?? defaultGrade.look,
    strength: slider('strength'),
    temperature: slider('temperature', 2500, 10000),
    tint: slider('tint', -1),
    shoulder: slider('shoulder'),
    vignette: slider('vignette'),
    grain: slider('grain'),
  }
}

type RGB = readonly [number, number, number]
const luma = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b

// Approximate the Planckian locus in CIE 1931 xy, normalize Y and convert XYZ to
// linear sRGB. The supported interval lies entirely in the upper two y branches.
function illuminant(kelvin: number): RGB {
  const t = 1000 / kelvin
  const x =
    kelvin <= 4000
      ? 0.17991 + t * (0.8776956 + t * (-0.2343589 - 0.2661239 * t))
      : 0.24039 + t * (0.2226347 + t * (2.1070379 - 3.0258469 * t))
  const y =
    kelvin <= 4000
      ? -0.16748867 + x * (2.09137015 + x * (-1.37418593 - 0.9549476 * x))
      : -0.37001483 + x * (3.75112997 + x * (-5.8733867 + 3.081758 * x))
  const X = x / y,
    Z = (1 - x - y) / y
  return [
    3.2404542 * X - 1.5371385 - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 + 0.041556 * Z,
    0.0556434 * X - 0.2040259 + 1.0572252 * Z,
  ]
}

const reference = illuminant(defaultGrade.temperature)
function balance(kelvin: number, tint: number): RGB {
  if (kelvin === defaultGrade.temperature && !tint) return [1, 1, 1]
  const lamp = illuminant(kelvin)
  // A partial correction keeps saturated LED signage and warm chrome highlights
  // usable at the limits of the dial. Preserve the luminance of a neutral card.
  const r = (reference[0] / lamp[0]) ** 0.63
  const g = (reference[1] / lamp[1]) ** 0.63 * 2 ** (-0.82 * tint)
  const b = (reference[2] / lamp[2]) ** 0.63
  const y = luma([r, g, b])
  return [r / y, g / y, b / y]
}

type Emulsion = {
  // Film black, midtone contrast, midtone lift, chroma gain.
  curve: readonly [number, number, number, number]
  shade: RGB
  light: RGB
  // A red filter for the silver print separates warm graphics from green foliage.
  red?: number
}
const emulsions: Record<Exclude<FilmLook, 'neutral'>, Emulsion> = {
  chrome: {
    curve: [0.009, 0.091, 0.004, 0.93],
    shade: [-0.048, -0.007, 0.091],
    light: [-0.057, 0.014, 0.052],
  },
  tungsten: {
    curve: [0.017, 0.051, 0.006, 1.07],
    shade: [-0.072, 0.042, 0.057],
    light: [0.129, 0.01, -0.086],
  },
  amber: {
    curve: [0.031, 0.044, 0.013, 0.88],
    shade: [0.081, 0.009, -0.031],
    light: [0.081, 0.013, -0.095],
  },
  pastel: {
    curve: [0.062, -0.026, 0.038, 0.73],
    shade: [0.066, -0.027, 0.058],
    light: [0.069, -0.007, -0.011],
  },
  noir: {
    curve: [0.012, 0.124, 0.008, 0],
    shade: [0, 0, 0],
    light: [0, 0, 0],
    red: 0.117,
  },
}

// Five vec4s, in the same order in gradeShader.ts and cpu/grading.h.
// 0: linear gains and shoulder, 1: curve, 2: shade RGB and stock amount,
// 3: highlight RGB and red filter, 4: vignette, grain, output and overall gates.
// Inactive blocks are all zero, including for a coloured stock at strength zero.
export const gradeFloats = 20
export function writeGrade(out: Float32Array, value?: Partial<Grade>, offset = 0) {
  if (!Number.isInteger(offset) || offset < 0 || out.length < offset + gradeFloats)
    throw new RangeError('Invalid film block')
  out.fill(0, offset, offset + gradeFloats)
  if (!value) return
  const g = resolveGrade(value)
  const pre = g.temperature !== defaultGrade.temperature || !!g.tint || !!g.shoulder
  const stock = g.look === 'neutral' ? undefined : emulsions[g.look]
  const post = (stock && g.strength) || g.vignette || g.grain
  if (!pre && !post) return
  if (pre) {
    out.set(balance(g.temperature, g.tint), offset)
    out[offset + 3] = 1.45 * g.shoulder
  }
  if (stock && g.strength) {
    const tone = (rgb: RGB, i: number) => {
      const y = luma(rgb)
      for (let channel = 0; channel < 3; channel++) out[offset + i + channel] = rgb[channel] - y
    }
    out.set(stock.curve, offset + 4)
    tone(stock.shade, 8)
    out[offset + 11] = g.strength
    tone(stock.light, 12)
    out[offset + 15] = stock.red ?? 0
  }
  out[offset + 16] = g.vignette * 0.38
  out[offset + 17] = g.grain * 0.058
  out[offset + 18] = +!!post
  out[offset + 19] = 1
}
