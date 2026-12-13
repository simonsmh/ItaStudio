import test from 'node:test'
import assert from 'node:assert/strict'
import {
  enoughFrames,
  summarize,
  fits,
  chooseTrial,
  nextTrial,
  readTimings,
  sceneKey,
  SceneBenchmark,
  cacheKey,
} from '../src/engine/benchmark'
import { resolution } from '../src/engine/resolution'
import type { Quality } from '../src/studio/graphics'

const times = (hz: number, n = 60) => Array.from({ length: n }, () => 1000 / hz)
const report = (hz: number, q: Quality = 'adaptive', gpu: number[] = []) =>
  summarize(q, times(hz), [1, 2, 3], gpu)

test('only promote after actually measuring each profile, including 120/144 Hz panels', () => {
  for (const hz of [59.94, 60, 75, 90, 120, 144]) {
    const normal = report(hz),
      high = report(hz, 'high'),
      ultra = report(hz, 'ultra')
    assert.equal(nextTrial(normal), 'high')
    assert.equal(chooseTrial([normal]), normal)
    assert.equal(nextTrial(high), 'ultra')
    assert.equal(nextTrial(ultra), undefined)
    assert.equal(chooseTrial([normal, high, ultra]), ultra)
    assert.equal(chooseTrial([normal, high, report(48, 'ultra')]), high)
  }
  for (const hz of [24, 30, 40]) {
    const normal = report(hz),
      low = report(hz, 'low')
    assert.equal(nextTrial(normal), 'low')
    assert.equal(chooseTrial([normal, low]), normal)
    assert.equal(chooseTrial([normal, report(60, 'low')]).quality, 'low')
  }
})
test('the sample window starts after compilation and cannot report one lucky frame', () => {
  assert.equal(enoughFrames(1, 10), false)
  assert.equal(enoughFrames(1, 4090), false)
  assert.equal(enoughFrames(12, 800), false)
  assert.equal(enoughFrames(10, 1670), true)
  assert.equal(enoughFrames(3, 3500), true)
  assert.equal(enoughFrames(45, 750), true)
  assert.equal(enoughFrames(108, 450), true)
})
test('frame pacing, GPU pressure and sample count can override mean FPS', () => {
  const jerky = summarize('high', [...times(72, 54), ...times(30, 6)], [1, 2, 3], [])
  assert.ok(jerky.fps > 60)
  assert.ok(jerky.p95 > 30)
  assert.equal(fits(jerky), false)
  assert.equal(fits(report(60, 'ultra', [10, 10, 10, 12, 18])), true)
  assert.equal(fits(report(60, 'ultra', [12, 18, 20, 18])), false)
  assert.equal(report(60, 'ultra', [9, 12]).gpuMs, undefined)
  assert.equal(fits(summarize('high', times(144, 6), [2], [])), false)
  const d = {
    width: 1280,
    height: 720,
    dpr: 1,
    maxSide: 8192,
    device: 'webgl' as const,
    quality: 'ultra' as const,
  }
  const full = resolution(d, 'drive', 0.65),
    dynamic = resolution(d, 'drive', 0.65, true)
  assert.equal(full.width, 2560)
  assert.equal(dynamic.width, 1664)
})
test('timings are local to a display and scene, corrupt and stale records expire', () => {
  const key = (w = 1500, dpr = 1, scene = 'studio') => sceneKey(w, 960, dpr, 'webgl', scene, 'sun', true)
  assert.equal(key(), key(1502))
  assert.notEqual(key(), key(3200))
  assert.notEqual(key(), key(1500, 2))
  assert.notEqual(key(), key(1500, 1, 'city'))
  const now = Date.now()
  const ok = { key: key(), selected: 'adaptive', trials: [report(60)], at: now }
  for (const bad of [
    '{}',
    '[null]',
    '?',
    null,
    'true',
    JSON.stringify([{ ...ok, at: 1 }]),
    JSON.stringify([{ ...ok, trials: [{ ...report(60), frames: 1 }] }]),
    JSON.stringify([{ ...ok, selected: 'ultra' }]),
    JSON.stringify([{ ...ok, at: now + 1 }]),
    JSON.stringify([{ ...ok, trials: [{ quality: 'adaptive', fps: 999 }] }]),
  ])
    assert.deepEqual(readTimings(bad, now), [])
  assert.deepEqual(readTimings(JSON.stringify([ok]), now), [ok])
})
test('scene trials draw real frames, keep manual settings and cancel on editor activity', (t) => {
  const frames = new Map<number, FrameRequestCallback>()
  const prefs = new Map<string, string>()
  let n = 0,
    now = 0,
    ready = true,
    painted = 0,
    active: Quality = 'adaptive',
    finished = 0
  const gl = { getExtension: () => null } as unknown as WebGL2RenderingContext
  const hooks = {
    ready: () => ready,
    apply: (tier: Quality) => {
      active = tier
    },
    draw: () => {
      painted++
    },
    finish: () => {
      finished++
    },
  }
  const values = {
    window: { clearTimeout: () => {}, setTimeout: () => 0 },
    localStorage: {
      getItem: (key: string) => prefs.get(key),
      setItem: (key: string, v: string) => prefs.set(key, v),
    },
    requestAnimationFrame: (fn: FrameRequestCallback) => {
      frames.set(++n, fn)
      return n
    },
    cancelAnimationFrame: (id: number) => {
      frames.delete(id)
    },
  }
  for (const [k, v] of Object.entries(values)) {
    const desc = Object.getOwnPropertyDescriptor(globalThis, k)
    Object.defineProperty(globalThis, k, { configurable: true, value: v })
    t.after(() => {
      if (desc) Object.defineProperty(globalThis, k, desc)
      else Reflect.deleteProperty(globalThis, k)
    })
  }
  t.mock.method(performance, 'now', () => now)
  const advance = (hz: number) => {
    now += 1000 / hz
    const [id, cb] = [...frames][0]
    frames.delete(id)
    cb(now)
  }
  const b = new SceneBenchmark(gl, true, hooks)
  b.setScope('studio', 'adaptive')
  b.start()
  while (b.running && n < 250) advance(b.status.testing === 'ultra' ? 40 : 60)
  assert.equal(finished, 1)
  assert.equal(b.status.selected, 'high')
  assert.equal(b.status.trials?.length, 3)
  assert.ok(painted > 120)
  assert.ok(prefs.get(cacheKey))
  const reuse = new SceneBenchmark(gl, true, hooks)
  reuse.setScope('studio', 'adaptive')
  assert.equal(reuse.status.cached, true)
  assert.equal(reuse.tier, 'high')
  b.setScope('studio', 'ultra')
  b.start()
  while (b.running && n < 400) advance(30)
  assert.equal(b.status.selected, 'ultra')
  assert.equal(b.status.trials?.length, 1)
  assert.equal(active, 'ultra')
  b.setScope('night', 'adaptive')
  b.start()
  advance(60)
  ready = false
  advance(60)
  assert.equal(b.running, false)
  assert.equal(b.tier, 'adaptive')
  assert.equal(b.status.selected, undefined)
  assert.equal(b.start(), false)
  assert.equal(frames.size, 0)
  assert.equal(prefs.size, 1)
  ready = true
  reuse.start()
  advance(60)
  reuse.onContextLoss()
  assert.equal(reuse.running, false)
  assert.equal(reuse.status.state, 'stopped')
  assert.equal(reuse.tier, 'adaptive')
  assert.equal(readTimings(prefs.get(cacheKey)!, Date.now()).length, 0)
  assert.equal(frames.size, 0)
  assert.equal(reuse.start(), true)
  while (reuse.running && n < 700) advance(60)
  assert.equal(reuse.tier, 'ultra')
  reuse.setScope('pipeline-compile', 'high')
  reuse.start()
  advance(60)
  advance(0.25)
  advance(60)
  advance(60)
  assert.equal(reuse.running, true)
  while (reuse.running && n < 900) advance(60)
  assert.equal(reuse.status.measured?.fps, 60)
  assert.ok(reuse.status.measured!.frames >= 40)
})
