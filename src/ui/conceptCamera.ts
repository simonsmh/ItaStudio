import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { clamp, printRatios, type Face } from '../studio/types'
import { viewport } from './session'

type Point = { x: number; y: number }
type Transform = Point & { zoom: number }
export interface Frame {
  width: number
  height: number
}
const centered: Transform = { x: 0, y: 0, zoom: 1 }
const defaultFrame = { width: 720, height: 400 }

export function fitFace(frame: Frame, face: Face) {
  const ratio = printRatios[face]
  const width = Math.max(1, Math.min(frame.width - 28, (frame.height - 32) * ratio))
  return { width, height: width / ratio }
}
export function constrain(frame: Frame, face: Face, transform: Transform): Transform {
  const fit = fitFace(frame, face)
  const zoom = clamp(transform.zoom, 1, 6)
  const x = Math.max(0, (fit.width * zoom - frame.width) / 2 + 14)
  const y = Math.max(0, (fit.height * zoom - frame.height) / 2 + 16)
  return { x: clamp(transform.x, -x, x), y: clamp(transform.y, -y, y), zoom }
}
export function magnify(
  frame: Frame,
  face: Face,
  current: Transform,
  factor: number,
  anchor: Point = { x: 0, y: 0 },
): Transform {
  const zoom = clamp(current.zoom * factor, 1, 6)
  return constrain(frame, face, {
    x: anchor.x + ((current.x - anchor.x) * zoom) / current.zoom,
    y: anchor.y + ((current.y - anchor.y) * zoom) / current.zoom,
    zoom,
  })
}
function pair(points: Map<number, Point>) {
  const [a, b] = Array.from(points.values())
  return {
    x: (a.x + b.x) * 0.5,
    y: (a.y + b.y) * 0.5,
    distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
  }
}

export function fitConceptCamera() {
  document.querySelector('.render-canvas')?.dispatchEvent(new Event('fitcamera'))
}

/** The native modal makes the underlying editor inert. This surface permits
 * camera motion only, without selecting a decal or starting a history edit. */
export function useConceptCamera(proof: boolean, face: Face, onOrbit: () => void) {
  const container = useRef<HTMLDivElement>(null)
  const [frame, resize] = useState(defaultFrame)
  const [transform, set] = useState(centered)
  const pointers = useRef(new Map<number, Point>())
  useLayoutEffect(() => {
    const target = container.current!
    const measure = () => {
      const { width, height } = target.getBoundingClientRect()
      if (width < 1 || height < 1) return
      resize((box) => (box.width === width && box.height === height ? box : { width, height }))
      fitConceptCamera()
    }
    const observer = new ResizeObserver(measure)
    observer.observe(target)
    measure()
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    pointers.current.clear()
    set(centered)
  }, [proof, face])
  useLayoutEffect(() => set((t) => constrain(frame, face, t)), [frame, face])
  const zoom = (factor: number, anchor?: Point) => {
    if (proof) {
      const local = anchor ? { x: anchor.x - frame.width / 2, y: anchor.y - frame.height / 2 } : undefined
      set((t) => magnify(frame, face, t, factor, local))
    } else {
      const stage = viewport.stage
      const box = container.current?.getBoundingClientRect()
      if (stage && box)
        stage.zoom(
          stage.cameraState.zoom * factor,
          anchor && box.left + anchor.x,
          anchor && box.top + anchor.y,
        )
    }
  }
  useEffect(() => {
    const el = container.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? frame.height : 1
      zoom(Math.exp(-clamp(e.deltaY * unit, -240, 240) * 0.0027), {
        x: e.clientX - box.left,
        y: e.clientY - box.top,
      })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [proof, face, frame])
  const release = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    if (!proof && !pointers.current.size) viewport.stage?.invalidate()
  }
  const controls = {
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as Element).closest('input, button, [role=slider]') || pointers.current.size >= 2)
        return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (!proof) viewport.stage?.stop()
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const points = pointers.current
      const old = points.get(e.pointerId)
      if (!old) return
      const before = points.size === 2 ? pair(points) : undefined
      points.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const stage = viewport.stage
      const after = before ? pair(points) : undefined
      const dx = after && before ? after.x - before.x : e.clientX - old.x
      const dy = after && before ? after.y - before.y : e.clientY - old.y
      if (before && after) {
        const box = e.currentTarget.getBoundingClientRect()
        zoom(after.distance / before.distance, { x: before.x - box.left, y: before.y - box.top })
      }
      if (proof) set((t) => constrain(frame, face, { ...t, x: t.x + dx, y: t.y + dy }))
      else if (stage) {
        stage.perf.input('camera', e.timeStamp)
        const state = stage.cameraState
        if (before || e.shiftKey || e.buttons > 1) {
          stage.setCamera(
            { panX: state.panX + dx / frame.width, panY: state.panY + dy / frame.height },
            true,
          )
        } else {
          const scale = 3.8 / Math.min(frame.width, Math.max(440, frame.height * 1.22))
          stage.setCamera(
            { angle: state.angle + dx * scale, pitch: state.pitch + dy * scale * 0.66, view: 'free' },
            true,
          )
          onOrbit()
        }
      }
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  }
  const { x, y, zoom: scale } = transform
  return {
    container,
    controls,
    zoom,
    reset: () => set(centered),
    style: {
      ...fitFace(frame, face),
      transform: `translate(-50%, -50%) translate(${x}px,${y}px) scale(${scale})`,
    },
  }
}
