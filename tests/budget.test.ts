import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FrameBudget, ProbeCycle, GpuClock } from '../src/engine/roads/budget'
import { arrangeHandles, screenOrder } from '../src/ui/handles'

test('60 Hz pacing survives fractional refresh, high refresh and suspended tabs', () => {
  for (const hz of [30, 48, 59.94, 60, 72, 75, 90, 100, 120, 144, 165, 240]) {
    const budget = new FrameBudget()
    let sent = 0
    for (let index = 0; index < Math.round(hz * 10); index++) {
      if (budget.due(920.2 + Math.round((index * 10000) / hz) / 10)) sent++
    }
    assert.ok(Math.abs(sent - Math.min(60, hz) * 10) <= 1, hz + ' Hz -> ' + sent)
    assert.ok(budget.due(40000))
    assert.ok(!budget.due(40006))
    assert.ok(budget.due(40016.6))
  }
})

test('adaptive scale uses delivered frame windows, real mirror/probe counts and GPU pressure', () => {
  const b = new FrameBudget()
  let now = 0
  const window = (delta: number, gpu?: number, quality: 'adaptive' | 'high' | 'low' = 'adaptive') => {
    for (let frame = 0; frame < 80; frame++) {
      now += delta
      const result = b.record(now, quality, frame % 2 === 0, true, gpu)
      if (result) return result
    }
    throw Error('No measurement')
  }
  const fast = window(1000 / 60)
  assert.equal(fast.fps, 60)
  assert.equal(fast.frameMs, 16.67)
  assert.ok(Math.abs(fast.reflectionFps - 30) <= 1)
  assert.equal(fast.probeFps, 60)
  assert.equal(b.scale, 1)
  window(1000 / 60, 20)
  assert.ok(b.scale < 1)
  for (let i = 0; i < 8; i++) window(42)
  assert.equal(b.scale, 0.56)
  for (let i = 0; i < 3; i++) window(1000 / 60, 10)
  assert.equal(b.scale, 0.56)
  window(1000 / 60, 10)
  assert.equal(b.scale, 0.6)
  b.reset()
  assert.equal(b.scale, 0.6)
  window(42, 25, 'high')
  assert.equal(b.scale, 1)
  window(42, 25, 'low')
  assert.equal(b.scale, 1)
})

test('GPU clock never waits on a query or uses a disjoint sample', () => {
  let ready = false,
    disjoint = false,
    calls = 0,
    releases = 0
  const gl = {
    getExtension() {
      return { TIME_ELAPSED_EXT: 1, GPU_DISJOINT_EXT: 2 }
    },
    QUERY_RESULT_AVAILABLE: 4,
    QUERY_RESULT: 5,
    getQueryParameter(_: unknown, key: number) {
      if (key === 4) return ready
      calls++
      return 13_530_000
    },
    getParameter() {
      return disjoint
    },
    createQuery() {
      return {}
    },
    beginQuery() {},
    endQuery() {},
    deleteQuery() {
      releases++
    },
  } as unknown as WebGL2RenderingContext
  const clock = new GpuClock(gl)
  clock.begin(0)
  clock.end()
  assert.equal(clock.begin(1), undefined)
  assert.equal(calls, 0)
  ready = true
  assert.equal(clock.begin(2), 13.53)
  clock.begin(5)
  clock.end()
  disjoint = true
  assert.equal(clock.begin(6), undefined)
  assert.equal(calls, 1)
  clock.begin(10)
  clock.dispose()
  assert.equal(releases, 3)
})

test('incremental cube capture is fair, skips the uniform underside and refreshes after cuts', () => {
  for (const count of [1, 2, 3]) {
    for (const visible of [0, 1, 2, 4, 5]) {
      const cycle = new ProbeCycle()
      assert.deepEqual(cycle.next(true, count, visible), [0, 1, 2, 3, 4, 5])
      const total = [0, 0, 0, 0, 0, 0]
      const last = [0, 0, 0, 0, 0, 0]
      for (let n = 1; n <= 300; n++) {
        const faces = cycle.next(false, count, visible)
        assert.equal(new Set(faces).size, count)
        for (const face of faces) {
          assert.ok(face >= 0 && face < 6 && face !== 3)
          total[face]++
          last[face] = n
        }
        assert.ok(last.every((time, i) => i === 3 || n - time < 16))
      }
      assert.equal(total[visible], Math.max(...total))
      assert.deepEqual(cycle.next(true, count, visible), [0, 1, 2, 3, 4, 5])
    }
  }
})

test('four controls stay on visible corners, with space to drag between tiny handles', () => {
  const safe = { left: 70, right: 880, top: 50, bottom: 640 }
  const testCases = [
    [360, 300, 120, 90],
    [450, 390, 2, 1],
    [190, 190, 200, 3],
    [96, 132, 100, 48],
    [813, 599, 600, 380],
    [852, 376, 15, 4],
  ]
  for (const [x, y, dx, dy] of testCases) {
    const corners = [
      { x: x - dx, y: y - dy },
      { x: x + dx, y: y - dy },
      { x: x + dx, y: y + dy },
      { x: x - dx, y: y + dy },
    ]
    const handles = arrangeHandles(corners, { x, y }, safe)
    assert.ok(handles)
    if (x === 360) assert.deepEqual(handles, corners)
    assert.ok(handles[0].x < handles[1].x && handles[0].y < handles[3].y)
    for (const p of handles) {
      assert.ok(p.x >= safe.left + 24 && p.x <= safe.right - 24)
      assert.ok(p.y >= safe.top + 24 && p.y <= safe.bottom - 24)
      for (const q of handles) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 48)
    }
  }
})

test('delete and copy stay on the left for an inverted or rotated projection', () => {
  const base = [
    { x: 13, y: 30 },
    { x: 178, y: 36 },
    { x: 179, y: 190 },
    { x: 12, y: 193 },
  ]
  for (let shift = 0; shift < 4; shift++) {
    const quad = base.slice(shift).concat(base.slice(0, shift))
    assert.deepEqual(
      screenOrder(quad).map((i) => quad[i]),
      base,
    )
    quad.reverse()
    assert.deepEqual(
      screenOrder(quad).map((i) => quad[i]),
      base,
    )
  }
})
