// Shared by document validation, point-of-import validation and WebMCP.
// "source" is an independent layout contract, never a fallback for "native".
import { sourceUVProfile } from '../data/sourceUV'
import type { Car, UVLayout } from './types'

export function checkSourceUV(car: Car | undefined, layout: UVLayout | undefined) {
  if (layout === 'source' && (!car || !sourceUVProfile(car))) throw Error('贴图与车型或 UV 模板不匹配')
}

export function sourceUVInfo(car: Car) {
  const profile = sourceUVProfile(car)
  if (!profile) return {}
  return { sourceUV: { ...profile, layout: 'source' as const } }
}
