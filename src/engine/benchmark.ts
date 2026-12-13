import { type Quality, validQuality } from '../studio/graphics'
import { GpuClock, frameTarget } from './roads/budget'

export interface Trial {
  quality: Quality
  frames: number
  fps: number
  p95: number
  gpuMs?: number
  cpuMs: number
}
interface Result {
  key: string
  at: number
  selected: Quality
  trials: Trial[]
}

export const cacheKey = 'itastudio:scene-timing:v1'
const lifetime = 7 * 24 * 3600 * 1000
const maxEntries = 8
const positive = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0
const rounded = (n: number) => Math.round(n * 100) / 100

export function readTimings(raw: string | null, now: number): Result[] {
  try {
    const data: unknown = JSON.parse(raw || '[]')
    return Array.isArray(data)
      ? data
          .filter(
            (r: Result) =>
              r &&
              typeof r.key === 'string' &&
              r.key.length < 200 &&
              positive(r.at) &&
              r.at <= now &&
              r.at > now - lifetime &&
              validQuality(r.selected) &&
              Array.isArray(r.trials) &&
              r.trials.length <= 4 &&
              r.trials.every(
                (t) =>
                  t &&
                  validQuality(t.quality) &&
                  Number.isInteger(t.frames) &&
                  t.frames >= 3 &&
                  positive(t.fps) &&
                  positive(t.p95) &&
                  Number.isFinite(t.cpuMs) &&
                  t.cpuMs >= 0 &&
                  (t.gpuMs === undefined || positive(t.gpuMs)),
              ) &&
              r.trials.some((t) => t.quality === r.selected),
          )
          .slice(0, maxEntries)
      : []
  } catch {
    return []
  }
}

export function sceneKey(
  width: number,
  height: number,
  dpr: number,
  device: string,
  scene: string,
  weather: string,
  clarity: boolean,
) {
  // Keep a monitor change or a very different drawing area from reusing a
  // cheap sample. No GPU identifiers or user artwork are collected.
  const mp = Math.round((width * height * dpr * dpr) / 250000)
  return [device, mp, Math.round(dpr * 10), scene, weather, +clarity].join('/')
}

const percentile = (a: number[], p: number) => [...a].sort((a, b) => a - b)[Math.ceil(a.length * p) - 1]
export function summarize(q: Quality, times: number[], submits: number[], gpu: number[]): Trial {
  const frames = times.length
  return {
    quality: q,
    frames,
    fps: rounded((1000 * frames) / times.reduce((a, b) => a + b, 0)),
    p95: rounded(percentile(times, 0.95)),
    cpuMs: rounded(percentile(submits, 0.5)),
    ...(gpu.length >= 3 ? { gpuMs: rounded(percentile(gpu, 0.75)) } : {}),
  }
}
// A vsync-capped 60 is enough to TRY a more expensive tier. It is never
// evidence that the unmeasured tier is fast enough.
export function fits(t: Trial) {
  return t.frames >= 20 && t.fps >= 56.5 && t.p95 <= frameTarget * 1.26 && (t.gpuMs ?? 0) <= frameTarget
}
// Exclude recompilation and target allocation from the sample window. A
// single quick callback after a slow allocation cannot represent frame pace.
export function enoughFrames(frames: number, elapsed: number) {
  return (
    frames >= 108 ||
    (frames >= 20 && elapsed >= 740) ||
    (frames >= 8 && elapsed >= 1600) ||
    (frames >= 3 && elapsed >= 3500)
  )
}
export function nextTrial(t: Trial) {
  if (fits(t)) return t.quality === 'adaptive' ? 'high' : t.quality === 'high' ? 'ultra' : undefined
  if (t.quality === 'adaptive' && (t.fps < 45 || t.p95 > 35 || (t.gpuMs ?? 0) > 22)) return 'low'
}
export function chooseTrial(trials: Trial[]): Trial {
  const pass = trials.findLast(fits)
  if (pass) return pass
  const low = trials.find((t) => t.quality === 'low'),
    normal = trials[0]
  // If the OS/browser limits the whole display to 30 Hz, making everything
  // blurrier cannot help. Keep the normal profile unless a drop buys time.
  if (low && (low.fps > normal.fps * 1.1 || low.p95 < normal.p95 * 0.78 || (normal.gpuMs ?? 0) > 22))
    return low
  return normal
}

export interface TimingInfo {
  state: 'ready' | 'running' | 'waiting' | 'stopped' | 'unavailable'
  testing?: Quality
  selected?: Quality
  measured?: Trial
  trials?: Trial[]
  at?: number
  cached?: boolean
}

interface Hooks {
  ready(): boolean
  apply(tier: Quality): void
  draw(): void
  finish(): void
}

// One scene render per presented frame, with no gl.finish, readback or
// synthetic CPU spin. Editor work always has priority over an idle trial.
export class SceneBenchmark {
  private key = ''
  private timer = 0
  private frame = 0
  private quality: Quality = 'adaptive'
  private counter?: GpuClock
  private history: Result[] = []
  private current?: Result
  private trials: Trial[] = []
  private info: TimingInfo = { state: 'waiting' }
  private paused = false
  private initial: Quality = 'adaptive'
  private testing?: Quality
  private failed = false
  private needsRetry = false
  private mark?: PerformanceMark
  private live = false
  constructor(
    private gl: WebGL2RenderingContext,
    private automatic: boolean,
    private hooks: Hooks,
  ) {
    try {
      this.history = readTimings(localStorage.getItem(cacheKey), Date.now())
    } catch {
      /* in-memory only */
    }
  }
  get running() {
    return !!this.testing
  }
  get status(): TimingInfo {
    return this.info
  }
  get tier() {
    return this.quality === 'adaptive' ? (this.current?.selected ?? 'adaptive') : this.quality
  }
  setScope(key: string, quality: Quality) {
    if (key === this.key && quality === this.quality) return
    this.interrupt()
    this.key = key
    this.quality = quality
    this.paused = this.failed = false
    this.current =
      !this.needsRetry && quality === 'adaptive' && this.automatic
        ? this.history.find((r) => r.key === key)
        : undefined
    this.readout(true)
  }
  private readout(cached: boolean) {
    const r = this.current
    this.info = r
      ? {
          state: 'ready',
          cached,
          selected: r.selected,
          at: r.at,
          trials: r.trials,
          measured: r.trials.find((t) => t.quality === r.selected),
        }
      : { state: this.paused || this.failed || this.needsRetry ? 'stopped' : 'waiting' }
  }
  schedule() {
    if (
      this.running ||
      this.timer ||
      this.current ||
      this.paused ||
      this.failed ||
      this.needsRetry ||
      !this.automatic ||
      this.quality !== 'adaptive' ||
      !this.key ||
      !this.hooks.ready()
    )
      return
    this.timer = window.setTimeout(() => {
      this.timer = 0
      this.start()
    }, 1050)
  }
  start() {
    if (this.running || !this.key || !this.hooks.ready()) return false
    window.clearTimeout(this.timer)
    this.timer = 0
    this.paused = this.failed = false
    this.needsRetry = false
    this.initial = this.tier
    this.trials = []
    this.run(this.quality)
    return true
  }
  private run(tier: Quality) {
    this.testing = tier
    this.info = { state: 'running', testing: tier, trials: [...this.trials] }
    const times: number[] = [],
      cpu: number[] = [],
      gpu: number[] = []
    let previous = 0,
      count = 0,
      start = 0,
      elapsed = 0
    const paint = () => {
      this.frame = 0
      if (!this.testing) return
      if (!this.hooks.ready()) {
        this.interrupt()
        this.hooks.finish()
        return
      }
      try {
        if (count === 0) this.hooks.apply(tier)
        const now = performance.now()
        if (!count) start = now
        if (count > 5 || (count > 1 && now - start > 600)) {
          if (previous && now > previous) {
            times.push(now - previous)
            elapsed += now - previous
          }
          previous = now
          if (!this.mark && !this.live) {
            this.live = true
            try {
              this.counter = new GpuClock(this.gl)
            } catch {
              /* GPU timer optional */
            }
            try {
              this.mark = performance.mark('itastudio-trial-start')
            } catch {
              /* Older WebViews */
            }
          }
        }
        // Do not submit an extra unmeasured frame once the preceding
        // frame's interval has arrived. Stop slow devices early.
        if (enoughFrames(times.length, elapsed)) {
          const summary = summarize(tier, times, cpu, gpu)
          this.trials.push(summary)
          this.endTrial(summary)
          const next = this.quality === 'adaptive' ? nextTrial(summary) : undefined
          if (next) this.run(next)
          else this.commit()
          return
        }
        count++
        const ms = this.counter?.begin(times.length)
        const submit = performance.now()
        try {
          this.hooks.draw()
        } finally {
          this.counter?.end()
        }
        if (previous) {
          cpu.push(performance.now() - submit)
          if (positive(ms)) gpu.push(ms!)
        }
        this.frame = requestAnimationFrame(paint)
      } catch {
        this.failed = true
        this.interrupt()
        this.hooks.finish()
      }
    }
    this.frame = requestAnimationFrame(paint)
  }
  private endTrial(summary?: Trial) {
    this.counter?.dispose()
    this.counter = undefined
    if (this.mark) {
      try {
        const name = 'itastudio-trial-' + this.testing
        if (summary) {
          performance.clearMeasures(name)
          performance.measure(name, { start: this.mark.startTime, detail: summary })
        }
        performance.clearMarks(this.mark.name)
      } catch {
        /* Measurement entries are optional. */
      }
    }
    this.live = false
    this.mark = undefined
    this.testing = undefined
  }
  private commit() {
    const selected = chooseTrial(this.trials).quality
    const result = { key: this.key, at: Date.now(), selected, trials: this.trials }
    this.current = result
    if (this.quality === 'adaptive' && this.automatic) {
      this.history = [result, ...this.history.filter((r) => r.key !== this.key)].slice(0, maxEntries)
      try {
        localStorage.setItem(cacheKey, JSON.stringify(this.history))
      } catch {
        /* memory only */
      }
    }
    this.readout(false)
    this.hooks.apply(selected)
    this.hooks.finish()
  }
  interrupt(stop = false) {
    window.clearTimeout(this.timer)
    this.timer = 0
    if (stop) this.paused = true
    if (!this.running) return
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.endTrial()
    this.readout(false)
    this.hooks.apply(this.initial)
  }
  onContextLoss() {
    // Do not reapply the same expensive cached preset while recovering.
    this.interrupt(true)
    this.needsRetry = true
    this.current = undefined
    this.history = this.history.filter((r) => r.key !== this.key)
    this.readout(false)
    try {
      localStorage.setItem(cacheKey, JSON.stringify(this.history))
    } catch {
      /* blocked storage */
    }
  }
  stop() {
    this.interrupt(true)
    this.hooks.finish()
  }
}
