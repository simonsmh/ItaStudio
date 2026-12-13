import assert from 'node:assert/strict'
import test from 'node:test'
import {
  corners,
  fit,
  frameFor,
  gridSpacing,
  includeGrid,
  localPoint,
  maxZoom,
  rect,
  resizeScale,
  screenPoint,
  snapTargets,
  snappedMove,
  turn,
  within,
  zoomAt,
  zoomTo,
} from '../src/ui/flatGeometry'
import { printRatios, type Zone } from '../src/studio/types'
import { layerPoint } from '../src/engine/guides'
import { layerBounds } from '../src/studio/layout'

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' ≠ ' + expected)
}

const desktop = { width: 1040, height: 328 },
  mobile = { width: 318, height: 174 }
const art = { x0: 0.2, x1: 0.4, y0: 0.25, y1: 0.45 }

test('all six print planes preserve aspect, fit in the panel and round-trip arbitrary points at any magnification', () => {
  for (const area of [desktop, mobile])
    for (const aspect of Object.values(printRatios)) {
      const full = frameFor(area, aspect, fit)
      near(full.width / full.height, aspect)
      near(2 * full.left + full.width, area.width)
      near(2 * full.top + full.height, area.height)
      assert.ok(full.left >= 7 && full.top >= 7)
      for (const zoom of [1, 1.4, 2.8, 5, 11, maxZoom]) {
        const frame = frameFor(area, aspect, { zoom, x: 0.234, y: 0.762 })
        for (const point of [
          { x: 0, y: 0 },
          { x: 0.24, y: 0.992 },
          { x: 1, y: 1 },
          { x: -0.41, y: 1.11 },
        ]) {
          const roundTrip = localPoint(frame, screenPoint(frame, point))
          near(roundTrip.x, point.x)
          near(roundTrip.y, point.y)
        }
      }
    }
})

test('the print under the cursor stays put during wheel zoom and follows the midpoint while pinching', () => {
  const aspect = 4
  const target = { x: 456, y: 132 }
  const before = localPoint(frameFor(desktop, aspect, fit), target)
  const zoom = zoomAt(desktop, aspect, fit, 4.5, target)
  const enlarged = screenPoint(frameFor(desktop, aspect, zoom), before)
  near(enlarged.x, target.x)
  near(enlarged.y, target.y)
  const end = { x: 575, y: 224 }
  const pinch = zoomAt(desktop, aspect, zoom, 7, target, end)
  const final = screenPoint(frameFor(desktop, aspect, pinch), before)
  near(final.x, end.x)
  near(final.y, end.y)
  const limit = zoomAt(desktop, aspect, pinch, 100, target)
  assert.equal(limit.zoom, maxZoom)
  assert.equal(zoomAt(desktop, aspect, limit, 0.1, target), fit)
  const panned = zoomAt(desktop, aspect, pinch, 7, target, { x: 1e6, y: -1e6 })
  const frame = frameFor(desktop, aspect, panned)
  near(frame.left, 8)
  near(frame.top + frame.height, desktop.height - 8)
})

test('focus selected art fits the short dimension and avoids runaway zoom for tiny or oversized decals', () => {
  const camera = zoomTo(desktop, 4, art)
  const frame = frameFor(desktop, 4, camera)
  assert.ok(camera.zoom > 1)
  near(frame.width * (art.x1 - art.x0), desktop.width * 0.72)
  const center = screenPoint(frame, { x: 0.3, y: 0.35 })
  near(center.x, desktop.width / 2)
  near(center.y, desktop.height / 2)
  assert.equal(zoomTo(desktop, 4, rect({ x: 0, y: 0 }, { x: 1e-4, y: 1e-4 })).zoom, maxZoom)
  assert.equal(zoomTo(desktop, 4, rect({ x: -1, y: -2 }, { x: 2, y: 3 })).zoom, 1)
})

test('rotated selection corners agree with vehicle projection on wide, tall and reversed panels', () => {
  for (const face of ['left', 'right', 'roof', 'front', 'rear', 'hood'] as const)
    for (const rotation of [-179, -90, 0, 36.2, 135]) {
      const d = {
        id: 'a',
        assetId: 'b',
        kind: 'image' as const,
        name: 'test',
        opacity: 1,
        face,
        ratio: 1.73,
        width: 0.22,
        x: 0.61,
        y: 0.54,
        rotation,
        flipX: true,
        flipY: false,
        generated: false,
        visible: true,
        locked: false,
      }
      const aspect = printRatios[face],
        frame = frameFor(mobile, aspect, { x: 0.4, y: 0.5, zoom: 3 })
      const points = corners(frame, { ...d, height: (d.width * aspect) / d.ratio }, rotation)
      const edges = layerBounds(d)
      for (const [i, p] of points.entries()) {
        const c = layerPoint(d, i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0)
        const pt = localPoint(frame, p)
        near(pt.x, c.x)
        near(pt.y, c.y)
        assert.ok(pt.x >= edges.x0 - 1e-8 && pt.x <= edges.x1 + 1e-8)
        assert.ok(pt.y >= edges.y0 - 1e-8 && pt.y <= edges.y1 + 1e-8)
      }
    }
})

test('snapping uses visual tolerance, matches like anchors, respects exclusion edges and can be suspended', () => {
  const frame = { width: 1000, height: 250 }
  const exclusion: Zone = {
    id: 'z',
    carId: 'test',
    face: 'left',
    shape: 'rect',
    x: 0.77,
    y: 0.83,
    width: 0.12,
    height: 0.1,
  }
  const targets = snapTargets([{ x0: 0.7, x1: 0.81, y0: 0.13, y1: 0.23 }], [exclusion])
  const center = snappedMove(frame, art, { x: 197, y: 38 }, targets)
  near(center.dx, 0.2)
  near(center.dy, 0.15)
  assert.deepEqual(center.lines, { x: 0.5, y: 0.5 })
  const boundary = snappedMove(frame, art, { x: -198, y: -65 }, targets)
  near(boundary.dx, -0.2)
  near(boundary.dy, -0.25)
  assert.deepEqual(boundary.lines, { x: 0, y: 0 })
  const adjacent = snappedMove(frame, art, { x: 303, y: -5 }, targets)
  near(adjacent.dx, 0.3)
  near(adjacent.dy, -0.02)
  near(adjacent.lines.x!, 0.7)
  const protectedEdge = snappedMove(frame, art, { x: 309, y: 81 }, targets)
  near(protectedEdge.lines.x!, 0.71)
  near(protectedEdge.lines.y!, 0.78)
  const raw = snappedMove(frame, art, { x: 197, y: 38 })
  near(raw.dx, 0.197)
  near(raw.dy, 0.152)
  assert.equal(raw.lines.x, undefined)
  const magnified = snappedMove({ width: 4000, height: 1000 }, art, { x: 788, y: 152 }, targets)
  near(magnified.dx, 0.197)
  assert.equal(magnified.lines.x, undefined)
  const axis = snappedMove(frame, art, { x: 197, y: 38 }, targets, true)
  near(axis.dx, 0.2)
  near(axis.dy, 0)
  assert.equal(axis.lines.y, undefined)
})

test('grid snapping preserves square cells in screen space for every face and zoom', () => {
  for (const aspect of Object.values(printRatios))
    for (const zoom of [1, 3, 15]) {
      const frame = frameFor(desktop, aspect, { ...fit, zoom })
      const spacing = gridSpacing(frame.width)
      assert.ok(spacing >= 17 && spacing <= 44.001)
      const targets = snapTargets([], [])
      includeGrid(targets, frame)
      near(targets.x.centers[1] * frame.width, spacing)
      near(targets.y.centers[1] * frame.height, spacing)
      const point = { x: spacing * 2 - 0.3 * frame.width + 1, y: spacing - 0.35 * frame.height - 1 }
      const snapped = snappedMove(frame, art, point, targets)
      near((0.3 + snapped.dx) * frame.width, spacing * 2)
      near((0.35 + snapped.dy) * frame.height, spacing)
    }
})

test('angle snapping, proportional scaling, group limits and reverse marquee preserve gesture semantics', () => {
  const origin = { x: 150, y: 90 },
    start = { x: 200, y: 90 }
  const at = (degrees: number) => ({
    x: origin.x + Math.cos((degrees * Math.PI) / 180) * 50,
    y: origin.y + Math.sin((degrees * Math.PI) / 180) * 50,
  })
  assert.equal(turn(origin, start, at(28), 0, true, false), 30)
  assert.equal(turn(origin, start, at(28), 0, false, false), 28)
  assert.equal(turn(origin, start, at(39), 0, false, true), 45)
  assert.equal(turn(origin, start, at(39), 0, true, false), 39)
  assert.equal(turn(origin, start, at(21), 169, false, false), -170)
  near(resizeScale(origin, start, { x: 250, y: 90 }, [0.6, 0.02]), 2)
  near(resizeScale(origin, start, { x: 250, y: 90 }, [2, 0.02]), 1.5)
  near(resizeScale(origin, start, origin, [2, 0.01]), 0.5)
  const reversed = rect({ x: 0.4, y: 0.25 }, { x: 0.2, y: 0.45 })
  assert.deepEqual(reversed, art)
  assert.ok(within({ x: 0.21, y: 0.3 }, reversed))
  assert.ok(!within({ x: 0.41, y: 0.43 }, reversed))
})
