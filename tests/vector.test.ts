import assert from 'node:assert/strict'
import test from 'node:test'
import { faces, printRatios } from '../src/studio/types'
import {
  closedShape,
  cubic,
  drawVector,
  maxErasers,
  maxVectorNodes,
  vectorDecal,
  vectorInk,
  vectorNodes,
  vectorSchema,
  vectorShapes,
  type VectorNode,
  type VectorPoint,
  type VectorSpec,
} from '../src/studio/vector'
import {
  bendNode,
  boardNodes,
  boardPoint,
  brushNodes,
  crossesLayer,
  distance,
  drawnPath,
  editedNodes,
  eraserStroke,
  localPoint,
  moveNode,
  nearestSegment,
  placeShape,
  snapDirection,
  splitCurve,
  type VectorLayer,
} from '../src/studio/vectorEdit'

const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`)
const same = (a: VectorPoint, b: VectorPoint) => near(distance(a, b), 0)
const curve: VectorNode[] = [
  { x: 0.18, y: 0.13, out: { x: 0.42, y: -0.05 } },
  { x: 0.5, y: 0.121, in: { x: 0.39, y: 0.19 }, out: { x: 0.62, y: 0.045 } },
  { x: 0.85, y: 0.2, in: { x: 0.54, y: 0.1 } },
]

test('all preset shapes have a finite editable outline and serializable styles', () => {
  const shapes = new Set()
  for (const shape of vectorShapes) {
    const style: VectorSpec = {
      shape,
      fill: '#fefaff',
      stroke: '#221b37',
      strokeWidth: 0.018,
      gradient: { to: '#ddac66', angle: -23, kind: 'linear' },
      radius: 0.17,
    }
    const l = vectorDecal('left', style)
    const ns = vectorNodes(l.vector!, l.ratio)
    assert.ok(ns.length >= 3 && closedShape(style))
    for (const n of ns) assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y))
    assert.deepEqual(vectorSchema.parse(JSON.parse(JSON.stringify(l.vector))), style)
    shapes.add(JSON.stringify(ns))
    const editable = editedNodes(l as VectorLayer, boardNodes(l as VectorLayer))
    assert.equal(editable.vector.shape, 'path')
    assert.equal(editable.vector.closed, true)
    assert.ok(vectorSchema.safeParse(editable.vector).success)
  }
  assert.equal(shapes.size, vectorShapes.length)
  const rect = vectorNodes({ shape: 'rect', radius: 0.25 }, 5)
  near(rect[0].x * 5, rect[2].y)
  assert.equal(vectorNodes({ shape: 'star', sides: 11 }, 1).length, 22)
})

test('split keeps both halves of the original cubic exactly, including the closing seam', () => {
  const s = 0.412
  const ns = splitCurve(curve, 0, s)
  assert.equal(curve.length, 3)
  assert.equal(ns.length, 4)
  for (let i = 0; i <= 100; i++) {
    const t = i / 100
    const p = t < s ? cubic(ns[0], ns[1], t / s) : cubic(ns[1], ns[2], (t - s) / (1 - s))
    same(p, cubic(curve[0], curve[1], t))
  }
  const seam = splitCurve(curve, 2, 0.5)
  same(seam[3], cubic(curve[2], curve[0], 0.5))
  const hit = nearestSegment(curve, false, cubic(curve[1], curve[2], 0.235))
  assert.equal(hit.i, 1)
  assert.ok(Math.abs(hit.t - 0.235) < 0.001)
  assert.ok(hit.d < 0.0001)
  const n = bendNode(curve[1], 'in', { x: 0.31, y: 0.08 }, true)
  assert.equal(n.out, curve[1].out)
  const moved = moveNode(n, { x: 0.6, y: 0.221 })
  near(moved.in!.x, n.in!.x + 0.1)
  near(moved.out!.y, n.out!.y + 0.1)
  const p = snapDirection({ x: 0, y: 0 }, { x: 0.3, y: 0.31 })
  near(p.x, p.y)
})

test('rotated or mirrored edits preserve ink width, unedited handles and cut positions on every face', () => {
  for (const face of faces)
    for (const flipX of [true, false])
      for (const flipY of [true, false]) {
        const l = {
          ...drawnPath(face, { shape: 'path', stroke: '#cabafa', strokeWidth: 0.004 }, curve),
          rotation: 29,
          flipX,
          flipY,
        } as VectorLayer
        const p = { x: 0.33, y: 0.125 }
        same(boardPoint(l, localPoint(l, p)), p)
        const cut = eraserStroke(l, [p], 0.018)
        l.vector.erasers = [cut]
        const before = boardNodes(l)
        const points = before.slice()
        points[1] = moveNode(points[1], { x: 0.8, y: 0.23 })
        const after = { ...l, ...editedNodes(l, points) }
        const actual = boardNodes(after)
        actual.forEach((q, i) => {
          same(q, points[i])
          if (q.in) same(q.in, points[i].in!)
          if (q.out) same(q.out, points[i].out!)
        })
        same(boardPoint(after, after.vector.erasers![0].points[0]), p)
        near(after.width * after.vector.erasers![0].width, 0.018)
        near(vectorInk(after.vector).width * after.width, 0.004)
        assert.ok(vectorSchema.safeParse(after.vector).success)
      }
})

test('physical face units give round finite taps, constrained drags and vertical pen strokes', () => {
  for (const face of faces) {
    const p = { x: 0.43, y: 0.44 / printRatios[face] }
    const tap = placeShape(face, { shape: 'ellipse' }, p, p, false, true)
    near(tap.ratio, 1)
    near(tap.y, 0.44)
    const box = placeShape(face, { shape: 'rect' }, p, { x: 0.31, y: p.y - 0.05 }, true)
    near(box.width, 0.12)
    near(box.ratio, 1)
    const mark = drawnPath(face, { shape: 'brush', strokeWidth: 0.01 }, [{ ...p, p: 0.3 }])
    assert.ok(mark.width > 0 && mark.ratio > 0)
    near(mark.x, p.x)
    near(mark.y, 0.44)
    const line = drawnPath(face, { shape: 'path', strokeWidth: 0.001 }, [p, { ...p, y: p.y + 0.23 }])
    assert.ok(line.width >= 0.005)
    near(line.vector!.strokeWidth! * line.width, 0.001)
  }
})

test('freehand retains pressure variation and endpoints, bounds long strokes and reduces jitter', () => {
  const raw = Array.from({ length: 200 }, (_, i) => ({
    x: i / 200,
    y: i % 2 === 0 ? 0.065 : 0.066,
    p: 0.2 + 0.75 * Math.sin((Math.PI * i) / 199),
  }))
  const smoothed = brushNodes(raw, 0.8, 0.009, 1200)
  assert.ok(smoothed.length >= 3 && smoothed.length < raw.length / 4)
  assert.ok(smoothed.some((n) => n.p! > 0.9))
  same(smoothed[0], raw[0])
  same(smoothed.at(-1)!, raw.at(-1)!)
  const trace = brushNodes(
    Array.from({ length: 4096 }, (_, i) => ({ x: i / 4096, y: Math.sin(i * 19) * 0.08 })),
    0,
    0.012,
    2000,
  )
  assert.ok(trace.length <= maxVectorNodes)
  assert.ok(!trace.some((n) => n.in || n.out))
  const brush = drawnPath('right', { shape: 'brush', strokeWidth: 0.009 }, smoothed)
  assert.deepEqual(vectorSchema.parse(brush.vector), brush.vector)
})

test('invalid paths, CSS injection, unbounded pressure, oversized erasers and nonfinite geometry are rejected', () => {
  const p = { x: 0.1, y: 0.3 }
  for (const bad of [
    { shape: 'brush' },
    { shape: 'path', nodes: [p] },
    { shape: 'path', closed: true, nodes: [p, p] },
    { shape: 'brush', nodes: [{ ...p, p: 1.1 }] },
    { shape: 'path', nodes: [p, { ...p, in: { x: Infinity, y: 0 } }] },
    { shape: 'path', nodes: Array(maxVectorNodes + 1).fill(p) },
    { shape: 'polygon', sides: 500 },
    { shape: 'rect', nodes: [p, p] },
    { shape: 'star', fill: 'url(https://invalid.invalid/image.png)' },
    { shape: 'wing', strokeWidth: -0.1 },
    { shape: 'star', erasers: Array(maxErasers + 1).fill({ points: [p], width: 0.01 }) },
    { shape: 'ellipse', erasers: Array(48).fill({ points: Array(200).fill(p), width: 0.01 }) },
    { shape: 'file', url: 'blob:data' },
  ])
    assert.equal(vectorSchema.safeParse(bad).success, false)
})

test('one winding brush fill prevents opacity build-up, then the isolated mask erases with full alpha', () => {
  const seen: string[] = []
  const positions: number[] = []
  const calls = {
    globalAlpha: 0.42,
    globalCompositeOperation: 'source-over',
    save() {
      seen.push('save')
    },
    restore() {
      seen.push('restore')
    },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    bezierCurveTo() {},
    setLineDash() {},
    arc(x: number, y: number, r: number) {
      positions.push(x, y, r)
    },
    fill() {
      seen.push(`${this.globalCompositeOperation}/${this.globalAlpha}`)
    },
    stroke() {
      this.fill()
    },
    createLinearGradient() {
      return {
        addColorStop(_: number, color: string) {
          seen.push(color)
        },
      }
    },
  }
  drawVector(
    calls as unknown as CanvasRenderingContext2D,
    {
      shape: 'brush',
      stroke: '#abcdef',
      strokeWidth: 0.02,
      gradient: { to: '#ffeedd', angle: 30 },
      nodes: [
        { x: 0.1, y: 0.15, p: 0.1 },
        { x: 0.9, y: 0.57, p: 1 },
      ],
      erasers: [{ width: 0.03, points: [{ x: 0.5, y: 0.4 }] }],
    },
    2000,
    1000,
  )
  assert.deepEqual(seen, ['save', '#abcdef', '#ffeedd', 'source-over/0.42', 'destination-out/1', 'restore'])
  assert.ok(positions.every(Number.isFinite))
  assert.ok(positions[2] < positions[5])
  assert.deepEqual(positions.slice(-3), [1000, 400, 30])
})

test('a fast eraser sweep hits a rotated narrow decal without relying on hover samples', () => {
  const l = {
    ...vectorDecal('hood', { shape: 'rect' }, { width: 0.02, ratio: 0.1 }),
    rotation: -38,
    flipX: true,
  }
  const at = (x: number, y: number) => boardPoint(l, { x, y })
  assert.ok(crossesLayer(l, at(-2, 0.41), at(4, 0.65), 0.005))
  assert.ok(!crossesLayer(l, at(-2, 1.3), at(4, 1.3), 0.005))
  assert.ok(crossesLayer(l, at(0.4, 1.01), at(0.4, 1.01), 0.01))
})
