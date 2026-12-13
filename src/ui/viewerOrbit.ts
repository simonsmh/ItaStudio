import type { Stage } from '../engine/stage'
import { clamp } from '../studio/types'
// A detached viewer has no reference to the editor, gesture transactions,
// clipboard, shortcuts, asset drops or local storage.
export function viewerOrbit(stage: Stage, reset: () => void) {
  const el = stage.canvas
  const points = new Map<number, { x: number; y: number }>()
  let pan = false
  const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
  const down = (e: PointerEvent) => {
    if ((!e.isPrimary && e.pointerType === 'mouse') || e.button > 2) return
    if (points.size === 0) pan = !!e.button || e.shiftKey
    el.focus({ preventScroll: true })
    el.setPointerCapture(e.pointerId)
    points.set(e.pointerId, point(e))
    stage.stop()
  }
  const up = (e: PointerEvent) => {
    points.delete(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const last = points.get(e.pointerId)
    if (!last) return
    const next = point(e),
      dx = next.x - last.x,
      dy = next.y - last.y
    points.set(e.pointerId, next)
    if (points.size > 2) return
    const c = stage.cameraState,
      w = Math.max(1, el.clientWidth),
      h = Math.max(1, el.clientHeight)
    if (points.size === 2) {
      const other = [...points].find(([id]) => id !== e.pointerId)![1]
      const factor = (p: typeof next) => Math.max(3, Math.hypot(p.x - other.x, p.y - other.y))
      const scale = factor(next) / factor(last)
      const r = el.getBoundingClientRect()
      const ox = (last.x + other.x - r.left * 2) / (2 * w) - 0.5,
        oy = (last.y + other.y - r.top * 2) / (2 * h) - 0.5
      const ratio = clamp(c.zoom * scale, 0.42, 5) / c.zoom
      stage.setCamera(
        {
          zoom: c.zoom * ratio,
          panX: ox + (c.panX - ox) * ratio + (0.5 * dx) / w,
          panY: oy + (c.panY - oy) * ratio + (0.5 * dy) / h,
        },
        true,
      )
    } else if (pan) stage.setCamera({ panX: c.panX + dx / w, panY: c.panY + dy / h }, true)
    else {
      const scale = 3.8 / Math.min(w, Math.max(560, h * 1.18))
      stage.setCamera(
        { view: 'free', angle: c.angle + dx * scale, pitch: c.pitch + dy * scale * 0.66 },
        true,
      )
    }
  }
  const wheel = (e: WheelEvent) => {
    e.preventDefault()
    stage.stop()
    const offset = clamp(e.deltaY * (e.deltaMode === 1 ? 15 : 1), -250, 250)
    stage.zoom(stage.cameraState.zoom * Math.exp(-offset * 0.00134), e.clientX, e.clientY)
  }
  const key = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
    const c = stage.cameraState
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '0', '+', '=', '-', 'Home'].includes(e.key))
      return
    e.preventDefault()
    stage.stop()
    if (e.key === '0' || e.key === 'Home') reset()
    else if (['+', '=', '-'].includes(e.key)) stage.zoom(c.zoom * (e.key === '-' ? 1 / 1.2 : 1.2))
    else
      stage.setCamera(
        {
          view: 'free',
          angle: c.angle + (e.key === 'ArrowLeft' ? -0.18 : e.key === 'ArrowRight' ? 0.18 : 0),
          pitch: c.pitch + (e.key === 'ArrowUp' ? 0.11 : e.key === 'ArrowDown' ? -0.11 : 0),
        },
        true,
      )
  }
  const menu = (e: MouseEvent) => e.preventDefault()
  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  el.addEventListener('lostpointercapture', up)
  el.addEventListener('wheel', wheel, { passive: false })
  el.addEventListener('keydown', key)
  el.addEventListener('dblclick', reset)
  el.addEventListener('contextmenu', menu)
  return () => {
    points.clear()
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
    el.removeEventListener('lostpointercapture', up)
    el.removeEventListener('wheel', wheel)
    el.removeEventListener('keydown', key)
    el.removeEventListener('dblclick', reset)
    el.removeEventListener('contextmenu', menu)
  }
}
