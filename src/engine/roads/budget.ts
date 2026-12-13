import type { Quality } from '../../studio/graphics'
export type { Quality } from '../../studio/graphics'

// Frame times are measured from delivered frames, including the intervals
// between them. Neither RAF callbacks nor offscreen passes count as frames.
export const frameTarget = 1000 / 60
// Keep fractional vsync time. At 75 Hz the target is four renders every five
// refresh slots. After a stall, reset the clock instead of rendering a backlog.
export function nextDeadline(deadline: number, now: number) {
  if (!deadline || now - deadline >= frameTarget) return now + frameTarget
  return deadline + frameTarget
}
export class FrameBudget {
  scale = 1
  private last?: number
  private elapsed = 0
  private samples = 0
  private mirrors = 0
  private probes = 0
  private missed = 0
  private fastWindows = 0
  private warmup = 0
  private gpuTime = 0
  private gpuCount = 0
  private nextSlot = 0

  reset(resetScale = false) {
    this.last = undefined
    this.nextSlot = 0
    this.fastWindows = 0
    this.warmup = 2
    if (resetScale) this.scale = 1
    this.clear()
  }
  private clear() {
    this.elapsed = this.samples = this.missed = this.mirrors = this.probes = 0
    this.gpuTime = this.gpuCount = 0
  }
  due(now: number) {
    if (now < this.nextSlot - 0.8) return false
    // Preserve the target cadence across 90/120/144 Hz displays. Missing a
    // deadline must not delay the following one by an extra refresh cycle.
    this.nextSlot = nextDeadline(this.nextSlot, now)
    return true
  }
  record(now: number, quality: Quality, mirror: boolean, probe: boolean, gpuMs?: number) {
    const last = this.last
    this.last = now
    if (last === undefined || now <= last) return
    if (this.warmup) {
      this.warmup--
      return
    }
    const delta = now - last
    this.elapsed += delta
    this.samples++
    this.missed += +(delta > 1.52 * frameTarget)
    this.mirrors += +mirror
    this.probes += +probe
    if (gpuMs !== undefined && Number.isFinite(gpuMs) && gpuMs > 0) {
      this.gpuTime += gpuMs
      this.gpuCount++
    }
    if (this.elapsed < 600 || this.samples < 3) return
    const perSecond = 1000 / this.elapsed
    const rate = this.samples * perSecond
    const gpu = this.gpuCount ? this.gpuTime / this.gpuCount : undefined
    const summary = {
      fps: Math.round(rate),
      frameMs: +(this.elapsed / this.samples).toFixed(2),
      reflectionFps: Math.round(this.mirrors * perSecond),
      probeFps: Math.round(this.probes * perSecond),
    }
    if (quality === 'adaptive') {
      // A filled vsync interval is not evidence of spare GPU time. Grow
      // slowly after several stable windows; shed load promptly on stalls.
      const pressure = gpu !== undefined && gpu > 16.05
      const late = rate < 54 || this.missed > this.samples * 0.14
      if (pressure || (late && (gpu === undefined || gpu > 9))) {
        const drop = rate < 34 || (gpu ?? 0) > 26 ? 0.16 : rate < 47 ? 0.1 : 0.06
        this.scale = Math.max(0.56, Math.round((this.scale - drop) * 100) / 100)
        this.fastWindows = 0
      } else if (rate >= 58 && (gpu === undefined || gpu < 12.6)) {
        if (++this.fastWindows >= 4) {
          this.scale = Math.min(1, Math.round((this.scale + 0.04) * 100) / 100)
          this.fastWindows = 0
        }
      } else this.fastWindows = 0
    } else {
      this.scale = 1
      this.fastWindows = 0
    }
    this.clear()
    return summary
  }
}

// GPU timestamps are only an input to adaptation. Never block on a fence or
// force a readback to obtain them, and discard disjoint/context-lost samples.
export class GpuClock {
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null
  private sample?: WebGLQuery
  private active = false
  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  }
  begin(frame: number) {
    const e = this.ext,
      g = this.gl
    if (!e || this.active) return
    let ms: number | undefined
    if (this.sample && g.getQueryParameter(this.sample, g.QUERY_RESULT_AVAILABLE)) {
      if (!g.getParameter(e.GPU_DISJOINT_EXT))
        ms = Number(g.getQueryParameter(this.sample, g.QUERY_RESULT)) * 1e-6
      g.deleteQuery(this.sample)
      this.sample = undefined
    }
    if (!this.sample && frame % 5 === 0) {
      const next = g.createQuery()
      if (next) {
        g.beginQuery(e.TIME_ELAPSED_EXT, next)
        this.sample = next
        this.active = true
      }
    }
    return ms
  }
  end() {
    if (this.active && this.ext) this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)
    this.active = false
  }
  dispose() {
    this.end()
    if (this.sample) this.gl.deleteQuery(this.sample)
    this.sample = undefined
  }
}

// Six faces are required for a new or teleported view. While moving, update
// the side most visible to the camera frequently and fairly rotate the rest.
// Y- sees the uniform underside of the road and is only needed at startup.
const lateral = [4, 5, 0, 1, 2]
const all = [0, 1, 2, 3, 4, 5]
export class ProbeCycle {
  private ages = new Uint16Array(6)
  private selection: number[] = []
  next(fresh: boolean, count: number, dominant: number) {
    if (fresh) {
      this.ages.fill(0)
      return all
    }
    for (const face of lateral) this.ages[face]++
    const out = this.selection
    out.length = 0
    for (let i = 0; i < Math.min(count, lateral.length); i++) {
      let best = -1,
        value = -1
      for (const face of lateral) {
        const age = this.ages[face]
        if (!age) continue
        const weight = face === dominant ? 3.15 : face >= 4 ? 1.65 : face === 2 ? 0.8 : 1.1
        const score = weight * age
        if (score > value) {
          value = score
          best = face
        }
      }
      out.push(best)
      this.ages[best] = 0
    }
    return out
  }
}
