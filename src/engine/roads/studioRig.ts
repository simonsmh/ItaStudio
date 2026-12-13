// This file is shared by the controls, WebGL and the software rasterizer.
// Keep it independent of Three so it is safe to import before a renderer exists.
export const studioStyles = ['neutral', 'pearl', 'noir', 'split'] as const
export type StudioStyle = (typeof studioStyles)[number]

export type StudioRig = {
  preset: StudioStyle
  /** Diffusion panel span, from a strip light to a large silk. */
  width: number
  /** Degrees about +Y. Zero is on the left of the car (+Z). */
  angle: number
  /** White reflector on the far side of the vehicle. */
  fill: number
  /** 0 is dry matte, 1 is a polished floor. */
  floor: number
}

export const studioPresets: Readonly<Record<StudioStyle, Readonly<StudioRig>>> = {
  neutral: { preset: 'neutral', width: 0.67, angle: -32, fill: 0.63, floor: 0.39 },
  pearl: { preset: 'pearl', width: 0.96, angle: -18, fill: 0.88, floor: 0.24 },
  noir: { preset: 'noir', width: 0.24, angle: -56, fill: 0.23, floor: 0.81 },
  split: { preset: 'split', width: 0.46, angle: 35, fill: 0.49, floor: 0.64 },
}

export function resolveStudio(input?: Partial<StudioRig>): StudioRig {
  const base = studioPresets[studioStyles.find((id) => id === input?.preset) ?? 'neutral']
  const slider = (key: 'angle' | 'width' | 'fill' | 'floor', low = 0, high = 1) => {
    const value = input?.[key]
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.min(high, Math.max(low, value))
      : base[key]
  }
  return {
    preset: base.preset,
    width: slider('width'),
    angle: slider('angle', -180, 180),
    fill: slider('fill'),
    floor: slider('floor'),
  }
}

export function studioKey(input?: Partial<StudioRig>) {
  const r = resolveStudio(input)
  return [r.preset, r.width, r.angle, r.fill, r.floor].join('/')
}

type RGB = [number, number, number]
type Floor = { reflect: number; roughness: number; cove: RGB; base: RGB }

// Linear radiance before the film transform. The sweep starts exactly on
// 'cove', keeping the seam invisible even with a bright white backdrop.
const plaster: Record<StudioStyle, { cove: RGB; base: RGB }> = {
  neutral: { cove: [0.09286, 0.09951, 0.10848], base: [0.12195, 0.12883, 0.1434] },
  pearl: { cove: [0.414, 0.432, 0.459], base: [0.499, 0.516, 0.532] },
  noir: { cove: [0.0402, 0.0457, 0.0562], base: [0.0508, 0.057, 0.07] },
  split: { cove: [0.076, 0.0795, 0.113], base: [0.093, 0.097, 0.142] },
}

export function studioFloor(input?: Partial<StudioRig>, night = false): Floor {
  const { preset, floor: reflect } = resolveStudio(input)
  const color = plaster[preset]
  const dim = ([r, g, b]: RGB): RGB => (night ? [r * 0.51, g * 0.51, b * 0.53] : [r, g, b])
  const neutralNight = night && preset === 'neutral'
  return {
    reflect,
    roughness: 0.52 - 0.34 * reflect,
    cove: neutralNight ? [0.048, 0.0504, 0.0567] : dim(color.cove),
    base: neutralNight ? [0.06275, 0.06658, 0.07659] : dim(color.base),
  }
}
