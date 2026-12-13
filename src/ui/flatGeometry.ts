import { clamp, type Zone } from '../studio/types'
import type { Point } from './handles'

export type Size = { width: number; height: number }
export type Box = Point & Size
export type Frame = Size & { left: number; top: number }
export type Camera = Point & { zoom: number }
export type Edges = { x0: number; x1: number; y0: number; y1: number }
export type Guides = { x?: number; y?: number }
export const fit: Camera = { x: 0.5, y: 0.5, zoom: 1 }
export const maxZoom = 16

// Keep the camera in normalized print space, so a resize preserves the inspected
// region. Padding leaves room for rotation handles at the edges of the artwork.
function paperSize(area: Size, aspect: number, zoom: number) {
  const pad = clamp(Math.min(area.width, area.height) * 0.09, 8, 20)
  const width = Math.max(1, Math.min(area.width - pad * 2, (area.height - pad * 2) * aspect)) * zoom
  return { width, height: width / aspect }
}
export function frameFor(area: Size, aspect: number, camera: Camera): Frame {
  const { width, height } = paperSize(area, aspect, camera.zoom)
  const offset = (span: number, paper: number, center: number) => {
    if (paper <= span - 16) return (span - paper) * 0.5
    return clamp(span * 0.5 - center * paper, span - paper - 8, 8)
  }
  return {
    width,
    height,
    left: offset(area.width, width, camera.x),
    top: offset(area.height, height, camera.y),
  }
}
export function localPoint(frame: Frame, point: Point): Point {
  return { x: (point.x - frame.left) / frame.width, y: (point.y - frame.top) / frame.height }
}
export function screenPoint(frame: Frame, point: Point): Point {
  return { x: point.x * frame.width + frame.left, y: point.y * frame.height + frame.top }
}
// The start and end focal points differ when pinching and panning simultaneously.
export function zoomAt(
  area: Size,
  aspect: number,
  camera: Camera,
  level: number,
  from: Point,
  to = from,
): Camera {
  const zoom = clamp(level, 1, maxZoom)
  if (zoom === 1) return fit
  const anchor = localPoint(frameFor(area, aspect, camera), from)
  const { width, height } = paperSize(area, aspect, zoom)
  return {
    zoom,
    x: anchor.x + (area.width / 2 - to.x) / width,
    y: anchor.y + (area.height / 2 - to.y) / height,
  }
}
export function zoomTo(area: Size, aspect: number, box: Edges): Camera {
  const base = paperSize(area, aspect, 1)
  const x = (box.x0 + box.x1) / 2,
    y = (box.y0 + box.y1) / 2
  const zoom =
    0.72 *
    Math.min(area.width / ((box.x1 - box.x0) * base.width), area.height / ((box.y1 - box.y0) * base.height))
  return { x, y, zoom: clamp(zoom, 1, maxZoom) }
}
export function rect(a: Point, b: Point): Edges {
  return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) }
}
export function within(point: Point, box: Edges) {
  return point.x >= box.x0 && point.x <= box.x1 && point.y >= box.y0 && point.y <= box.y1
}

// Match like anchors only. Avoid pinning a logo's centre to the edge of an
// unrelated strip, especially on busy designs. Tolerances are CSS pixels.
type Axis = { centers: number[]; edges: number[] }
export type Targets = { x: Axis; y: Axis }
export function snapTargets(neighbors: Edges[], exclusions: readonly Zone[]): Targets {
  function axis() {
    return { centers: [0.5], edges: [0, 1] }
  }
  const x = axis(),
    y = axis()
  const add = (list: number[], value: number) => {
    if (value > 0 && value < 1) list.push(value)
  }
  for (const { x0, x1, y0, y1 } of neighbors) {
    if (x1 <= 0 || x0 >= 1 || y1 <= 0 || y0 >= 1) continue
    add(x.centers, (x0 + x1) / 2)
    add(y.centers, (y0 + y1) / 2)
    add(x.edges, x0)
    add(x.edges, x1)
    add(y.edges, y0)
    add(y.edges, y1)
  }
  for (const z of exclusions) {
    add(x.edges, z.x - z.width / 2)
    add(x.edges, z.x + z.width / 2)
    add(y.edges, z.y - z.height / 2)
    add(y.edges, z.y + z.height / 2)
  }
  return { x, y }
}

function snapAxis(a: number, b: number, delta: number, pixels: number, targets?: Axis) {
  let shift = delta,
    line: number | undefined
  let best = Math.min(5, pixels * 0.027)
  if (targets) {
    const test = (value: number, list: number[]) => {
      for (const mark of list) {
        const offset = mark - value
        const distance = Math.abs(offset - delta) * pixels
        if (distance < best) {
          shift = offset
          line = mark
          best = distance
        }
      }
    }
    test((a + b) / 2, targets.centers)
    test(a, targets.edges)
    test(b, targets.edges)
  }
  return { shift, line }
}
export function snappedMove(frame: Size, box: Edges, delta: Point, targets?: Targets, lockAxis = false) {
  const lockY = lockAxis && Math.abs(delta.x) > Math.abs(delta.y)
  const lockX = lockAxis && !lockY
  const x = snapAxis(box.x0, box.x1, delta.x / frame.width, frame.width, targets?.x)
  const y = snapAxis(box.y0, box.y1, delta.y / frame.height, frame.height, targets?.y)
  return {
    dx: lockX ? 0 : x.shift,
    dy: lockY ? 0 : y.shift,
    lines: { x: lockX ? undefined : x.line, y: lockY ? undefined : y.line },
  }
}

export function turn(
  origin: Point,
  start: Point,
  end: Point,
  base: number,
  snap: boolean,
  stepped: boolean,
) {
  const theta = (p: Point) => Math.atan2(p.y - origin.y, p.x - origin.x)
  const raw = base + ((theta(end) - theta(start)) * 180) / Math.PI
  const step = Math.round(raw / 15) * 15
  const angle = stepped || (snap && Math.abs(raw - step) < 3) ? step : raw
  return Math.round(((((angle % 360) + 540) % 360) - 180) * 10) / 10
}

export function resizeScale(origin: Point, start: Point, end: Point, widths: number[]) {
  const radius = (p: Point) => Math.max(1, Math.hypot(p.x - origin.x, p.y - origin.y))
  return clamp(radius(end) / radius(start), 0.005 / Math.min(...widths), 3 / Math.max(...widths))
}

export function corners(frame: Frame, box: Box, degrees: number): Point[] {
  const origin = screenPoint(frame, box)
  const radians = (degrees * Math.PI) / 180
  const c = Math.cos(radians),
    s = Math.sin(radians)
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => {
    const x = (box.width * frame.width * i) / 2,
      y = (box.height * frame.height * j) / 2
    return { x: origin.x + x * c - y * s, y: origin.y + x * s + y * c }
  })
}

// A physical square grid independent of the aspect of the unwrapped panel.
export function gridSpacing(width: number) {
  const magnitude = 10 ** Math.floor(Math.log10(44 / width))
  const unit = 44 / width / magnitude
  return width * magnitude * (unit >= 5 ? 5 : unit >= 2 ? 2 : 1)
}

export function includeGrid(targets: Targets, frame: Size) {
  const spacing = gridSpacing(frame.width)
  const append = (axis: Axis, span: number) => {
    for (let pixel = spacing; pixel < span - 0.001; pixel += spacing) {
      axis.centers.push(pixel / span)
      axis.edges.push(pixel / span)
    }
  }
  append(targets.x, frame.width)
  append(targets.y, frame.height)
}
