// Stable project keys. The finish (gloss / satin / matte) is independent.
export const paintEffects = ['none', 'metallic', 'pearl', 'chameleon', 'carbon', 'orangePeel'] as const
export type PaintEffect = (typeof paintEffects)[number]

// Packed as one vec4 (effect ID, metal, polish, detail) and two linear RGB
// interference colours. Keep this block identical in WebGL and CPU frames.
const unit = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0)

export function setPaintEffect(
  block: Float32Array,
  effect: PaintEffect | undefined,
  { r, g, b }: { r: number; g: number; b: number },
  metal: number,
  polish: number,
) {
  block[0] = Math.max(0, paintEffects.indexOf(effect ?? 'none'))
  block[1] = unit(metal)
  block[2] = unit(polish)
  // block[3] belongs to the renderer. Orbiting and exporting can change
  // quality independently of paint changes.
  block.fill(0, 4)
  if (effect !== 'chameleon') return

  // Hue in sixths of a turn. Keep the chosen base on face, then rotate
  // through two related colours at increasingly oblique viewing angles.
  // Near neutral, fade to a violet / cyan pair instead of amplifying the
  // hue of a rounding error in a white, silver or black base.
  const peak = Math.max(r, g, b)
  const span = peak - Math.min(r, g, b)
  const hue = !span ? 0 : peak === r ? (g - b) / span : peak === g ? 2 + (b - r) / span : 4 + (r - g) / span
  const colour = unit(span / Math.max(0.045, peak * 0.34))
  const value = 0.29 + 0.49 * unit(peak)
  const channel = (h: number, neutral: number) => {
    const tint = 0.042 + 0.958 * unit(Math.abs(((h + 6) % 6) - 3) - 1)
    return value * (neutral + (tint - neutral) * colour)
  }
  const mid = hue + 0.92,
    edge = hue + 1.98
  block[4] = channel(mid, 0.54)
  block[5] = channel(mid + 4, 0.058)
  block[6] = channel(mid + 2, 1)
  block[7] = channel(edge, 0.024)
  block[8] = channel(edge + 4, 0.95)
  block[9] = channel(edge + 2, 0.72)
}
