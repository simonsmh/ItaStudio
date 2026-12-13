import { assetById } from '../../data/library'
import type { StudioRig } from '../../engine/roads/studioRig'
import { imageDecal, pivotTransform, projectTemplate, textDecal, transfer } from '../layout'
import { splitCurve } from '../vectorEdit'
import type { Showcase } from '../showcase'
import { printRatios, type Decal, type Face, type Paint, type Project, type WheelSpec } from '../types'
import { vectorDecal, type VectorSpec, type VectorNode } from '../vector'

export type Panel = Exclude<Face, 'right'>
export type XY = [number, number]
// A pair ends a line, six values specify the handles and end of a cubic.
export type Segment = XY | [number, number, number, number, number, number]
type Pigment = Omit<VectorSpec, 'shape' | 'nodes' | 'closed'>
type Ink = string | Pigment
type Transform = Partial<
  Pick<Decal, 'opacity' | 'rotation' | 'effects' | 'slot' | 'flipX' | 'flipY' | 'group' | 'name'>
>
type Letters = Transform &
  Partial<Pick<Decal, 'font' | 'curve' | 'subtitle' | 'spacing' | 'outline' | 'stroke'>>
const style = (ink: Ink) => (typeof ink === 'string' ? { fill: ink } : ink)
export const gradient = (from: string, to: string, angle: number): Pigment => ({
  fill: from,
  gradient: { to, angle },
})
export const outline = (stroke: string, strokeWidth: number): Ink => ({ stroke, strokeWidth })

/** Keep the gallery a collection of portable, ordinary ItaStudio projects.
 * Construction coordinates are normalized to each face. Strokes use face
 * width, so lines can cross the aspect-ratio changes without getting thicker.
 * Every path is rebased to its own editable box, including its handles. */
export class Drawing {
  readonly project: Project
  // Indexed repeats share the same descriptive name in the layer list.
  labels: Record<string, string> = {}
  readonly colors: readonly string[]
  constructor(readonly entry: Showcase) {
    const p = projectTemplate(true)
    this.colors = entry.colors
    const [base, primary, accent, line] = this.colors
    p.paint = { ...p.paint, base, primary, accent, line }
    p.carId = entry.carId
    p.name = entry.name
    p.hero = entry.hero ?? ''
    p.settings = { ...p.settings, recolor: false, mirror: true, kit: 'auto' }
    this.project = p
  }
  finish(paint: Partial<Paint>, wheels: WheelSpec, studio: Partial<StudioRig>, exposure = 0.08) {
    const p = this.project
    p.paint = { ...p.paint, ...paint }
    p.wheels = { ...wheels }
    p.scene = { ...p.scene, studio: { ...studio }, exposure, backgroundBlur: 0.24 }
  }
  private add(key: string, layer: Decal, settings: Transform = {}) {
    const prefix = 'show-' + this.entry.id + '-'
    const id = prefix + layer.face + '-' + key
    const d = { ...layer, ...settings, id }
    const help = this.entry.tips.find((t) => t.layerId === id)
    if (help) d.name = help.title
    else if (d.vector) d.name = this.labels[key] ?? this.labels[key.replace(/[-0-9]+$/, '')] ?? d.name
    const group = d.group
    if (group) d.group = prefix + d.face + '-group-' + group
    this.project.layers.push(d)
    if (d.face === 'left') {
      // Independent copies let the learner edit one side at a time. The
      // standard transfer function mirrors geometry and preserves letterforms.
      const right = structuredClone(transfer(d, 'right'))
      right.id = prefix + 'right-' + key
      if (group) right.group = prefix + 'right-group-' + group
      this.project.layers.push(right)
    }
  }
  shape(
    key: string,
    face: Panel,
    x: number,
    y: number,
    w: number,
    h: number,
    vector: VectorSpec,
    t?: Transform,
  ) {
    const ratio = (w * printRatios[face]) / h
    this.add(key, vectorDecal(face, vector, { x, y, width: w, ratio }), t)
  }
  rect(key: string, face: Panel, x: number, y: number, w: number, h: number, ink: Ink, t?: Transform) {
    this.shape(key, face, x, y, w, h, { shape: 'rect', ...style(ink) }, t)
  }
  disc(key: string, face: Panel, x: number, y: number, w: number, ink: Ink, t?: Transform) {
    this.shape(key, face, x, y, w, w * printRatios[face], { shape: 'ellipse', ...style(ink) }, t)
  }
  oval(key: string, face: Panel, x: number, y: number, w: number, h: number, ink: Ink, t?: Transform) {
    this.shape(key, face, x, y, w, h, { shape: 'ellipse', ...style(ink) }, t)
  }
  path(key: string, face: Panel, points: Segment[], ink: Ink, t?: Transform) {
    const xs: number[] = [],
      ys: number[] = []
    for (const step of points)
      for (let i = 0; i < step.length; i += 2) {
        xs.push(step[i])
        ys.push(step[i + 1])
      }
    const l = Math.min(...xs),
      r = Math.max(...xs),
      a = Math.min(...ys),
      b = Math.max(...ys)
    const w = Math.max(0.005, r - l),
      h = Math.max(0.005, b - a)
    const cx = (r + l) / 2,
      cy = (b + a) / 2
    const uv = (x: number, y: number) => ({ x: (x - cx) / w + 0.5, y: (y - cy) / h + 0.5 })
    let nodes: VectorNode[] = []
    for (const pt of points) {
      if (pt.length === 2) nodes.push(uv(...pt))
      else {
        nodes[nodes.length - 1].out = uv(pt[0], pt[1])
        nodes.push({ ...uv(pt[4], pt[5]), in: uv(pt[2], pt[3]) })
      }
    }
    const vector = style(ink)
    const closed = !!vector.fill
    const last = nodes[nodes.length - 1]
    if (closed && last.x === nodes[0].x && last.y === nodes[0].y) {
      if (last.in) nodes[0].in = last.in
      nodes.pop()
      // A leaf has two curved edges. Split one exactly so its editable
      // path has three distinct anchors instead of two coincident ends.
      if (nodes.length === 2) nodes = splitCurve(nodes, 0, 0.5)
    }
    this.shape(
      key,
      face,
      cx,
      cy,
      w,
      h,
      {
        shape: 'path',
        nodes,
        closed,
        ...vector,
        ...(vector.strokeWidth ? { strokeWidth: vector.strokeWidth / w } : {}),
      },
      t,
    )
  }
  line(key: string, face: Panel, points: Segment[], stroke: string, weight: number, t?: Transform) {
    this.path(key, face, points, { stroke, strokeWidth: weight }, t)
  }
  text(
    key: string,
    face: Panel,
    text: string,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    options: Letters = {},
  ) {
    this.add(
      key,
      textDecal(text, face, {
        x,
        y,
        width: w,
        ratio: (w * printRatios[face]) / h,
        color,
        font: 'narrow',
        ...options,
      }),
    )
  }
  portrait(x: number, y: number, width: number, t: Transform = {}) {
    const a = assetById(this.project.hero)
    if (!a || a.type !== 'hero' || !a.focus) throw new Error('Missing showcase portrait: ' + this.entry.id)
    const d = imageDecal(a, { face: 'left', x, y }, width)
    Object.assign(d, pivotTransform(a, d, { x, y, width, ...t }), { slot: 'main' })
    this.add('portrait', d)
  }
}
