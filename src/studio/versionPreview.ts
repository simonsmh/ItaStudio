import { renderPrint } from '../engine/print'
import { studio, type Poster } from './store'
import type { Project } from './types'
import type { VersionCapture, VersionCover } from './versionData'
import { versionVehicle } from './versions'

function scaled(src: CanvasImageSource, w: number, h: number, limit: number, quality: number) {
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, limit / Math.max(w, h))
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  try {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw Error()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height)
    const image = canvas.toDataURL('image/webp', quality)
    if (image.startsWith('data:image/webp;')) return image
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    canvas.width = canvas.height = 1
  }
}

export async function versionPictures(
  p: Project,
  frozen?: Poster,
): Promise<{ cover?: VersionCover; thumbnail?: string }> {
  try {
    const poster = frozen ?? studio.previewProvider?.(p)
    if (poster?.image.startsWith('data:image/webp;') && poster.image.length < 1_900_000) {
      const image = new Image()
      image.src = poster.image
      await image.decode()
      const { naturalWidth: w, naturalHeight: h } = image
      if (w && h)
        return {
          cover: { kind: 'camera', image: scaled(image, w, h, 976, 0.856) },
          thumbnail: scaled(image, w, h, 186, 0.74),
        }
    }
  } catch {
    /* An unavailable 3D renderer must never prevent a save. */
  }
  // A fresh flat proof is preferable to a stale frame from a previous car.
  // Never request remote assets or alter the stage just to make a thumbnail.
  if (typeof document !== 'undefined') {
    try {
      const face =
        p.layers.find((l) => l.visible && l.face === 'left')?.face ??
        p.layers.find((l) => l.visible)?.face ??
        'left'
      const canvas = renderPrint(p, face, face === 'roof' ? 482 : 936, true)
      try {
        return {
          cover: { kind: 'artwork', image: scaled(canvas, canvas.width, canvas.height, 936, 0.85) },
          thumbnail: scaled(canvas, canvas.width, canvas.height, 186, 0.74),
        }
      } finally {
        canvas.width = canvas.height = 1
      }
    } catch {
      /* Use the saved palette as a last-resort thumbnail. */
    }
  }
  return {}
}

export async function captureVersion(project = studio.project): Promise<VersionCapture> {
  const camera = studio.cameraProvider?.()
  return {
    project,
    camera: camera ? { ...camera } : undefined,
    vehicle: versionVehicle(project),
    ...(await versionPictures(project)),
  }
}
