import { z } from 'zod'

// A mask lives in the artwork's local, unflipped [0,1]². Stroke radii,
// feather, outline and shadow dimensions use the shorter side as their unit.
// Size changes, mirrored copies and a new print resolution all preserve it.
const unit = z.number().min(0).max(1)
const extent = z.number().min(0.005).max(2)
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/)
const angle = z.number().min(-360).max(360)
const point = z.strictObject({ x: unit, y: unit })

export const layerBlends = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'soft-light',
  'hard-light',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
] as const
export const maskShapes = ['ellipse', 'rectangle', 'diamond', 'polygon', 'fade', 'brush'] as const
export const maxMaskStrokes = 64
export const maxMaskPoints = 256
export const maxPolygonPoints = 48

const brushSchema = z.strictObject({
  mode: z.enum(['erase', 'restore']),
  radius: z.number().min(0.002).max(0.5),
  points: z.array(point).min(1).max(maxMaskPoints),
})
const maskSchema = z
  .strictObject({
    shape: z
      .enum(maskShapes)
      .describe(
        'Brush starts fully revealed. Polygon uses normalized points, fade uses a clockwise angle.',
      ),
    x: unit.optional(),
    y: unit.optional(),
    width: extent.optional(),
    height: extent.optional(),
    angle: angle.optional(),
    feather: z.number().min(0).max(0.15).optional(),
    invert: z.boolean().optional(),
    points: z.array(point).min(3).max(maxPolygonPoints).optional(),
    strokes: z.array(brushSchema).max(maxMaskStrokes).optional(),
  })
  .describe(
    'Normalized local coordinates before rotation or flips. Center defaults to (0.5,0.5), size to (1,1).',
  )
const offset = z.number().min(-0.5).max(0.5)
export const layerEffectsSchema = z
  .strictObject({
    blend: z
      .enum(layerBlends)
      .optional()
      .describe('Blend with ink on layers below this one on the same face.'),
    mask: maskSchema.optional(),
    gradient: z
      .strictObject({
        from: color,
        to: color,
        kind: z.enum(['linear', 'radial']).optional(),
        angle: angle.optional(),
        opacity: unit.optional(),
      })
      .optional(),
    outline: z
      .strictObject({
        color,
        width: z.number().min(0).max(0.1),
        opacity: unit.optional(),
      })
      .optional(),
    shadow: z
      .strictObject({
        color,
        x: offset,
        y: offset,
        blur: z.number().min(0).max(0.15),
        opacity: unit.optional(),
      })
      .optional(),
  })
  .describe(
    'Layer-local effects. Stroke radius, outline width, shadow offsets, blur and feather are fractions of the shorter edge. Angles are clockwise degrees. Use {} to reset.',
  )
export type LayerEffects = z.infer<typeof layerEffectsSchema>
export type LayerMask = z.infer<typeof maskSchema>
export type MaskStroke = z.infer<typeof brushSchema>
export type MaskPoint = z.infer<typeof point>
export type MaskShape = LayerMask['shape']
export type LayerBlend = (typeof layerBlends)[number]

export const polygonDefault: MaskPoint[] = [
  { x: 0.08, y: 0.05 },
  { x: 0.94, y: 0.05 },
  { x: 0.94, y: 0.72 },
  { x: 0.67, y: 0.95 },
  { x: 0.08, y: 0.95 },
]

export function hasLayerEffects(fx?: LayerEffects) {
  return (
    !!fx &&
    !!(
      (fx.blend && fx.blend !== 'normal') ||
      fx.mask ||
      (fx.gradient && fx.gradient.opacity !== 0) ||
      (fx.shadow && fx.shadow.opacity !== 0) ||
      (fx.outline?.width && fx.outline.opacity !== 0)
    )
  )
}

export function maskBox(mask: LayerMask) {
  return {
    x: mask.x ?? 0.5,
    y: mask.y ?? 0.5,
    width: mask.width ?? 1,
    height: mask.height ?? 1,
  }
}

// Derive the physical stops from the projection of the layer's corners.
// Diagonal fades reach the requested end color, including on narrow decals.
export function gradientAxis(
  w: number,
  h: number,
  degrees: number,
  box = { x: 0.5, y: 0.5, width: 1, height: 1 },
) {
  const a = (degrees * Math.PI) / 180
  const u = Math.cos(a),
    v = Math.sin(a)
  const r = 0.5 * (Math.abs(u) * w * box.width + Math.abs(v) * h * box.height)
  return [box.x * w - r * u, box.y * h - r * v, box.x * w + r * u, box.y * h + r * v] as const
}
