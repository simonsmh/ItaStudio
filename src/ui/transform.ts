import { studio } from '../studio/store'
import type { Stage } from '../engine/stage'
import type { Decal } from '../studio/types'

type Patch = Partial<Pick<Decal, 'x' | 'y' | 'width' | 'rotation'>>

// Only the last input sample in a display frame needs hit testing. Nothing
// enters React, history, autosave or WebMCP until the gesture commits.
export class LayerTransform {
  private readonly project = studio.project
  private frame = 0
  private sample?: () => Patch | undefined
  private timestamp?: number
  private patch?: Patch
  private ended = false
  constructor(
    private readonly stage: Stage,
    private readonly layer: Decal,
  ) {
    this.stage.stop()
    this.stage.holdMotion('transform', true)
    studio.begin()
  }

  private current() {
    return studio.drafting && this.project === studio.project && this.layer.id === studio.state.selection
  }
  move(sample: () => Patch | undefined, timestamp?: number) {
    if (this.ended) return
    this.sample = sample
    this.timestamp = timestamp
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        if (!this.current() || this.ended) return
        try {
          const next = this.flush()
          if (next) {
            if (this.timestamp !== undefined) this.stage.perf.input('layer', this.timestamp)
            this.stage.preview(this.project, { ...this.layer, ...next })
          }
        } catch (error) {
          this.finish(true)
          studio.warn(error)
        }
      })
  }
  private flush() {
    const latest = this.sample?.()
    this.sample = undefined
    if (latest) this.patch = latest
    return latest
  }
  finish(cancel = false) {
    if (this.ended) return
    this.ended = true
    cancelAnimationFrame(this.frame)
    try {
      if (!cancel && this.current()) {
        this.flush()
        const patch = this.patch
        if (patch && (Object.keys(patch) as (keyof Patch)[]).some((k) => this.layer[k] !== patch[k]))
          studio.update(this.layer.id, patch)
      }
    } catch (error) {
      studio.warn(error)
    } finally {
      // Other commands may already have closed this transaction. A cancelled
      // preview has not mutated the project, so never roll back unrelated work.
      studio.finish()
      this.stage.clearPreview()
      this.stage.holdMotion('transform', false)
    }
  }
}
