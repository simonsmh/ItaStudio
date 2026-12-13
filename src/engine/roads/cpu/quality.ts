import type { Quality } from '../../../studio/graphics'
import { gradeFloats } from '../grading'

// Shared per-frame float block, documented in README.md.
export const gradeOffset = 1070
export const vehicleOffset = gradeOffset + gradeFloats
// Sixteen floats for the inverse body transform, four for the venue,
// and ten reserved for shutter projection.
export const frameFloats = vehicleOffset + 16 + 4 + 10
export const maxAdaptiveSide = 1120
export const batchPixels = 1_152_000
export const MiB = 1024 * 1024

// Avoid a second round of projection and synchronization for common 1080p
// moving views. Don't duplicate a full-size rigid-body depth cache here.
export function batchRowsFor(width: number, height: number, detailMotion: boolean, free: number) {
  if (detailMotion && width * height <= 2_097_152 && free >= 200 * MiB) return height
  return Math.min(height, Math.max(1, Math.floor(batchPixels / width)))
}

// Motion and settled views have different budgets. The adaptive row preserves
// the existing frame-time controller; the two detail modes deliberately allow
// supersampling on a 1x desktop display.
const budgets = {
  low: { moving: 448, still: 1280, dpr: 1, prints: 1536 },
  adaptive: { moving: maxAdaptiveSide, still: 1680, dpr: 1, prints: 2048 },
  high: { moving: 1280, still: 2048, dpr: 2, prints: 3072 },
  ultra: { moving: 1920, still: 2560, dpr: 2.5, prints: 4096 },
} as const

export function printWidth(quality: Quality) {
  return budgets[quality].prints
}

export function driveSide(quality: Quality, still: boolean, css: number, dpr: number, adaptive: number) {
  const profile = budgets[quality]
  const cap = still
    ? profile.still
    : quality === 'adaptive'
      ? Math.min(adaptive, maxAdaptiveSide)
      : profile.moving
  return Math.min(cap, Math.max(320, css * Math.max(profile.dpr, dpr)))
}

// Reserve space for the largest mirror, sun map and overlapping depth strips.
// Shared wasm memory tops out at 1 GiB. Keep headroom for a pending upload and
// use a smaller working set on low-memory phones.
export function memoryLimit(
  deviceGiB = (globalThis.navigator as (Navigator & { deviceMemory?: number }) | undefined)?.deviceMemory,
) {
  return (deviceGiB && deviceGiB <= 2 ? 384 : deviceGiB && deviceGiB < 4 ? 512 : 832) * MiB
}

export function mapLimit(
  images: ReadonlyArray<{ width: number; height: number } | null | undefined>,
  resident: number,
  requested: number,
  limit = memoryLimit(),
) {
  const available = Math.max(12 * MiB, limit - resident - 200 * MiB)
  const bytes = (edge: number) =>
    images.reduce((total, image) => {
      if (!image?.width || !image.height) return total
      const scale = Math.min(1, edge / Math.max(image.width, image.height))
      return (
        total +
        4 * Math.max(1, Math.round(image.width * scale)) * Math.max(1, Math.round(image.height * scale))
      )
    }, 0)
  let edge = requested
  for (const next of [6144, 4096, 3072, 2048, 1536, 1024, 768, 512]) {
    if (edge > next && bytes(edge) > available) edge = next
  }
  return edge
}

// Select the reflection and shadow targets independently of the display
// canvas. The pressure path only reduces secondary targets, not the livery.
export function lightingBudget(quality: Quality, sharp: boolean, free: number) {
  const high = quality === 'high',
    ultra = quality === 'ultra',
    low = quality === 'low'
  const pressure = free < 208 * MiB
  if (pressure)
    return {
      edge: sharp ? 176 : 64,
      scale: sharp ? 0.42 : 0.31,
      limit: sharp ? 896 : 448,
      shadow: sharp ? 384 : 176,
    }
  if (sharp)
    return {
      edge: ultra ? 352 : high ? 288 : low ? 176 : 240,
      scale: ultra ? 0.68 : high ? 0.62 : low ? 0.46 : 0.56,
      limit: ultra ? 1792 : high ? 1536 : low ? 1024 : 1536,
      shadow: ultra ? 768 : high ? 640 : low ? 384 : 512,
    }
  return {
    edge: ultra ? 176 : high ? 136 : low ? 64 : 76,
    scale: ultra ? 0.54 : high ? 0.46 : low ? 0.31 : 0.345,
    limit: ultra ? 1024 : high ? 704 : low ? 448 : 512,
    shadow: ultra ? 384 : high ? 288 : low ? 160 : 176,
  }
}
