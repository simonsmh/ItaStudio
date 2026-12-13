import { studio } from '../studio/store'
import type { Stage } from '../engine/stage'
import { printRatios, type Decal } from '../studio/types'
import { transformLayers, selectionBounds, type BatchTransform as Transform } from '../studio/batch'

type Patch = Partial<Pick<Decal, 'x' | 'y' | 'width' | 'rotation'>>

export function selectionFrame(layers: readonly Decal[], primary: Decal): Decal {
  if (layers.length <= 1) return primary
  const { x, y, width, height } = selectionBounds(layers)
  return {
    ...primary,
    x,
    y,
    width,
    ratio: (width * printRatios[primary.face]) / Math.max(1e-8, height),
    rotation: 0,
    flipX: false,
    flipY: false,
  }
}

export function selectedLayers() {
  const ids = new Set(studio.selectedIds)
  return studio.project.layers.filter((l) => ids.has(l.id))
}

// Only the latest input sample from a display frame needs hit testing. No
// preview enters React, undo, autosave or WebMCP before the pointer is up.
class Gesture<T> {
  private readonly project = studio.project
  private readonly id = studio.state.selection
  private readonly ids = new Set(studio.selectedIds)
  private frame = 0
  private sample?: () => T | undefined
  private timestamp?: number
  private patch?: T
  private ended = false
  constructor(
    private readonly stage: Stage,
    private readonly show: (patch: T) => void,
    private readonly commit: (patch: T) => void,
  ) {
    stage.stop()
    stage.holdMotion('transform', true)
    studio.begin()
  }
  private current() {
    if (!studio.drafting || this.project !== studio.project || this.id !== studio.state.selection)
      return false
    const selected = studio.selectedIds
    return selected.length === this.ids.size && selected.every((id) => this.ids.has(id))
  }
  move(sample: () => T | undefined, timestamp?: number) {
    if (this.ended) return
    this.sample = sample
    this.timestamp = timestamp
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        if (this.ended || !this.current()) return
        try {
          const next = this.flush()
          if (next) {
            if (this.timestamp !== undefined) this.stage.perf.input('layer', this.timestamp)
            this.show(next)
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
        if (this.patch) this.commit(this.patch)
      }
    } catch (error) {
      studio.warn(error)
    } finally {
      // A cancelled preview has not mutated the project. Do not roll back
      // unrelated work if another command has already ended the transaction.
      studio.finish()
      this.stage.clearPreview()
      this.stage.holdMotion('transform', false)
    }
  }
}

export class BatchTransform extends Gesture<Transform> {
  constructor(stage: Stage, layers: readonly Decal[]) {
    super(
      stage,
      (change) => {
        if (layers.some((l) => l.locked)) return
        const moved = transformLayers(layers, change)
        const primary = moved.find((l) => l.id === studio.state.selection) ?? moved[0]
        if (primary) stage.preview(studio.project, primary, moved)
      },
      (change) => {
        if (change.dx || change.dy || change.rotation || (change.scale ?? 1) !== 1)
          studio.batch({ action: 'transform', ...change }, layers)
      },
    )
  }
}

export class LayerTransform extends Gesture<Patch> {
  constructor(stage: Stage, layer: Decal) {
    const layers = selectedLayers()
    const group = layers.length > 1
    const asBatch = (next: Patch): Transform => ({
      dx: (next.x ?? layer.x) - layer.x,
      dy: (next.y ?? layer.y) - layer.y,
      scale: (next.width ?? layer.width) / layer.width,
      rotation: (next.rotation ?? layer.rotation) - layer.rotation,
    })
    super(
      stage,
      (next) => {
        if (group) {
          const moved = transformLayers(layers, asBatch(next))
          const primary = moved.find((l) => l.id === layer.id)
          if (primary) stage.preview(studio.project, primary, moved)
        } else stage.preview(studio.project, { ...layer, ...next })
      },
      (patch) => {
        if (!(Object.keys(patch) as (keyof Patch)[]).some((k) => layer[k] !== patch[k])) return
        if (group) studio.batch({ action: 'transform', ...asBatch(patch) }, layers)
        else studio.update(layer.id, patch)
      },
    )
  }
}
