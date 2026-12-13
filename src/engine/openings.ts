import type { Guide } from './guides'

type Box = { x0: number; x1: number; y0: number; y1: number }
const openings = new WeakMap<Guide, Box[]>()

// A handle may cover the eyes while leaving over 95% of the face paintable.
// Only consider enclosed negative islands in the measured door region. Exclude
// wheel arches, gaps connected to the window line, and isolated sampling noise.
export function trimOpenings(guide: Guide): Box[] {
  const cached = openings.get(guide)
  if (cached) return cached
  const boxes: Box[] = []
  openings.set(guide, boxes)
  const { w, h, data } = guide
  if (w / h !== 4) return boxes

  const left = Math.floor(w * 0.18),
    right = w - left
  const top = Math.floor(h * 0.06),
    bottom = Math.ceil(h * 0.7)
  const visited = new Uint8Array(w * h)
  const queue = new Uint32Array((right - left + 1) * (bottom - top + 1))
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const i = y * w + x
      if (data[i] || visited[i]) continue
      let x0 = x,
        x1 = x,
        y1 = y,
        length = 0
      const add = (j: number) => {
        if (!data[j] && !visited[j]) {
          visited[j] = 1
          queue[length++] = j
        }
      }
      add(i)
      for (let n = 0; n < length; n++) {
        const j = queue[n],
          u = j % w,
          v = Math.floor(j / w)
        x0 = Math.min(u, x0)
        x1 = Math.max(u, x1)
        y1 = Math.max(v, y1)
        if (u > left) add(j - 1)
        if (u < right) add(j + 1)
        if (v > top) add(j - w)
        if (v < bottom) add(j + w)
      }
      const dx = x1 + 1 - x0,
        dy = y1 + 1 - y
      if (x0 <= left || x1 >= right || y === top || y1 >= bottom) continue
      if (dx < 0.012 * w || dx > 0.08 * w || dy < 2 || dy > 0.11 * h) continue
      if (dx < dy * 1.45 || length < dx * dy * 0.16 || length < 0.00011 * w * h) continue
      boxes.push({ x0: x0 / w, x1: (x1 + 1) / w, y0: y / h, y1: (y1 + 1) / h })
    }
  }
  return boxes
}

// Keep manually excluded rectangles distinct from physical trim, which is
// inherited by the masked guide. Mirrored fitting must detect either flank.
export function inheritOpenings(copy: Guide, base: Guide, other?: Guide, mirror = false) {
  const original = trimOpenings(base)
  if (!other) return openings.set(copy, original)
  const reversed = trimOpenings(other).map(({ x0, x1, y0, y1 }) => ({ x0: 1 - x1, x1: 1 - x0, y0, y1 }))
  openings.set(copy, mirror ? original.concat(reversed) : reversed)
}

export function blocksFocus(guide: Guide | undefined, box: Box, portrait: boolean) {
  if (!guide || guide.w / guide.h !== 4) return false
  const holes = trimOpenings(guide)
  if (!holes.length) return false
  const cx = (box.x0 + box.x1) / 2,
    cy = (box.y0 + box.y1) / 2
  // Test the eye band for portraits and the readable interior for lettering.
  const dx = (box.x1 - box.x0) * (portrait ? 0.37 : 0.47)
  const dy = (box.y1 - box.y0) * (portrait ? 0.16 : 0.4) + 0.005
  for (const b of holes) {
    if (cx + dx > b.x0 && cx - dx < b.x1 && cy + dy > b.y0 && cy - dy < b.y1) return true
  }
  return false
}
