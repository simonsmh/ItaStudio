import type { WheelHub } from '../../studio/wheelCalibration'
import * as T from 'three'
import type { WheelSpec } from '../../studio/types'
import type { Vehicle } from '../surfaces'
import { fitRim } from './fit'
import { wheelMetal, finishMetal } from './finish'
import { createRim, type RimStyle } from './geometry'

export type WheelPart = { mesh: T.Mesh; slot: number; wheel: number }
type Fit = ReturnType<typeof fitRim>
type Original = { mesh: T.Mesh; material: T.Material; role: 'tyre' | 'face' | 'other' }

// A small number of cars use one texture atlas for an entire wheel, tyre and
// rotor. Split by the actual local bead seat, never by global x/y position.
// Reuse the original attributes, UVs, normals and winding of the rubber.
function classify(mesh: T.Mesh, fit: Fit, side: number, tyreSlot: boolean, spokeSlot: boolean) {
  const g = mesh.geometry
  const indices = g.index!.array
  const position = g.getAttribute('position')
  const v = new T.Vector3()
  const groups = [[], [], []] as number[][]
  const r = fit.radius
  const cut = r * (spokeSlot ? 0.998 : 0.92)
  const spokeDepth = fit.rotorDepth ?? fit.depth - r * 0.32
  for (let i = 0; i < indices.length; i += 3) {
    let low = Infinity,
      high = 0,
      depth = -Infinity
    for (let j = i; j < i + 3; j++) {
      v.fromBufferAttribute(position, indices[j]).applyMatrix4(mesh.matrix)
      const d = v.x * v.x + v.y * v.y
      low = Math.min(low, d)
      high = Math.max(high, d)
      depth = Math.max(depth, v.z * side)
    }
    const tyre = tyreSlot && high >= cut * cut && low > 0.45 * r * r
    const painted = spokeSlot && high > 0.017 * r * r && depth > spokeDepth
    groups[tyre ? 0 : painted ? 1 : 2].push(indices[i], indices[i + 1], indices[i + 2])
  }
  return groups
}

export class Rims {
  private stock: Original[] = []
  private combined: T.Mesh[] = []
  private pieces: T.Mesh[] = []
  private kit: T.Mesh[] = []
  private finish: string | undefined
  private hue = '#aab0bb'
  private materials: { face: T.MeshStandardMaterial; trim: T.MeshStandardMaterial }
  private fits: Fit[]

  constructor(
    private car: Vehicle,
    private pivots: T.Group[],
    widths: number[],
    parts: WheelPart[],
    measured?: WheelHub[],
  ) {
    this.fits = measured
      ? measured.map(({ bead, depth }) => ({
          radius: bead,
          depth,
          sharedRubber: false,
          rotorDepth: undefined,
          isTyre: (slot: number) => slot === -2,
          isSpoke: (slot: number) => slot === -3,
        }))
      : widths.map((w, i) => fitRim(car.car.id, i >= 2, w))
    this.materials = {
      face: wheelMetal(car, 'rim-alloy'),
      trim: wheelMetal(car, 'rim-machined', true),
    }
    let largest = 0
    const save = (mesh: T.Mesh, role: Original['role']) => {
      const material = mesh.material as T.MeshStandardMaterial
      this.stock.push({ mesh, material, role })
      const n = mesh.geometry.index?.count ?? 0
      if (role === 'face' && n > largest) {
        this.hue = '#' + material.color.getHexString()
        largest = n
      }
    }
    for (const { mesh, slot, wheel } of parts) {
      const fit = this.fits[wheel % 4]
      const tyre = fit.isTyre(slot),
        face = fit.isSpoke(slot)
      if (wheel >= 4 || slot === -1) save(mesh, 'other')
      else if (slot === -2) save(mesh, 'tyre')
      else if ((tyre && (fit.sharedRubber || face)) || (face && fit.rotorDepth !== undefined)) {
        const groups = classify(mesh, fit, wheel % 2 ? -1 : 1, tyre, face)
        const roles = ['tyre', 'face', 'other'] as const
        if (groups.some((indices) => indices.length === mesh.geometry.index!.count)) {
          save(mesh, roles[groups.findIndex((indices) => indices.length)])
          continue
        }
        this.combined.push(mesh)
        groups.forEach((indices, j) => {
          if (!indices.length) return
          const copy = mesh.clone(false)
          const g = (copy.geometry = new T.BufferGeometry())
          for (const [name, attr] of Object.entries(mesh.geometry.attributes)) g.setAttribute(name, attr)
          g.setIndex(indices)
          g.boundingSphere = mesh.geometry.boundingSphere?.clone() ?? null
          this.pieces.push(copy)
          this.pivots[wheel].add(copy)
          save(copy, roles[j])
        })
      } else save(mesh, tyre ? 'tyre' : face ? 'face' : 'other')
    }
  }

  private removeKit() {
    const shapes = new Set<T.BufferGeometry>()
    for (const mesh of this.kit) {
      mesh.removeFromParent()
      shapes.add(mesh.geometry)
    }
    for (const g of shapes) g.dispose()
    this.kit.length = 0
  }

  private install(style: RimStyle) {
    const kit = createRim(style)
    for (let i = 0; i < 4; i++) {
      const { radius, depth } = this.fits[i]
      for (const name of ['face', 'trim', 'caliper'] as const) {
        const brake = name === 'caliper'
        const mesh = new T.Mesh(kit[name], this.materials[name === 'face' ? 'face' : 'trim'])
        mesh.name = kit[name].name
        mesh.position.z = (i % 2 ? -1 : 1) * depth
        mesh.scale.setScalar(radius)
        mesh.rotation.y = i % 2 ? Math.PI : 0
        if (brake && (i === 1 || i === 2)) mesh.rotation.z = Math.PI
        mesh.castShadow = mesh.receiveShadow = true
        mesh.updateMatrix()
        mesh.matrixAutoUpdate = false
        this.kit.push(mesh)
        this.pivots[brake ? i + 4 : i].add(mesh)
      }
    }
  }

  select(style?: WheelSpec['style']) {
    this.removeKit()
    const oem = !style || style === 'stock'
    // Some factory alloys were authored as open, two-sided shells.
    const side = oem ? T.DoubleSide : T.FrontSide
    if (this.materials.face.side !== side) {
      this.materials.face.side = side
      this.materials.face.needsUpdate = true
    }
    for (const mesh of this.combined) mesh.visible = !style
    for (const { mesh, material, role } of this.stock) {
      mesh.visible = oem || role === 'tyre'
      mesh.material = style === 'stock' && role === 'face' ? this.materials.face : material
    }
    if (!style) for (const mesh of this.pieces) mesh.visible = false
    if (style && style !== 'stock') this.install(style)
  }

  paint(spec: WheelSpec) {
    const color = spec.color ?? (spec.style === 'stock' ? this.hue : '#aab0bb')
    const key = color + spec.finish
    if (this.finish === key) return
    this.finish = key
    finishMetal(this.materials.face, color, spec.finish)
    this.car.wheelFinishRevision++
  }

  dispose() {
    this.removeKit()
    for (const mesh of this.pieces) mesh.geometry.dispose()
    this.materials.face.dispose()
    this.materials.trim.dispose()
  }
}
