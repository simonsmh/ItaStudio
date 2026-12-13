import type { Car, Project } from '../studio/types'

// Only built-in meshes audited against the decoded paint channel. Source
// sheets are a separate file format. They never replace a GLB's own TEXCOORD_0
// or ItaStudio's v1 projected layout. Freeze the method for each released ID.
export interface SourceUVProfile {
  channel: 0
  method: 'islands'
  version: 1
  splitCenter: boolean
}

const islands: SourceUVProfile = { channel: 0, method: 'islands', version: 1, splitCenter: false }
const split: SourceUVProfile = { ...islands, splitCenter: true }
const profiles = new Map<string, SourceUVProfile>([
  ['180sx', islands],
  ['190e', islands],
  ['a45', islands],
  ['a7', split],
  ['abarth500', islands],
  ['aventador', split],
  ['celica', islands],
  ['civic', islands],
  ['civic-ek9', split],
  ['cx5', split],
  ['db11', islands],
  ['e-w212', islands],
  ['e63-wagon', islands],
  ['etron', islands],
  ['evo', islands],
  ['evoque', islands],
  ['golf', split],
  ['gt3', islands],
  ['huracan', islands],
  ['mclaren-p1', islands],
  ['model3', islands],
  ['model3-2024-base', islands],
  ['model3-2024-performance', islands],
  ['model3-highland', islands],
  ['models-plaid', split],
  ['modelx', islands],
  ['modelx-2021', islands],
  ['mustang', islands],
  ['roadster', split],
  ['rs6', islands],
  ['skyline-c110', split],
  ['skyline-r32', split],
  ['su7', split],
  ['turbo', islands],
  ['urus', islands],
  ['xpeng-p7', islands],
  ['zeekr-7x', islands],
])

export function sourceUVProfile(car: Pick<Car, 'id' | 'source'>) {
  return car.source ? undefined : profiles.get(car.id)
}

// Only two layouts can be assigned at once. When both are source-based,
// use the original as the auxiliary pair; with studio/tesla those are always
// the primary pair. The mode is part of the GPU and CPU geometry cache key.
export type UVMode = 'native' | 'studio' | 'source' | 'combined'
export function vehicleUVMode(project: Pick<Project, 'skin' | 'carId'>): UVMode {
  const { skin } = project
  if (!skin || skin.carId !== project.carId) return 'native'
  const a = skin.layout ?? 'native',
    b = skin.oppositeLayout ?? a
  const source = a === 'source' || b === 'source'
  const studio = a === 'studio' || a === 'tesla' || b === 'studio' || b === 'tesla'
  return studio ? (source ? 'combined' : 'studio') : source ? 'source' : 'native'
}
