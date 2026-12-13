import { z } from 'zod'

// Keep the dimensions exposed to the agent in sync with the export panel.
export const aspects = ['16:9', '3:2', '1:1', '4:5', '9:16'] as const
export const photoOptions = z.strictObject({
  action: z
    .enum(['check', 'download'])
    .describe(
      'check only calculates dimensions. download requests a local file using the current editor view.',
    ),
  longSide: z
    .number()
    .int()
    .min(320)
    .max(15360)
    .optional()
    .describe('Pixels on the long edge, default 3840. Above 8192 use PNG.'),
  aspect: z.enum(aspects).optional(),
  samples: z
    .union([z.literal(1), z.literal(4), z.literal(8)])
    .optional()
    .describe('Rotated subpixel samples per output pixel. Default 1, try 4 or 8 for print detail.'),
  format: z.enum(['png', 'jpeg']).optional(),
})

export function photoSize(longSide: number, aspect: string) {
  const [w, h] = aspect.split(':').map(Number)
  return {
    width: Math.round((longSide * w) / Math.max(w, h)),
    height: Math.round((longSide * h) / Math.max(w, h)),
  }
}

export function photoPlan(args: z.infer<typeof photoOptions>) {
  const { longSide = 3840, aspect = '16:9', samples = 1, format = 'png' } = args
  if (format === 'jpeg' && longSide > 8192) throw Error('超过 8192 像素的照片请选择 PNG')
  const { width, height } = photoSize(longSide, aspect)
  return {
    width,
    height,
    samples,
    format,
    filename:
      'ItaStudio-' + width + 'x' + height + '-' + samples + 'x.' + (format === 'jpeg' ? 'jpg' : 'png'),
  }
}
