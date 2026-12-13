import { clamp, type Face, type Project, type SurfacePoint, type Zone } from './types'

export const zonesOn = (p: Pick<Project, 'carId' | 'zones'>, face?: Face) =>
  p.zones?.filter((z) => z.carId === p.carId && (!face || z.face === face)) ?? []

export function encloses(z: Zone, x: number, y: number) {
  const u = (2 * (x - z.x)) / z.width,
    v = (2 * (y - z.y)) / z.height
  return z.shape === 'ellipse' ? u * u + v * v <= 1 : Math.abs(u) <= 1 && Math.abs(v) <= 1
}
export function protectedAt(p: Project, pt: SurfacePoint) {
  return p.zones?.some((z) => z.carId === p.carId && z.face === pt.face && encloses(z, pt.x, pt.y)) || false
}
export function boundZone(z: Zone) {
  const width = clamp(z.width, 0.001, 1)
  const height = clamp(z.height, 0.001, 1)
  return {
    ...z,
    width,
    height,
    x: clamp(z.x, width / 2, 1 - width / 2),
    y: clamp(z.y, height / 2, 1 - height / 2),
  }
}
export function validZone(z: Zone) {
  const eps = 1e-7
  return (
    z.x - z.width / 2 >= -eps &&
    z.y - z.height / 2 >= -eps &&
    z.x + z.width / 2 <= 1 + eps &&
    z.y + z.height / 2 <= 1 + eps
  )
}
export function maskZones(
  ctx: CanvasRenderingContext2D,
  p: Project,
  face: Face,
  frame: { width: number; height: number } = ctx.canvas,
) {
  const list = zonesOn(p, face)
  if (!list.length) return
  const { width: w, height: h } = frame
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = 'black'
  for (const z of list) {
    if (z.shape === 'ellipse') {
      ctx.beginPath()
      ctx.ellipse(w * z.x, h * z.y, w * z.width * 0.5, h * z.height * 0.5, 0, 0, Math.PI * 2)
      ctx.fill()
    } else ctx.fillRect(w * (z.x - z.width * 0.5), h * (z.y - z.height * 0.5), w * z.width, h * z.height)
  }
  ctx.restore()
}
