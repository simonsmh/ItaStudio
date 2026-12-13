import { t as tr } from '../i18n'
import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Copy, RotateCw, Maximize2, Trash2 } from 'lucide-react'
import { Vector3 } from 'three'
import { carById } from '../data/library'
import { layerPoint, onBody } from '../engine/guides'
import { studio } from '../studio/store'
import { clamp, type Decal } from '../studio/types'
import { focusBox, pivotTransform } from '../studio/layout'
import { safe, useStudio, viewport } from './session'
import { arrangeHandles, screenOrder, type Point as Pt } from './handles'
import { LayerTransform, selectedLayers, selectionFrame } from './transform'

type Quad = { corners: Pt[]; center: Pt; handles: Pt[]; order: number[] }
const normals = {
  left: [0, 0, 1],
  right: [0, 0, -1],
  hood: [-0.28, 0.96, 0],
  roof: [0, 1, 0],
  front: [-1, 0, 0],
  rear: [1, 0, 0],
}
function bounds(layer: Decal, fixedOrder?: number[]): Quad | null {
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
  const raw = [screen(0, 0), screen(1, 0), screen(1, 1), screen(0, 1)]
  const order = fixedOrder ?? screenOrder(raw)
  const corners = order.map((index) => raw[index])
  const handles = arrangeHandles(corners, center, stage.editBounds)
  return handles ? { corners, center, handles, order } : null
}
function angle(x: number) {
  return ((((x + 540) % 360) + 360) % 360) - 180
}
function GripFrame({ layer, notice }: { layer: Decal; notice?: number }) {
  const batch = studio.selectedIds.length > 1
  const pivot = batch ? undefined : studio.focusAnchor(layer)
  const [quad, set] = useState<Quad | null>(null)
  const [value, tip] = useState('')
  const shape = useRef<SVGSVGElement>(null)
  const action = useRef<{
    mode: 'size' | 'spin'
    origin: Pt
    theta: number
    radius: number
    layer: Decal
    pointerId: number
    order: number[]
    transform: LayerTransform
    x: number
    y: number
  } | null>(null)
  useLayoutEffect(() => {
    const refresh = () => {
      const draft = viewport.stage?.transient
      const group = viewport.stage?.transients
      const actual = draft?.id === layer.id ? (group ? selectionFrame(group, draft) : draft) : layer
      const next = bounds(pivot ? focusBox(pivot, actual) : actual, action.current?.order)
      if (next || !action.current) set(next)
    }
    const canvas = viewport.stage?.canvas
    refresh()
    const onPaint = () => {
      // Moving previews stay batched. On a settled camera frame the handles
      // must move with the canvas, even when a GPU stalls the following RAF.
      if (viewport.stage?.interactive) refresh()
      else flushSync(refresh)
    }
    canvas?.addEventListener('framepaint', onPaint)
    return () => canvas?.removeEventListener('framepaint', onPaint)
  }, [layer, pivot])
  useLayoutEffect(() => {
    if (notice === undefined || !quad || !shape.current || viewport.stage?.interactive) return
    const toast = document.querySelector<HTMLElement>('.app .toast')
    if (!toast) return
    // A status message should yield to the handles, never move them. Offset
    // from the untransformed toast box so repeated paints cannot accumulate.
    const { left, top } = shape.current.getBoundingClientRect()
    const half = toast.offsetWidth / 2
    const nearby = quad.handles
      .filter((p) => Math.abs(p.x + left - toast.offsetLeft) < half + 26)
      .map((p) => p.y + top)
    const origin = toast.offsetTop
    const height = toast.offsetHeight
    const lower = origin > window.innerHeight / 2
    let y = origin
    for (const cy of nearby.sort((a, b) => (lower ? b - a : a - b))) {
      if (cy > y - 26 && cy < y + height + 26) y = lower ? cy - 26 - height : cy + 26
    }
    if (y === origin) return
    toast.style.translate = '0 ' + Math.round(y - origin) + 'px'
    return () => {
      toast.style.translate = ''
    }
  }, [notice, quad])
  const end = (cancel = false) => {
    const a = action.current
    if (!a) return
    action.current = null
    a.transform.finish(cancel)
    tip('')
  }
  useLayoutEffect(() => {
    const cancel = () => end(true)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && action.current) {
        e.preventDefault()
        cancel()
      }
    }
    window.addEventListener('blur', cancel)
    window.addEventListener('keydown', escape, true)
    return () => {
      window.removeEventListener('blur', cancel)
      window.removeEventListener('keydown', escape, true)
      action.current?.transform.finish(true)
      action.current = null
    }
  }, [])
  if (!quad) return null
  const pos = (p: Pt) => ({ left: p.x, top: p.y })
  const start = (e: React.PointerEvent, mode: 'size' | 'spin') => {
    if (e.button !== 0 || !viewport.stage || action.current || studio.drafting) return
    e.preventDefault()
    e.stopPropagation()
    const box = shape.current!.getBoundingClientRect()
    const origin = { x: quad.center.x + box.left, y: quad.center.y + box.top }
    const x = e.clientX - origin.x,
      y = e.clientY - origin.y
    e.currentTarget.setPointerCapture(e.pointerId)
    action.current = {
      mode,
      origin,
      layer,
      radius: Math.max(5, Math.hypot(x, y)),
      theta: Math.atan2(y, x),
      order: quad.order,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      transform: new LayerTransform(viewport.stage, layer),
    }
  }
  const move = (e: React.PointerEvent) => {
    const a = action.current
    if (!a || a.pointerId !== e.pointerId || (a.x === e.clientX && a.y === e.clientY)) return
    a.x = e.clientX
    a.y = e.clientY
    const x = a.x - a.origin.x,
      y = a.y - a.origin.y,
      snap = e.shiftKey
    a.transform.move(() => {
      if (a.mode === 'size') {
        const width = clamp((a.layer.width * Math.hypot(x, y)) / a.radius, 0.005, 3)
        tip((width * 100).toFixed(1) + '%')
        return pivot ? pivotTransform(pivot, a.layer, { width }) : { width }
      }
      const d = a.layer.rotation + ((Math.atan2(y, x) - a.theta) * 180) / Math.PI
      const rotation = angle(snap ? Math.round(d / 15) * 15 : Math.round(d * 10) / 10)
      tip(rotation.toFixed(1) + '°')
      return pivot ? pivotTransform(pivot, a.layer, { rotation }) : { rotation }
    }, e.timeStamp)
  }
  const up = (e: React.PointerEvent) => {
    if (e.pointerId !== action.current?.pointerId) return
    move(e)
    end()
  }
  const lost = (e: React.PointerEvent) => {
    if (action.current?.pointerId === e.pointerId) end(true)
  }
  const command = (mode: 'delete' | 'copy') => {
    if (studio.drafting || layer.id !== studio.selected?.id) return
    safe(() => {
      if (mode === 'copy') {
        if (batch) studio.batch({ action: 'duplicate' })
        else studio.duplicate(layer.id)
        studio.notify('已复制图层')
      } else {
        if (batch) studio.batch({ action: 'delete' })
        else studio.remove(layer.id)
        studio.notify('已删除图层，可撤销')
      }
    })
  }
  const points = quad.corners.map((c) => c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ')
  const key = (e: React.KeyboardEvent, mode: 'size' | 'spin') => {
    if (!['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    const d = (e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 1)
    if (batch) {
      safe(() =>
        studio.batch({
          action: 'transform',
          ...(mode === 'size' ? { scale: Math.max(0.01, 1 + d * 0.01) } : { rotation: d }),
        }),
      )
      return
    }
    studio.update(
      layer.id,
      mode === 'size' ? { width: layer.width + d * 0.005 } : { rotation: angle(layer.rotation + d) },
      pivot ? 'focus' : 'center',
    )
  }
  return (
    <div className="handles" aria-label={tr('车身图层变换')}>
      <svg ref={shape} aria-hidden="true" width="100%" height="100%">
        <polygon points={points} stroke="#1a093c80" strokeWidth="2.25" fill="none" />
        <polygon points={points} stroke="white" strokeWidth="1.2" strokeDasharray="5 3" fill="none" />
        {quad.handles.map((p, i) => {
          const corner = quad.corners[i]
          return Math.hypot(p.x - corner.x, p.y - corner.y) > 17 ? (
            <line
              key={i}
              x1={p.x}
              y1={p.y}
              x2={corner.x}
              y2={corner.y}
              stroke="#ffffffad"
              strokeDasharray="3 3"
            />
          ) : null
        })}
      </svg>
      <button
        type="button"
        className="handle delete-handle"
        aria-label={tr('删除图层')}
        title={tr('删除图层')}
        style={pos(quad.handles[0])}
        onClick={() => command('delete')}
      >
        <Trash2 />
      </button>
      <button
        type="button"
        className="handle copy-handle"
        aria-label={tr('复制图层')}
        title={tr('复制图层')}
        style={pos(quad.handles[3])}
        onClick={() => command('copy')}
      >
        <Copy />
      </button>
      <button
        className="handle spin-handle"
        aria-label={tr('拖动旋转图层')}
        title={tr('拖动旋转，Shift 吸附 15°')}
        style={pos(quad.handles[1])}
        onPointerDown={(e) => start(e, 'spin')}
        onPointerMove={move}
        onPointerUp={up}
        onLostPointerCapture={lost}
        onPointerCancel={lost}
        onKeyDown={(e) => key(e, 'spin')}
      >
        <RotateCw />
      </button>
      <button
        className="handle size-handle"
        aria-label={tr('拖动缩放图层')}
        title={tr('拖动缩放')}
        style={pos(quad.handles[2])}
        onPointerDown={(e) => start(e, 'size')}
        onPointerMove={move}
        onPointerUp={up}
        onLostPointerCapture={lost}
        onPointerCancel={lost}
        onKeyDown={(e) => key(e, 'size')}
      >
        <Maximize2 />
      </button>
      {value && <output style={pos(quad.center)}>{value}</output>}
    </div>
  )
}
export function Gizmo() {
  const { preview, selection, dialog, panel, notice } = useStudio()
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
  const layers = selectedLayers()
  if (layers.some((l) => l.locked)) return null
  return <GripFrame key={layer.id} layer={selectionFrame(layers, layer)} notice={notice?.serial} />
}
