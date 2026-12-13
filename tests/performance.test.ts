import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { EditorPerformance } from '../src/engine/performance'

function scene(t: TestContext) {
  let now = 100,
    id = 0
  const raf = new Map<number, FrameRequestCallback>()
  const methods = {
    requestAnimationFrame(cb: FrameRequestCallback) {
      raf.set(++id, cb)
      return id
    },
    cancelAnimationFrame(handle: number) {
      raf.delete(handle)
    },
  }
  for (const [key, value] of Object.entries(methods)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  t.mock.method(performance, 'now', () => now)
  const perf = new EditorPerformance()
  t.after(() => perf.dispose())
  return {
    perf,
    raf,
    wait(ms: number) {
      now += ms
    },
    tick(ms = 16) {
      now += ms
      for (const [key, cb] of [...raf]) if (raf.delete(key)) cb(now)
    },
    draw(kind: Parameters<EditorPerformance['begin']>[0], elapsed: number, painted = true, gpu?: number) {
      perf.begin(kind)
      now += elapsed
      perf.end(painted, gpu)
      perf.cancel()
    },
  }
}

function device() {
  const gl = {
    extensions: 0,
    begins: 0,
    ends: 0,
    reads: 0,
    checks: 0,
    deletes: 0,
    queries: 0,
    active: false,
    ready: false,
    disjoint: false,
    lost: false,
    missing: false,
    fail: false,
    value: 5_600_000,
    CURRENT_QUERY: 1,
    QUERY_RESULT_AVAILABLE: 2,
    QUERY_RESULT: 3,
    getExtension(name: string) {
      this.extensions++
      assert.equal(name, 'EXT_disjoint_timer_query_webgl2')
      return this.missing ? null : { TIME_ELAPSED_EXT: 4, GPU_DISJOINT_EXT: 5 }
    },
    isContextLost() {
      return this.lost
    },
    getQuery() {
      return this.active ? {} : null
    },
    createQuery() {
      this.queries++
      return {}
    },
    beginQuery() {
      this.begins++
      this.active = true
    },
    endQuery() {
      this.ends++
      this.active = false
    },
    deleteQuery() {
      this.deletes++
    },
    getParameter() {
      return this.disjoint
    },
    getQueryParameter(_query: WebGLQuery, key: number) {
      if (this.fail) throw new Error('timer blocked')
      if (key === this.QUERY_RESULT_AVAILABLE) {
        this.checks++
        return this.ready
      }
      this.reads++
      return this.value
    },
  }
  return { gl, context: gl as unknown as WebGL2RenderingContext }
}

test('diagnostics opt in per editor and do not touch GL or schedule idle frames when off', (t) => {
  const { perf, raf, draw } = scene(t)
  const { gl, context } = device()
  perf.attach(context, false)
  perf.input('camera', 99)
  draw('camera', 8)
  assert.equal(perf.snapshot().enabled, false)
  assert.equal(perf.snapshot().latest, undefined)
  assert.equal(gl.extensions, 0)
  assert.equal(raf.size, 0)
  perf.setEnabled(true)
  perf.setEnabled(true)
  assert.equal(gl.extensions, 1)
  assert.equal(gl.queries, 0)
  assert.equal(raf.size, 0)
  assert.equal(perf.snapshot().gpu, 'available')
  assert.equal(perf.snapshot(), perf.snapshot())
  perf.setEnabled(false)
  assert.equal(perf.snapshot().enabled, false)
})

test('only completed draws measure CPU cost, idle gaps are excluded and slow frames are retained', (t) => {
  const { perf, wait, draw, raf } = scene(t)
  perf.setEnabled(true)
  perf.begin('edit')
  perf.cancel()
  draw('rain', 1, false)
  assert.equal(perf.snapshot().latest, undefined)
  draw('rain', 8)
  assert.equal(perf.snapshot().latest?.fps, undefined)
  wait(10)
  draw('rain', 6)
  wait(5)
  draw('rain', 11)
  const first = perf.snapshot().latest!
  assert.equal(first.fps, 62.5)
  assert.equal(first.frames, 3)
  assert.equal(first.intervals, 2)
  assert.equal(first.frameMs, 16)
  assert.equal(first.p95, 16)
  assert.equal(first.cpuMs, 8)
  assert.equal(first.cpuP95, 11)
  assert.equal(first.gpuMs, undefined)
  assert.equal(perf.snapshot().gpu, 'software')
  wait(10)
  draw('rain', 490)
  assert.equal(perf.snapshot().latest?.p95, 500)
  wait(1000)
  draw('rain', 5)
  assert.equal(perf.snapshot().latest?.frames, 1)
  assert.equal(perf.snapshot().latest?.fps, undefined)
  for (let i = 0; i < 140; i++) draw('rain', 20)
  const last = perf.snapshot().latest!
  assert.equal(last.frames, 120)
  assert.equal(last.intervals, 119)
  assert.equal(last.fps, 50)
  assert.equal(last.cpuMs, 20)
  assert.equal(raf.size, 0)
})

test('input uses the last effective sample through submit and the following refresh, preserved after settle', (t) => {
  const { perf, draw, tick, raf } = scene(t)
  perf.setEnabled(true)
  perf.input('camera', 70)
  perf.input('camera', 96)
  draw('camera', 5)
  const before = perf.snapshot()
  assert.equal(before.drag, before.latest)
  assert.equal(before.drag?.inputMs, 9)
  assert.equal(before.drag?.presentMs, undefined)
  assert.equal(raf.size, 1)
  tick(11)
  assert.equal(perf.snapshot().drag?.presentMs, 20)
  assert.equal(before.drag?.presentMs, undefined)
  perf.input('camera', performance.timeOrigin + 113)
  draw('camera', 6)
  tick(12)
  assert.equal(perf.snapshot().drag?.inputSamples, 2)
  assert.equal(perf.snapshot().drag?.presentSamples, 2)
  assert.equal(perf.snapshot().drag?.presentP95, 21)
  draw('edit', 30)
  assert.equal(perf.snapshot().latest?.kind, 'edit')
  assert.equal(perf.snapshot().latest?.inputMs, undefined)
  assert.equal(perf.snapshot().drag?.kind, 'camera')
  assert.equal(perf.snapshot().drag?.frames, 2)
  perf.input('layer', 160)
  draw('layer', 10)
  tick(6)
  assert.equal(perf.snapshot().drag?.kind, 'layer')
  assert.equal(perf.snapshot().drag?.frames, 1)
  assert.equal(perf.snapshot().drag?.presentMs, 20)
  assert.equal(raf.size, 0)
})

test('discard wrong-pass, invalid and superseded input, and clear in-flight callbacks on scope change', (t) => {
  const { perf, draw, tick, raf } = scene(t)
  perf.setEnabled(true)
  for (const stamp of [NaN, Infinity, -3, 3000]) {
    perf.input('layer', stamp)
    draw('layer', 2)
  }
  perf.input('camera', 106)
  draw('layer', 2)
  draw('camera', 2)
  assert.equal(perf.snapshot().drag, undefined)
  perf.input('layer', 110)
  draw('layer', 3)
  perf.input('layer', 114)
  draw('layer', 2)
  assert.equal(raf.size, 1)
  tick(5)
  assert.equal(perf.snapshot().drag?.inputSamples, 2)
  assert.equal(perf.snapshot().drag?.presentSamples, 1)
  assert.equal(perf.snapshot().drag?.presentMs, 8)
  perf.input('layer', 120)
  draw('layer', 1)
  perf.reset()
  assert.equal(raf.size, 0)
  assert.equal(perf.snapshot().enabled, true)
  assert.equal(perf.snapshot().drag, undefined)
  assert.equal(perf.snapshot().latest, undefined)
})

test('async GPU results follow their original render and are never read before availability', (t) => {
  const { perf, draw, tick, raf } = scene(t)
  const { gl, context } = device()
  perf.attach(context, false)
  perf.setEnabled(true)
  perf.input('layer', 96)
  draw('layer', 3)
  assert.equal(gl.begins, 1)
  assert.equal(gl.ends, 1)
  assert.equal(gl.checks, 0)
  assert.equal(raf.size, 1)
  tick()
  draw('edit', 10)
  assert.equal(gl.checks, 1)
  assert.equal(gl.reads, 0)
  assert.equal(gl.queries, 1)
  assert.equal(perf.snapshot().drag?.gpuMs, undefined)
  gl.ready = true
  tick()
  assert.equal(gl.deletes, 1)
  assert.equal(gl.reads, 1)
  assert.equal(perf.snapshot().drag?.gpuMs, 5.6)
  assert.equal(perf.snapshot().drag?.gpuSamples, 1)
  assert.equal(perf.snapshot().latest?.gpuMs, undefined)
  assert.equal(raf.size, 0)
  draw('edit', 2)
  assert.equal(gl.queries, 1)
  tick(100)
  draw('edit', 2)
  assert.equal(gl.queries, 2)
  perf.setEnabled(false)
  assert.equal(raf.size, 0)
  assert.equal(gl.deletes, 2)
  assert.equal(perf.snapshot().drag, undefined)
})

test('rain shares existing GPU samples and a timer owned by a different pass is never interrupted', (t) => {
  const { perf, draw, raf } = scene(t)
  const { gl, context } = device()
  perf.attach(context, false)
  perf.setEnabled(true)
  gl.active = true
  draw('camera', 2)
  draw('rain', 10, false, 23)
  draw('rain', 10, true, 5)
  draw('rain', 11, true, NaN)
  draw('rain', 12, true, -4)
  assert.equal(perf.snapshot().latest?.gpuSamples, 1)
  assert.equal(perf.snapshot().latest?.gpuMs, 5)
  assert.equal(perf.snapshot().latest?.frames, 3)
  assert.equal(raf.size, 0)
  assert.equal(gl.queries, 0)
  assert.equal(gl.ends, 0)
  assert.equal(gl.active, true)
})

test('missing extension, software GL, device loss, disjoint, delayed or invalid GPU queries never fake timings', (t) => {
  const { perf, draw, tick, raf } = scene(t)
  const { gl, context } = device()
  perf.attach(context, true)
  perf.setEnabled(true)
  draw('rain', 9, true, 5)
  assert.equal(perf.snapshot().gpu, 'software')
  assert.equal(gl.extensions, 0)
  assert.equal(perf.snapshot().latest?.gpuMs, undefined)
  gl.missing = true
  perf.attach(context, false)
  draw('edit', 2)
  assert.equal(perf.snapshot().gpu, 'unavailable')
  assert.equal(perf.snapshot().latest?.cpuMs, 2)
  assert.equal(gl.begins, 0)
  for (const failure of ['lost', 'disjoint', 'blocked', 'timeout', 'zero', 'nan']) {
    const { gl, context } = device()
    perf.attach(context, false)
    draw('edit', 3)
    gl.ready = failure !== 'timeout'
    gl.fail = failure === 'blocked'
    gl.lost = failure === 'lost'
    gl.disjoint = failure === 'disjoint'
    if (failure === 'zero') gl.value = 0
    if (failure === 'nan') gl.value = NaN
    tick(failure === 'timeout' ? 1600 : 16)
    assert.equal(raf.size, 0)
    assert.equal(gl.deletes, 1)
    assert.equal(gl.reads, ['zero', 'nan'].includes(failure) ? 1 : 0)
    assert.equal(perf.snapshot().latest?.cpuMs, 3)
    assert.equal(perf.snapshot().latest?.gpuMs, undefined)
    assert.equal(perf.snapshot().latest?.gpuSamples, 0)
  }
})

test('cancelled draws, device reset and dispose close exactly the timer they started', (t) => {
  const { perf, raf } = scene(t)
  const { gl, context } = device()
  perf.attach(context, false)
  perf.setEnabled(true)
  perf.begin('layer')
  perf.cancel()
  perf.cancel()
  assert.equal(perf.snapshot().latest, undefined)
  assert.equal(raf.size, 0)
  perf.reset()
  perf.begin('camera')
  perf.dispose()
  assert.equal(gl.begins, 2)
  assert.equal(gl.ends, 2)
  assert.equal(gl.deletes, 2)
  assert.equal(raf.size, 0)
  assert.equal(perf.snapshot().enabled, false)
})
