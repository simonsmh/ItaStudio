import { useLayoutEffect, useRef, useState } from 'react'
import { RotateCw, Maximize2 } from 'lucide-react'
import { Vector3 } from 'three'
import { carById } from '../data/library'
import { layerPoint, onBody } from '../engine/guides'
import { studio } from '../studio/store'
import { clamp, type Decal } from '../studio/types'
import { useStudio, viewport } from './session'

type Pt = { x: number; y: number }
type Quad = { corners: Pt[]; center: Pt; rotate: Pt; scale: Pt }
const normals = {
  left: [0, 0, 1],
  right: [0, 0, -1],
  hood: [-0.28, 0.96, 0],
  roof: [0, 1, 0],
  front: [-1, 0, 0],
  rear: [1, 0, 0],
}
function bounds(layer: Decal): Quad | null {
  const stage = viewport.stage
  if (!stage) return null
  const { camera, canvas } = stage
  const car = carById(studio.project)
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  const target = onBody(car, layer)
  const look = camera.position.clone().sub(target).normalize()
  if (look.dot(new Vector3(...normals[layer.face])) < 0.12) return null
  const screen = (u: number, v: number) => {
    const p = onBody(car, layerPoint(layer, u, v)).project(camera)
    return { x: width * (0.5 + 0.5 * p.x), y: height * (0.5 - 0.5 * p.y) }
  }
  const center = screen(0.5, 0.5)
  if (center.x < 0 || center.y < 0 || center.x > width || center.y > height) return null
  const corners = [screen(0, 0), screen(1, 0), screen(1, 1), screen(0, 1)]
  const handle = (i: number) => {
    const q = corners[i],
      dx = q.x - center.x,
      dy = q.y - center.y
    const s = Math.max(1, 32 / Math.max(1, Math.hypot(dx, dy)))
    return { x: clamp(center.x + dx * s, 16, width - 16), y: clamp(center.y + dy * s, 16, height - 16) }
  }
  const scale = handle(2),
    rotate = handle(1)
  if (Math.hypot(rotate.x - scale.x, rotate.y - scale.y) < 34) {
    rotate.y -= 19
    scale.y += 19
  }
  return { corners, center, rotate, scale }
}
function angle(x: number) {
  return ((((x + 540) % 360) + 360) % 360) - 180
}
function GripFrame({ layer }: { layer: Decal }) {
  const [quad, set] = useState<Quad | null>(null)
  const [value, tip] = useState('')
  const shape = useRef<SVGSVGElement>(null)
  const action = useRef<{
    mode: 'size' | 'spin'
    origin: Pt
    theta: number
    radius: number
    layer: Decal
  } | null>(null)
  useLayoutEffect(() => {
    const refresh = () => set(bounds(layer))
    const canvas = viewport.stage?.canvas
    refresh()
    canvas?.addEventListener('framepaint', refresh)
    return () => canvas?.removeEventListener('framepaint', refresh)
  }, [layer])
  useLayoutEffect(
    () => () => {
      if (action.current) studio.finish()
    },
    [],
  )
  if (!quad) return null
  const pos = (p: Pt) => ({ left: p.x, top: p.y })
  const start = (e: React.PointerEvent, mode: 'size' | 'spin') => {
    e.preventDefault()
    e.stopPropagation()
    const box = shape.current!.getBoundingClientRect()
    const origin = { x: quad.center.x + box.left, y: quad.center.y + box.top }
    const x = e.clientX - origin.x,
      y = e.clientY - origin.y
    e.currentTarget.setPointerCapture(e.pointerId)
    action.current = { mode, origin, layer, radius: Math.max(5, Math.hypot(x, y)), theta: Math.atan2(y, x) }
    studio.begin()
  }
  const move = (e: React.PointerEvent) => {
    const a = action.current
    if (!a) return
    const x = e.clientX - a.origin.x,
      y = e.clientY - a.origin.y
    if (a.mode === 'size') {
      const width = clamp((a.layer.width * Math.hypot(x, y)) / a.radius, 0.005, 3)
      studio.update(layer.id, { width })
      tip((width * 100).toFixed(1) + '%')
    } else {
      const d = a.layer.rotation + ((Math.atan2(y, x) - a.theta) * 180) / Math.PI
      const rotation = angle(e.shiftKey ? Math.round(d / 15) * 15 : Math.round(d * 10) / 10)
      studio.update(layer.id, { rotation })
      tip(rotation.toFixed(1) + '°')
    }
  }
  const end = () => {
    if (action.current) {
      studio.finish()
      action.current = null
      tip('')
    }
  }
  const points = quad.corners.map((c) => c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ')
  const key = (e: React.KeyboardEvent, mode: 'size' | 'spin') => {
    if (!['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    const d = (e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 1)
    studio.update(
      layer.id,
      mode === 'size' ? { width: layer.width + d * 0.005 } : { rotation: angle(layer.rotation + d) },
    )
  }
  return (
    <div className="handles" aria-label="车身图层变换">
      <svg ref={shape} aria-hidden="true" width="100%" height="100%">
        <polygon points={points} stroke="#1a093c80" strokeWidth="2.25" fill="none" />
        <polygon points={points} stroke="white" strokeWidth="1.2" strokeDasharray="5 3" fill="none" />
        {[quad.corners[0], quad.corners[3]].map((p, i) => (
          <circle key={i} r="3.75" cx={p.x} cy={p.y} fill="#fff" stroke="#8544f2" strokeWidth="1.6" />
        ))}
      </svg>
      <button
        className="handle spin-handle"
        aria-label="拖动旋转图层"
        title="拖动旋转，Shift 吸附 15°"
        style={pos(quad.rotate)}
        onPointerDown={(e) => start(e, 'spin')}
        onPointerMove={move}
        onLostPointerCapture={end}
        onPointerCancel={end}
        onKeyDown={(e) => key(e, 'spin')}
      >
        <RotateCw />
      </button>
      <button
        className="handle size-handle"
        aria-label="拖动缩放图层"
        title="拖动缩放"
        style={pos(quad.scale)}
        onPointerDown={(e) => start(e, 'size')}
        onPointerMove={move}
        onLostPointerCapture={end}
        onPointerCancel={end}
        onKeyDown={(e) => key(e, 'size')}
      >
        <Maximize2 />
      </button>
      {value && <output style={pos(quad.center)}>{value}</output>}
    </div>
  )
}
export function Gizmo() {
  const { preview, selection, dialog, panel } = useStudio()
  const layer = studio.selected
  if (
    preview ||
    !selection ||
    !layer ||
    !layer.visible ||
    layer.locked ||
    dialog ||
    ['scene', 'paint', 'vehicles'].includes(panel || '')
  )
    return null
  return <GripFrame key={layer.id} layer={layer} />
}
