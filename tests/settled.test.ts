import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import { test, type TestContext } from 'node:test'
import { Stage } from '../src/engine/stage'
import type { Project } from '../src/studio/types'

// An isolated renderer without a WebGL device. Simulate browser presentation
// deadlines and superseded requests with a deterministic frame clock.
function fixture(t: TestContext) {
  let now = 1
  let sequence = 0
  const raf = new Map<number, FrameRequestCallback>()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const canvas = new EventTarget()
  const project = {} as Project
  const state = {
    canvas,
    proj: project,
    assets: Promise.resolve(),
    car: {},
    frame: 1,
    tween: 0,
    dragging: false,
    rendered: undefined as Project | undefined,
  }
  const stage = Object.assign(Object.create(Stage.prototype), state) as typeof state & {
    settled: Stage['settled']
    prepareWeatherFrame(): boolean
  }
  const globals = {
    document: doc,
    window: globalThis,
    requestAnimationFrame(fn: FrameRequestCallback) {
      raf.set(++sequence, fn)
      return sequence
    },
    cancelAnimationFrame(id: number) {
      raf.delete(id)
    },
  }
  for (const [key, value] of Object.entries(globals)) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (saved) Object.defineProperty(globalThis, key, saved)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  t.mock.method(performance, 'now', () => now)
  const flush = () => new Promise<void>((done) => setImmediate(done))
  const paint = (ms: number, done = true) => {
    now += ms
    if (done) {
      stage.frame = 0
      stage.rendered = stage.proj
    }
    canvas.dispatchEvent(new Event('framepaint'))
  }
  const idle = () => {
    for (const cb of [...raf.values()]) cb(now)
  }
  const clean = () => {
    assert.equal(getEventListeners(canvas, 'framepaint').length, 0)
    assert.equal(getEventListeners(doc, 'visibilitychange').length, 0)
    assert.equal(raf.size, 0)
  }
  return { stage, project, flush, paint, idle, clean, doc }
}

test('inspection waits for a slow camera change and the following decal frame, not a previous paint', async (t) => {
  const { stage, project, flush, paint, clean } = fixture(t)
  let inspected = false
  const result = stage.settled(project).then(() => {
    inspected = true
  })
  await flush()
  paint(4100, false)
  await flush()
  assert.equal(inspected, false)
  paint(3100)
  await result
  assert.equal(inspected, true)
  clean()
})

test('slow presentation can finish a second frame, while a constantly advancing queue still expires', async (t) => {
  const { stage, project, flush, paint, clean } = fixture(t)
  const check = stage.settled(project)
  await flush()
  stage.frame = 2
  paint(13_000, false)
  await flush()
  stage.frame = 3
  paint(10_000, false)
  await flush()
  paint(4_000)
  await check
  clean()
  stage.frame = 4
  const timeout = assert.rejects(stage.settled(project), /请等待/)
  for (let frame = 5; frame <= 9; frame++) {
    await flush()
    stage.frame = frame
    paint(10_000, false)
  }
  await timeout
  clean()
})

test('inspection lets the layout settle and releases callbacks on cancellation and tab hiding', async (t) => {
  const { stage, project, flush, idle, clean, doc } = fixture(t)
  stage.frame = 0
  stage.rendered = project
  const result = stage.settled(project)
  await flush()
  idle()
  await result
  clean()
  stage.frame = 5
  const controller = new AbortController()
  const cancelled = assert.rejects(stage.settled(project, controller.signal), { name: 'AbortError' })
  await flush()
  controller.abort()
  await cancelled
  assert.equal(getEventListeners(controller.signal, 'abort').length, 0)
  clean()
  const hidden = assert.rejects(stage.settled(project), /请等待/)
  await flush()
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  await hidden
  clean()
})

test('stale projects and stalled frame queues never report a hit', async (t) => {
  const { stage, project, flush, paint, clean } = fixture(t)
  const stalled = assert.rejects(stage.settled(project), /请等待/)
  await flush()
  paint(16_000, false)
  await stalled
  clean()
  const stale = assert.rejects(stage.settled(project), /正在更新/)
  await flush()
  stage.proj = {} as Project
  paint(1)
  await stale
  clean()
})

test('a rain tick restores inspection quality even before the reduced-motion event arrives', (t) => {
  const { stage, project, doc, clean } = fixture(t)
  const canvas = Object.assign(stage.canvas, { width: 781, height: 452 })
  const invalidate = t.mock.fn(() => {
    stage.frame = 1
  })
  Object.assign(project, { scene: { weather: 'rain', scene: 'neon' } })
  const rain = Object.assign(stage, {
    rendered: project,
    frame: 0,
    parked: {},
    hold: new Set<string>(),
    reduceMotion: { matches: false },
    rainWidth: 1395,
    rainHeight: 808,
    invalidate,
  })
  assert.equal(rain.prepareWeatherFrame(), true)
  rain.reduceMotion.matches = true
  doc.hidden = true
  assert.equal(rain.prepareWeatherFrame(), false)
  doc.hidden = false
  rain.hold.add('transform')
  assert.equal(rain.prepareWeatherFrame(), false)
  rain.hold.clear()
  assert.equal(invalidate.mock.callCount(), 0)
  assert.equal(rain.prepareWeatherFrame(), false)
  assert.equal(invalidate.mock.callCount(), 1)
  // The delayed change event cannot enqueue a second paint.
  assert.equal(rain.prepareWeatherFrame(), false)
  stage.frame = 0
  canvas.width = 1395
  canvas.height = 808
  assert.equal(rain.prepareWeatherFrame(), false)
  assert.equal(invalidate.mock.callCount(), 1)
  clean()
})
