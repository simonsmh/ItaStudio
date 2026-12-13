import { Matrix4, PerspectiveCamera } from 'three'

export interface Tile {
  fullWidth: number
  fullHeight: number
  x: number
  y: number
  width: number
  height: number
  bleed: number
}

/** Fixed-size tiles let the same color and multisample buffers be reused for a whole print.
 * The two-pixel gutter leaves full 2x2 pixel quads for shader derivatives across seams. */
export function tilesFor(fullWidth: number, fullHeight: number, maxSize: number) {
  const bleed = 2
  const max = Math.floor((Math.min(2312, maxSize) - bleed * 2) / 2) * 2
  if (max <= 0) throw Error('图形设备的可用绘制区域不足')
  const step = (v: number) => 2 * Math.ceil(v / Math.ceil(v / max) / 2)
  const w = step(fullWidth),
    h = step(fullHeight)
  const out: Tile[] = []
  for (let y = 0; y < fullHeight; y += h) {
    for (let x = 0; x < fullWidth; x += w) {
      out.push({
        fullWidth,
        fullHeight,
        x: x - bleed,
        y: y - bleed,
        width: w + bleed * 2,
        height: h + bleed * 2,
        bleed,
      })
    }
  }
  return out
}

/** Crop the actual off-axis projection. setViewOffset would discard camera pan. */
export function cropCamera(camera: PerspectiveCamera, t: Tile) {
  const { x, y, width: w, height: h, fullWidth: W, fullHeight: H } = t
  const crop = new Matrix4().set(
    W / w,
    0,
    0,
    (W - w - 2 * x) / w,
    0,
    H / h,
    0,
    (2 * y + h - H) / h,
    0,
    0,
    1,
    0,
    0,
    0,
    0,
    1,
  )
  const local = camera.clone()
  local.projectionMatrix.premultiply(crop)
  local.projectionMatrixInverse.copy(local.projectionMatrix).invert()
  return local
}
