import { useLayoutEffect, useRef, type PointerEvent as Pointer } from 'react'
import { t as tr } from '../i18n'
import { studio } from '../studio/store'
import { clamp, printRatios, type Project } from '../studio/types'
import {
  closedShape,
  drawVector,
  maxErasers,
  maxVectorNodes,
  vectorDecal,
  vectorNames,
  type VectorNode,
  type VectorPoint,
} from '../studio/vector'
import {
  bendNode,
  boardNodes,
  brushNodes,
  distance,
  drawnPath,
  editedNodes,
  eraserStroke,
  crossesLayer,
  moveNode,
  nearestSegment,
  placeShape,
  snapDirection,
  splitCurve,
  type VectorLayer,
} from '../studio/vectorEdit'
import type { VectorDesk } from './vectorDesk'
import { safe } from './session'

type Part = 'anchor' | 'in' | 'out'
interface Picked {
  i: number
  part: Part
  points: VectorNode[]
  inserted?: boolean
}
interface Gesture {
  id: number
  start: VectorPoint
  next: VectorPoint
  samples: VectorNode[]
  layer?: VectorLayer
  picked?: Picked
  moved: boolean
  transaction?: Project
  touched: boolean
  shift: boolean
  alt: boolean
  frame: number
}

function nearestNode(
  points: VectorNode[],
  at: VectorPoint,
  region: number,
  selected?: number,
): Picked | undefined {
  let min = region,
    hit: Picked | undefined
  points.forEach((n, i) => {
    const check = (p: VectorPoint, part: Part) => {
      const d = distance(at, p)
      if (d < min) {
        min = d
        hit = { i, part, points }
      }
    }
    check(n, 'anchor')
    if (i === selected || points.length <= 8) {
      if (n.in) check(n.in, 'in')
      if (n.out) check(n.out, 'out')
    }
  })
  return hit
}

function pickedNodes(g: Gesture) {
  const { points, i, part } = g.picked!
  if (!g.moved) return points
  const a = points[i],
    origin = part === 'anchor' ? a : a[part]!
  const p = { x: origin.x + g.next.x - g.start.x, y: origin.y + g.next.y - g.start.y }
  const result = points.slice()
  if (part === 'anchor') result[i] = moveNode(a, g.shift ? snapDirection(a, p) : p)
  else result[i] = bendNode(a, part, g.shift ? snapDirection(a, p) : p, g.alt)
  return result
}

function penNode(g: Gesture, ns: VectorNode[]): VectorNode {
  const a = g.shift && ns.length ? snapDirection(ns[ns.length - 1], g.start) : g.start
  if (!g.moved) return a
  return bendNode(a, 'out', g.shift ? snapDirection(a, g.next) : g.next, g.alt)
}

function guides(
  c: CanvasRenderingContext2D,
  ns: VectorNode[],
  zoom: number,
  active: number | undefined,
  closed: boolean,
) {
  if (!ns.length) return
  const px = 1 / zoom
  function disk(n: VectorPoint, r: number, fill: string) {
    c.beginPath()
    c.arc(n.x, n.y, r * px, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = '#241738'
    c.lineWidth = 1.4 * px
    c.stroke()
  }
  c.beginPath()
  c.moveTo(ns[0].x, ns[0].y)
  for (let i = 1; i < ns.length + Number(closed); i++) {
    const a = ns[i - 1],
      b = ns[i % ns.length]
    const u = a.out ?? a,
      v = b.in ?? b
    c.bezierCurveTo(u.x, u.y, v.x, v.y, b.x, b.y)
  }
  c.lineWidth = 2.7 * px
  c.strokeStyle = 'rgba(20,10,34,.7)'
  c.stroke()
  c.lineWidth = 1.2 * px
  c.strokeStyle = '#e0bbff'
  c.stroke()
  for (const [i, p] of ns.entries()) {
    if (i !== active && ns.length > 8) continue
    for (const tip of [p.in, p.out]) {
      if (!tip) continue
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(tip.x, tip.y)
      c.strokeStyle = '#bb91ff'
      c.lineWidth = 1.5 * px
      c.stroke()
      disk(tip, 3.8, '#debfff')
    }
  }
  for (const [i, n] of ns.entries()) {
    const size = i === active ? 5.8 : ns.length > 100 ? 2.3 : 4.25
    disk(n, size, i === active ? '#bd83ff' : i === 0 ? '#97f5dc' : '#ffffff')
  }
}

// The overlay is only a transient, resolution-capped preview. Editable curves
// and the final output use full-precision coordinates from the pointer samples.
export function VectorOverlay({ desk, enabled = true }: { desk: VectorDesk; enabled?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<Gesture | null>(null)
  const cursor = useRef<VectorPoint | null>(null)
  const hoverFrame = useRef(0)
  const latest = useRef(desk)
  latest.current = desk
  const { face, mode, style, layer } = desk
  const aspect = printRatios[face]
  const tip =
    mode === 'pen'
      ? tr('钢笔路径')
      : mode === 'brush'
        ? tr('自由笔迹')
        : mode === 'shape'
          ? tr(vectorNames[style!.shape])
          : mode === 'node'
            ? tr('编辑节点')
            : tr('橡皮擦')

  function preview() {
    const el = canvas.current
    if (!el) return
    const css = el.getBoundingClientRect().width
    if (!css) return
    const w = Math.ceil(
      Math.min(3072, Math.sqrt(4200000 * aspect), css * Math.min(2, devicePixelRatio || 1)),
    )
    const h = Math.ceil(w / aspect)
    if (el.width !== w || el.height !== h) {
      el.width = w
      el.height = h
    }
    const c = el.getContext('2d')
    if (!c) return
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, w, h)
    c.setTransform(w, 0, 0, w, 0, 0)
    const g = drag.current
    const { mode, layer, style, pen, nodeId, smooth, size } = latest.current
    const hover = cursor.current
    if (mode === 'pen') {
      const nodes = g ? [...pen, penNode(g, pen)] : pen
      if (nodes.length > 1) drawVector(c, { ...style!, nodes }, 1, 1)
      if (hover && !g && nodes.length) {
        const last = nodes[nodes.length - 1],
          p = last.out ?? last
        c.setLineDash([4 / css, 4 / css])
        c.beginPath()
        c.moveTo(last.x, last.y)
        c.bezierCurveTo(p.x, p.y, hover.x, hover.y, hover.x, hover.y)
        c.strokeStyle = '#e0bbff'
        c.lineWidth = 1.5 / css
        c.stroke()
        c.setLineDash([])
      }
      guides(c, nodes, css, nodes.length - 1, false)
    } else if (mode === 'node' && layer) {
      const nodes = g?.picked ? pickedNodes(g) : boardNodes(layer)
      guides(c, nodes, css, g?.picked?.i ?? nodeId, closedShape(layer.vector))
    } else if (mode === 'shape' && g) {
      const box = placeShape(face, style!, g.start, g.next, g.shift, !g.moved)
      const height = box.width / box.ratio
      c.save()
      c.translate(box.x - box.width / 2, box.y / aspect - height / 2)
      drawVector(c, box.vector, box.width, height)
      c.restore()
    } else if (mode === 'brush' && g) {
      const step = Math.ceil(g.samples.length / 1024)
      const samples =
        step <= 1 ? g.samples : g.samples.filter((_, i) => i % step === 0 || i === g.samples.length - 1)
      drawVector(c, { ...style!, nodes: brushNodes(samples, smooth, style!.strokeWidth!, css) }, 1, 1)
    }
    if (hover && (mode === 'erase' || mode === 'brush')) {
      c.beginPath()
      c.arc(hover.x, hover.y, (mode === 'erase' ? size : style!.strokeWidth!) / 2, 0, 2 * Math.PI)
      c.lineWidth = 3 / css
      c.strokeStyle = '#180e25a8'
      c.stroke()
      c.lineWidth = 1.25 / css
      c.strokeStyle = '#fff'
      c.stroke()
    }
  }

  function update(g: Gesture) {
    const d = latest.current,
      l = g.layer
    if (!l || !(g.picked || d.mode === 'erase')) return
    if (l.id !== studio.selected?.id || studio.drafting !== !!g.transaction) return
    if (g.transaction && studio.project !== g.transaction) return
    if (g.picked && !g.moved && !g.picked.inserted) return
    if (!g.picked && !g.touched) return
    if (!g.transaction) {
      studio.begin()
      g.transaction = studio.project
    }
    if (g.picked) studio.update(l.id, editedNodes(l, pickedNodes(g)))
    else {
      const e = eraserStroke(l, g.samples, d.size)
      const erasers = [...(l.vector.erasers ?? []), e]
      if (erasers.reduce((n, e) => n + e.points.length, 0) > 8192) throw Error('擦除笔迹已满，请先重置擦除')
      studio.update(l.id, { vector: { ...l.vector, erasers } })
    }
    g.transaction = studio.project
  }
  function release(g: Gesture, cancel = false) {
    // A selection change or external command can interrupt a pointer gesture.
    // Never undo another command, and never leave our own draft open.
    if (g.transaction && studio.drafting) studio.finish(cancel && studio.project === g.transaction)
    g.transaction = undefined
  }
  function abort() {
    const g = drag.current
    if (!g) return
    drag.current = null
    latest.current.stop.current = null
    cancelAnimationFrame(g.frame)
    release(g, true)
    preview()
  }
  function done(g: Gesture) {
    cancelAnimationFrame(g.frame)
    const d = latest.current
    try {
      if (g.picked || d.mode === 'erase') update(g)
      else if (d.mode === 'pen') d.addNode(penNode(g, d.pen))
      else if (d.mode === 'brush') {
        const ns = brushNodes(
          g.samples,
          d.smooth,
          d.style!.strokeWidth!,
          canvas.current!.getBoundingClientRect().width,
        )
        d.commit(drawnPath(d.face, d.style!, ns), 'brush')
      } else if (d.mode === 'shape') {
        const { vector, ...box } = placeShape(d.face, d.style!, g.start, g.next, g.shift, !g.moved)
        d.commit(vectorDecal(d.face, vector, box), 'select')
      }
      drag.current = null
      d.stop.current = null
      release(g)
    } catch (e) {
      abort()
      studio.warn(e)
    }
    preview()
  }

  useLayoutEffect(() => {
    if (!canvas.current) return
    const observer = new ResizeObserver(preview)
    observer.observe(canvas.current)
    window.addEventListener('blur', abort)
    return () => {
      observer.disconnect()
      window.removeEventListener('blur', abort)
      abort()
      cancelAnimationFrame(hoverFrame.current)
      hoverFrame.current = 0
      cursor.current = null
    }
  }, [mode, face, layer?.id, enabled])
  useLayoutEffect(() => {
    preview()
  }, [desk.pen, desk.nodeId, layer, style, desk.size])

  function position(e: PointerEvent, rect: DOMRect): VectorPoint {
    return {
      x: clamp((e.clientX - rect.left) / rect.width, -0.5, 1.5),
      y: clamp((e.clientY - rect.top) / rect.width, -0.5, 1 / aspect + 0.5),
    }
  }
  function sample(e: PointerEvent, rect: DOMRect, g: Gesture) {
    const p = position(e, rect)
    g.next = p
    g.shift = e.shiftKey
    g.alt = e.altKey
    g.moved ||= distance(g.start, p) * rect.width > 2.8
    cursor.current = p
    if (mode !== 'brush' && mode !== 'erase') return
    const tail = g.samples[g.samples.length - 1]
    if (mode === 'erase' && g.layer) {
      g.touched ||= crossesLayer(g.layer, tail ?? p, p, desk.size)
    }
    const force = desk.pressure && e.pointerType === 'pen' ? e.pressure || tail?.p || 0.5 : 1
    if (tail && distance(tail, p) * rect.width < 0.9 && Math.abs((tail.p ?? 1) - force) < 0.055) return
    if (g.samples.length >= 4096) g.samples = g.samples.filter((_, i) => i % 2 === 0)
    g.samples.push({ ...p, p: force })
  }
  function start(e: Pointer<HTMLCanvasElement>) {
    if (!enabled || !desk.active) return
    e.stopPropagation()
    if (e.button !== 0 || drag.current || !e.isPrimary || studio.drafting) return
    e.preventDefault()
    const el = e.currentTarget,
      rect = el.getBoundingClientRect()
    el.focus({ preventScroll: true })
    const at = position(e.nativeEvent, rect)
    const hit = (e.pointerType === 'touch' ? 16 : 9) / rect.width
    const g: Gesture = {
      id: e.pointerId,
      start: at,
      next: at,
      samples: [],
      layer,
      moved: false,
      touched: false,
      shift: e.shiftKey,
      alt: e.altKey,
      frame: 0,
    }
    if (mode === 'pen') {
      const ns = desk.pen
      if (ns.length > 2 && distance(at, ns[0]) <= hit) {
        desk.finish(true)
        return
      }
      if (ns.length > 1 && distance(at, ns[ns.length - 1]) <= hit) {
        desk.finish(false)
        return
      }
      if (ns.length >= maxVectorNodes) {
        studio.notify(tr('节点已满，请先完成路径'))
        return
      }
    } else if (mode === 'node' && layer) {
      const ns = boardNodes(layer)
      let picked = nearestNode(ns, at, hit, desk.nodeId)
      if (!picked) {
        const near = nearestSegment(ns, closedShape(layer.vector), at)
        if (near.d > hit) {
          desk.choose(undefined)
          return
        }
        if (ns.length >= maxVectorNodes) {
          studio.notify(tr('节点已达上限'))
          return
        }
        picked = { points: splitCurve(ns, near.i, near.t), i: near.i + 1, part: 'anchor', inserted: true }
      }
      desk.choose(picked.i)
      g.picked = picked
    } else if (mode === 'erase' && (layer?.vector.erasers?.length ?? 0) >= maxErasers) {
      studio.notify(tr('擦除笔迹已满，请先重置擦除'))
      return
    }
    if (
      !safe(() => {
        el.setPointerCapture(e.pointerId)
        return true
      })
    )
      return
    drag.current = g
    desk.stop.current = abort
    sample(e.nativeEvent, rect, g)
    preview()
  }
  function move(e: Pointer<HTMLCanvasElement>) {
    e.stopPropagation()
    const g = drag.current
    if (!g) {
      if (e.pointerType !== 'touch' && mode !== 'node' && mode !== 'shape') {
        cursor.current = position(e.nativeEvent, e.currentTarget.getBoundingClientRect())
        if (!hoverFrame.current)
          hoverFrame.current = requestAnimationFrame(() => {
            hoverFrame.current = 0
            if (!drag.current) preview()
          })
      }
      return
    }
    if (g.id !== e.pointerId) return
    const rect = e.currentTarget.getBoundingClientRect()
    const batch = mode === 'brush' || mode === 'erase' ? e.nativeEvent.getCoalescedEvents?.() : undefined
    if (batch?.length) for (const event of batch) sample(event, rect, g)
    else sample(e.nativeEvent, rect, g)
    if (!g.frame)
      g.frame = requestAnimationFrame(() => {
        g.frame = 0
        if (g !== drag.current) return
        try {
          update(g)
          preview()
        } catch (err) {
          abort()
          studio.warn(err)
        }
      })
  }

  if (!desk.active) return null
  return (
    <canvas
      ref={canvas}
      className={'vector-overlay vector-' + mode}
      role="application"
      aria-label={tip}
      tabIndex={-1}
      style={{ pointerEvents: enabled ? 'auto' : 'none' }}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={(e) => {
        e.stopPropagation()
        const g = drag.current
        if (!g || g.id !== e.pointerId) return
        sample(e.nativeEvent, e.currentTarget.getBoundingClientRect(), g)
        if (e.pointerType === 'touch') cursor.current = null
        done(g)
      }}
      onLostPointerCapture={(e) => {
        if (e.pointerId === drag.current?.id) abort()
      }}
      onPointerCancel={(e) => {
        if (e.pointerId === drag.current?.id) abort()
      }}
      onPointerLeave={() => {
        if (!drag.current) {
          cursor.current = null
          preview()
        }
      }}
      onDoubleClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (mode === 'pen') desk.undoNode()
      }}
    />
  )
}
