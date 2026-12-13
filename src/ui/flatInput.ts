import { useEffect, useRef, useState } from 'react'
import { findGuide, guideDepth } from '../engine/guides'
import { locateLayer } from '../engine/print'
import { expandGroups } from '../studio/batch'
import { importImages } from '../studio/files'
import { layerBounds, pivotTransform } from '../studio/layout'
import { studio } from '../studio/store'
import { clamp, printRatios, type Decal, type Face } from '../studio/types'
import { protectedAt, zonesOn } from '../studio/zones'
import { selectionShape, type Operation } from './FlatHandles'
import {
  fit,
  frameFor,
  includeGrid,
  localPoint,
  rect,
  resizeScale,
  screenPoint,
  snapTargets,
  snappedMove,
  turn,
  within,
  zoomAt,
  zoomTo,
  type Camera,
  type Edges,
  type Frame,
  type Guides,
  type Size,
  type Targets,
} from './flatGeometry'
import type { Point } from './handles'
import { assetMime, run, safe, viewport } from './session'
import { BatchTransform, LayerTransform } from './transform'

export type Mode = 'pick' | 'pan' | 'box'
type Single = { dx?: number; dy?: number; rotation?: number; scale?: number }
type Shape = ReturnType<typeof selectionShape>
type Drag = {
  mode: Operation
  layers: Decal[]
  targets: Targets
  frame: Frame
  shape: Shape
  start: Point
  single?: LayerTransform
  group?: BatchTransform
}
type Gesture =
  | Drag
  | { mode: 'pan'; start: Point; camera: Camera }
  | { mode: 'box'; start: Point; extend: boolean }
  | { mode: 'pinch'; start: Point; distance: number; camera: Camera }

export function selectedOn(face: Face) {
  const ids = new Set(studio.selectedIds)
  return studio.project.layers.filter((l) => l.face === face && ids.has(l.id))
}
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const distance = (a: Point, b: Point) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
const pointer = (e: React.PointerEvent<HTMLDivElement> | React.DragEvent<HTMLDivElement>) => {
  const r = e.currentTarget.getBoundingClientRect()
  return {
    x: e.clientX - r.left - e.currentTarget.clientLeft,
    y: e.clientY - r.top - e.currentTarget.clientTop,
  }
}

function patch(layer: Decal, shape: Shape, transform: Single) {
  if (transform.scale === undefined && transform.rotation === undefined)
    return {
      x: clamp(layer.x + (transform.dx ?? 0), -1, 2),
      y: clamp(layer.y + (transform.dy ?? 0), -2, 3),
    }
  const update =
    transform.scale !== undefined
      ? { width: clamp(layer.width * transform.scale, 0.005, 3) }
      : { rotation: layer.rotation + transform.rotation! }
  return shape.pivot ? pivotTransform(shape.pivot, layer, update) : update
}

function applyStep(mode: Operation, amount: number, face: Face) {
  if (studio.drafting) return
  const layers = selectedOn(face)
  if (!layers.length) return
  const shape = selectionShape(layers)
  const change = mode === 'rotate' ? { rotation: amount } : { scale: 1 + amount / 100 }
  safe(() => {
    if (layers.length === 1) studio.update(layers[0].id, patch(layers[0], shape, change))
    else studio.batch({ action: 'transform', ...change, origin: { x: shape.box.x, y: shape.box.y } })
  })
}

function selectionIn(face: Face, box?: Edges) {
  const layers = studio.project.layers.filter((l) => l.face === face)
  const ids = layers
    .filter((l) => {
      if (!l.visible || l.locked) return false
      if (!box) return true
      // Selection by centre avoids picking a full-width background when a
      // small marquee merely touches it. Use the visible centre for bleed art.
      const b = layerBounds(l)
      if (b.x1 <= 0 || b.x0 >= 1 || b.y1 <= 0 || b.y0 >= 1) return false
      return within({ x: (clamp(b.x0) + clamp(b.x1)) / 2, y: (clamp(b.y0) + clamp(b.y1)) / 2 }, box)
    })
    .map((l) => l.id)
  return expandGroups(layers, ids)
}

function finishDrag(gesture: Gesture | undefined, cancel: boolean) {
  if (gesture && 'layers' in gesture) {
    gesture.single?.finish(cancel)
    gesture.group?.finish(cancel)
  }
}

type Options = {
  face: Face
  area: Size
  mode: Mode
  snap: boolean
  grid: boolean
  bleed: boolean
  vector: boolean
  onBox: () => void
}
export function useFlatInput({ face, area, mode, snap, grid, bleed, vector, onBox }: Options) {
  const board = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | undefined>(undefined)
  const [camera, setCamera] = useState(fit)
  const [space, setSpace] = useState(false)
  const [guides, setGuides] = useState<Guides>({})
  const [marquee, setMarquee] = useState<Edges>()
  const [drop, setDrop] = useState<Point & { valid: boolean }>()
  const aspect = printRatios[face]
  const frame = frameFor(area, aspect, camera)
  const pan = space || (!vector && mode === 'pan')
  const editable = !pan && !vector

  function clear(cancel = true) {
    finishDrag(gesture.current, cancel)
    gesture.current = undefined
    pointers.current.clear()
    setGuides({})
    setMarquee(undefined)
  }
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented || studio.state.dialog || board.current?.offsetParent === null) return
      if (e.key === 'Escape' && gesture.current) {
        e.preventDefault()
        clear()
      }
      if (
        e.key === ' ' &&
        !(
          e.target instanceof HTMLElement &&
          e.target.closest('button,input,select,textarea,[contenteditable]')
        )
      )
        setSpace(true)
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ') setSpace(false)
    }
    const cancel = () => {
      setSpace(false)
      clear()
    }
    const points = pointers.current
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', cancel, true)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', cancel, true)
      finishDrag(gesture.current, true)
      points.clear()
    }
  }, [])
  useEffect(() => {
    const el = board.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (gesture.current || studio.drafting) return
      const box = el.getBoundingClientRect()
      const point = { x: e.clientX - box.left - el.clientLeft, y: e.clientY - box.top - el.clientTop }
      const factor = Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 14 : 1), -260, 260) * 0.003)
      setCamera((c) => zoomAt(area, aspect, c, c.zoom * factor, point))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [area, aspect])
  function zoom(factor: number) {
    const center = { x: area.width / 2, y: area.height / 2 }
    setCamera((c) => (factor ? zoomAt(area, aspect, c, c.zoom * factor, center) : fit))
  }
  function focus() {
    const layers = selectedOn(face)
    if (layers.length) setCamera(zoomTo(area, aspect, selectionShape(layers).edges))
  }

  function start(e: React.PointerEvent<HTMLDivElement>) {
    const points = pointers.current
    if (
      e.defaultPrevented ||
      (vector && !pan) ||
      points.size >= 2 ||
      e.button > 1 ||
      (studio.drafting && !gesture.current)
    )
      return
    const handle = (e.target as Element).closest<HTMLElement>('[data-flat-mode]')?.dataset.flatMode as
      Operation | undefined
    e.preventDefault()
    if (!handle || handle === 'move') board.current?.focus({ preventScroll: true })
    const start = pointer(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    points.set(e.pointerId, start)
    if (points.size === 2) {
      finishDrag(gesture.current, true)
      setGuides({})
      setMarquee(undefined)
      const [a, b] = Array.from(points.values())
      gesture.current = { mode: 'pinch', start: midpoint(a, b), distance: distance(a, b), camera }
      return
    }
    if (pan || viewport.space || e.button === 1) {
      gesture.current = { mode: 'pan', start, camera }
      return
    }
    const point = localPoint(frame, start)
    const extend = e.shiftKey || e.ctrlKey || e.metaKey
    const guide = findGuide(studio.project.carId)?.[face]
    const painted = bleed || !guide || guideDepth(guide, point.x, point.y) > 0
    const candidate =
      !handle && mode !== 'box' && painted && within(point, { x0: 0, y0: 0, x1: 1, y1: 1 })
        ? locateLayer(studio.project, { face, ...point })
        : undefined
    if (!handle && !candidate) {
      gesture.current = { mode: 'box', start, extend }
      return
    }
    if (candidate) {
      const member = studio.selectedIds.includes(candidate.id)
      if (extend || !member) studio.select(candidate.id, extend)
      if (extend) return
    }
    const layers = selectedOn(face)
    if (!layers.length || layers.some((l) => l.locked)) return
    const ids = new Set(layers.map((l) => l.id))
    const neighbors = studio.project.layers
      .filter((l) => l.face === face && l.visible && !ids.has(l.id))
      .map(layerBounds)
    const targets = snapTargets(neighbors, zonesOn(studio.project, face))
    if (grid) includeGrid(targets, frame)
    gesture.current = {
      mode: handle ?? 'move',
      start,
      layers,
      frame,
      shape: selectionShape(layers),
      targets,
    }
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    const points = pointers.current
    if (!g || !points.has(e.pointerId)) return
    const end = pointer(e)
    points.set(e.pointerId, end)
    if (g.mode === 'pinch') {
      const [a, b] = Array.from(points.values())
      if (a && b)
        setCamera(
          zoomAt(
            area,
            aspect,
            g.camera,
            (g.camera.zoom * distance(a, b)) / g.distance,
            g.start,
            midpoint(a, b),
          ),
        )
      return
    }
    if (g.mode === 'pan') {
      setCamera(zoomAt(area, aspect, g.camera, g.camera.zoom, g.start, end))
      return
    }
    if (g.mode === 'box') {
      setMarquee(rect(g.start, end))
      return
    }
    const stage = viewport.stage
    if (!stage) return
    if (!g.single && !g.group) {
      if (distance(end, g.start) < 2) return
      if (g.layers.length === 1) g.single = new LayerTransform(stage, g.layers[0])
      else g.group = new BatchTransform(stage, g.layers)
    }
    const useSnap = snap && !e.altKey
    const stepped = e.shiftKey
    const origin = { x: g.shape.box.x, y: g.shape.box.y }
    const center = screenPoint(g.frame, origin)
    const change = () => {
      if (g.mode === 'move') {
        const delta = { x: end.x - g.start.x, y: end.y - g.start.y }
        const { dx, dy, lines } = snappedMove(
          g.frame,
          g.shape.edges,
          delta,
          useSnap ? g.targets : undefined,
          stepped,
        )
        setGuides((prev) => (prev.x === lines.x && prev.y === lines.y ? prev : lines))
        return { dx, dy }
      }
      if (g.mode === 'scale')
        return {
          scale: resizeScale(
            center,
            g.start,
            end,
            g.layers.map((l) => l.width),
          ),
        }
      const base = g.shape.rotation
      return { rotation: turn(center, g.start, end, base, useSnap, stepped) - base }
    }
    g.single?.move(() => patch(g.layers[0], g.shape, change()), e.timeStamp)
    g.group?.move(() => ({ ...change(), origin }), e.timeStamp)
  }
  function end(e: React.PointerEvent<HTMLDivElement>) {
    const points = pointers.current
    const previous = points.get(e.pointerId)
    if (!previous) return
    const g = gesture.current,
      at = pointer(e)
    if (at.x !== previous.x || at.y !== previous.y) move(e)
    if (g?.mode === 'box') {
      const ids =
        distance(g.start, at) > 3
          ? selectionIn(face, rect(localPoint(frame, g.start), localPoint(frame, at)))
          : []
      const next = g.extend ? [...new Set([...studio.selectedIds, ...ids])] : ids
      studio.selectMany(next, next.at(-1))
      if (next.length && mode === 'box') onBox()
    }
    clear(false)
  }
  const lost = (e: React.PointerEvent) => {
    if (pointers.current.has(e.pointerId)) clear()
  }
  function key(e: React.KeyboardEvent) {
    if (e.defaultPrevented || e.currentTarget !== e.target || !editable || gesture.current) return
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
      const ids = selectionIn(face)
      studio.selectMany(ids, ids.at(-1))
    } else if (e.metaKey || e.ctrlKey || e.altKey) return
    else if (e.key === '0' || e.key === 'Home') zoom(0)
    else if (['=', '+', '-'].includes(e.key)) zoom(e.key === '-' ? 1 / 1.4 : 1.4)
    else if (e.key === '.') focus()
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  function inspectDrop(e: React.DragEvent<HTMLDivElement>) {
    const pos = pointer(e)
    const pt = { face, ...localPoint(frame, pos) }
    const guide = findGuide(studio.project.carId)?.[face]
    const valid =
      within(pt, { x0: 0, x1: 1, y0: 0, y1: 1 }) &&
      (!guide || !!guideDepth(guide, pt.x, pt.y)) &&
      !protectedAt(studio.project, pt)
    return { pos, pt, valid }
  }
  function dragOver(e: React.DragEvent<HTMLDivElement>) {
    if (!e.dataTransfer.types.some((type) => type === assetMime || type === 'Files')) return
    e.preventDefault()
    const { pos, valid } = inspectDrop(e)
    e.dataTransfer.dropEffect = valid ? 'copy' : 'none'
    setDrop({ ...pos, valid })
  }
  function place(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDrop(undefined)
    const { pt, valid } = inspectDrop(e)
    if (!valid) return studio.notify('请放到车身漆面上，车窗、车轮和车牌等区域已保护', true)
    const id = e.dataTransfer.getData(assetMime)
    if (id) safe(() => studio.place(id, pt))
    else if (e.dataTransfer.files.length) {
      const files = Array.from(e.dataTransfer.files)
      void run(() => importImages(files, pt))
    }
  }
  return {
    board,
    camera,
    frame,
    pan,
    editable,
    guides,
    marquee,
    drop,
    zoom,
    focus,
    step: (op: Operation, value: number) => applyStep(op, value, face),
    handlers: {
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: end,
      onLostPointerCapture: lost,
      onPointerCancel: lost,
      onKeyDown: key,
      onDragOver: dragOver,
      onDragLeave: () => setDrop(undefined),
      onDrop: place,
    },
  }
}
