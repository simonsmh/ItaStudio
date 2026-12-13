import type { Decal, Face, Paint, WheelSpec } from '../studio/types'

// All vector parts are drawn on a transparent 1000 × (1000 / ratio) artboard.
// Each is a separate, recolourable pattern, usable in the decal library too.
export interface Part {
  name: string
  ratio: number
  draw: (ctx: CanvasRenderingContext2D, paint: Paint) => void
}

type Geometry = {
  x: number
  y: number
  width: number
  rotation?: number
  flipX?: boolean
  flipY?: boolean
  opacity?: number
}
export type Piece = Geometry & {
  // 'left' by default. The right side is created by mirroring the left.
  face?: Exclude<Face, 'right'>
  // Exactly one of part (key in parts), asset (existing sticker id), main or text.
  part?: string
  asset?: string
  main?: true
  text?: string
  subtitle?: string
  font?: Decal['font']
  ratio?: number
  color?: string
  stroke?: string
  outline?: number
  spacing?: number
  // A secondary label or repeated artwork can use a different slot.
  slot?: string
  // Set this to keep asymmetric vector lettering legible on the opposite side.
  readable?: boolean
}

export interface Edition {
  // Chinese title without character name.
  name: string
  paint: Paint
  wheels: WheelSpec
  // Override only if an existing high-resolution alternate pose works better.
  artId?: string
  parts: Record<string, Part>
  // Back to front. Exactly one left main and one editable left title.
  layers: Piece[]
}
