// On-demand diagnostics for actual editor draws. Offscreen benchmarks, exports
// and animation callbacks that skipped their draw never enter this window.
type Drag = 'camera' | 'layer'
type Pass = Drag | 'rain' | 'edit'
type Sample = {
  start: number
  end: number
  input?: number
  presentMs?: number
  gpuMs?: number
}
type Run = { kind: Pass; frames: Sample[] }
type TimerExtension = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

const round = (value: number) => Math.round(value * 100) / 100
function durations(values: (number | undefined)[]) {
  const data = values.filter((n): n is number => n !== undefined).sort((a, b) => a - b)
  const at = (p: number) => (data.length ? round(data[Math.ceil(data.length * p) - 1]) : undefined)
  return { count: data.length, median: at(0.5), p95: at(0.95) }
}

function summarize({ kind, frames }: Run) {
  const intervals: number[] = []
  for (let i = 1; i < frames.length; i++) {
    const interval = frames[i].end - frames[i - 1].end
    if (interval > 0) intervals.push(interval)
  }
  const avg =
    intervals.length >= 2 ? intervals.reduce((sum, n) => sum + n, 0) / intervals.length : undefined
  const cpu = durations(frames.map((f) => f.end - f.start))
  const gpu = durations(frames.map((f) => f.gpuMs))
  const input = durations(frames.map((f) => (f.input === undefined ? undefined : f.end - f.input)))
  const present = durations(frames.map((f) => f.presentMs))
  return {
    kind,
    frames: frames.length,
    intervals: intervals.length,
    fps: avg && round(1000 / avg),
    frameMs: avg && round(avg),
    p95: avg && durations(intervals).p95,
    cpuMs: cpu.median!,
    cpuP95: cpu.p95!,
    gpuSamples: gpu.count,
    gpuMs: gpu.median,
    gpuP95: gpu.p95,
    inputSamples: input.count,
    inputMs: input.median,
    inputP95: input.p95,
    presentSamples: present.count,
    presentMs: present.median,
    presentP95: present.p95,
  }
}

export type EditorTiming = ReturnType<typeof summarize>
export interface PerformanceSnapshot {
  enabled: boolean
  gpu: 'available' | 'unavailable' | 'software'
  latest?: EditorTiming
  drag?: EditorTiming
}

export class EditorPerformance {
  private recording = false
  private gl?: WebGL2RenderingContext
  private ext?: TimerExtension
  private timer?: { query: WebGLQuery; sample: Sample }
  private lastQuery = -Infinity
  private active?: { kind: Pass; sample: Sample }
  private pending?: { kind: Drag; time: number }
  private refresh?: Sample
  private raf?: number
  private latest?: Run
  private drag?: Run
  private cached?: PerformanceSnapshot

  attach(gl: WebGL2RenderingContext, emulated: boolean) {
    this.reset()
    this.gl = emulated ? undefined : gl
    this.detectTimer()
  }
  setEnabled(enabled: boolean) {
    if (enabled === this.recording) return
    this.reset()
    this.recording = enabled
    this.detectTimer()
  }
  private detectTimer() {
    this.ext = undefined
    if (!this.recording || !this.gl) return
    try {
      this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') ?? undefined
    } catch {
      // Privacy settings and lost devices can prevent access to a timer.
    }
  }

  input(kind: Drag, timestamp: number) {
    if (!this.recording) return
    // Older event implementations used Unix time instead of the Performance clock.
    const time = timestamp > 1e12 ? timestamp - performance.timeOrigin : timestamp
    this.pending = Number.isFinite(time) && time >= 0 ? { kind, time } : undefined
  }
  begin(kind: Pass) {
    if (!this.recording) return
    const start = performance.now()
    const time = this.pending?.kind === kind ? this.pending.time : undefined
    if (kind !== 'rain') this.pending = undefined
    const sample: Sample = { start, end: start }
    if (time !== undefined && time <= start) sample.input = time
    this.active = { kind, sample }
    // Rain already has its own adaptive GPU clock. Only one elapsed timer may
    // be active on a context. Sample interactive draws at most ~12 times/s.
    const gl = this.gl,
      ext = this.ext
    if (!gl || !ext || this.timer || kind === 'rain' || start - this.lastQuery < 80) return
    try {
      if (gl.isContextLost() || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return
      const query = gl.createQuery()
      if (!query) return
      this.timer = { query, sample }
      gl.beginQuery(ext.TIME_ELAPSED_EXT, query)
      this.lastQuery = start
    } catch {
      this.releaseTimer(true)
    }
  }
  end(painted = true, gpuMs?: number) {
    if (!this.active) return
    const { kind, sample } = this.active
    this.active = undefined
    sample.end = performance.now()
    if (this.timer?.sample === sample) {
      try {
        this.gl!.endQuery(this.ext!.TIME_ELAPSED_EXT)
      } catch {
        this.releaseTimer(true)
      }
      if (!painted) this.releaseTimer()
    }
    if (!painted) return
    if (kind === 'rain' && this.ext && gpuMs !== undefined && Number.isFinite(gpuMs) && gpuMs > 0)
      sample.gpuMs = gpuMs

    // Test the wait before the next draw, not its cost. A slow software draw
    // must count in the frame interval, time spent idle in the editor must not.
    const previous = this.latest?.frames.at(-1)
    if (
      this.latest?.kind !== kind ||
      !previous ||
      sample.start - previous.end > 300 ||
      (sample.input === undefined) !== (previous.input === undefined)
    )
      this.latest = { kind, frames: [] }
    this.latest.frames.push(sample)
    if (this.latest.frames.length > 120) this.latest.frames.shift()
    if (sample.input !== undefined) this.drag = this.latest
    this.cached = undefined
    // If multiple draws replace the canvas in a single refresh, only the last
    // could be visible. The next RAF estimates refresh, not physical scanout.
    this.refresh = sample.input === undefined ? undefined : sample
    this.schedule()
  }
  cancel() {
    if (this.active) this.end(false)
  }

  private schedule() {
    if (this.raf === undefined && (this.timer || this.refresh)) this.raf = requestAnimationFrame(this.poll)
  }
  private poll = () => {
    this.raf = undefined
    const now = performance.now()
    if (this.refresh?.input !== undefined) {
      this.refresh.presentMs = now - this.refresh.input
      this.refresh = undefined
      this.cached = undefined
    }
    if (!this.timer) return
    const { query, sample } = this.timer
    const gl = this.gl!
    try {
      if (gl.isContextLost() || now - sample.end > 1500) return this.releaseTimer()
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return this.schedule()
      if (!gl.getParameter(this.ext!.GPU_DISJOINT_EXT)) {
        const ms = Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6
        if (Number.isFinite(ms) && ms > 0) sample.gpuMs = ms
        this.cached = undefined
      }
      this.releaseTimer()
    } catch {
      this.releaseTimer(true)
    }
  }
  private releaseTimer(failed = false) {
    if (this.timer) {
      try {
        this.gl!.deleteQuery(this.timer.query)
      } catch {
        failed = true
      }
      this.timer = undefined
    }
    if (failed) {
      this.ext = undefined
      this.cached = undefined
    }
  }

  snapshot(): PerformanceSnapshot {
    if (!this.cached) {
      const latest = this.latest && summarize(this.latest)
      this.cached = {
        enabled: this.recording,
        gpu: !this.gl ? 'software' : this.ext ? 'available' : 'unavailable',
        latest,
        drag: this.drag === this.latest ? latest : this.drag && summarize(this.drag),
      }
    }
    return this.cached
  }
  reset() {
    this.cancel()
    this.releaseTimer()
    if (this.raf !== undefined) cancelAnimationFrame(this.raf)
    this.raf = undefined
    this.lastQuery = -Infinity
    this.pending = this.refresh = this.latest = this.drag = this.cached = undefined
  }
  dispose() {
    this.reset()
    this.recording = false
    this.gl = this.ext = undefined
  }
}
