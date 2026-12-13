import { matchVehicle } from '../data/brands'
import { layoutsFor } from '../data/library'
import { teslaTemplates, paintShopId } from '../engine/tesla'
import { modelReadiness, type ModelGrade } from './modelReadiness'
import type { Car, UVLayout } from './types'

export interface FleetPreferences {
  favorites: string[]
  recent: string[]
}
export const fleetStorageKey = 'itastudio:fleet:v1'
export const recentLimit = 12
const favoriteLimit = 512
export type FleetScope = 'all' | 'favorites' | 'recent'
export type FleetLayout = UVLayout
export interface FleetFilters {
  make: string
  search: string
  grade: ModelGrade | ''
  scope: FleetScope
  uv: FleetLayout
}

function ids(value: unknown, limit: number) {
  if (!Array.isArray(value)) return []
  const result = new Set<string>()
  for (const item of value) {
    if (typeof item === 'string' && item.length > 0 && item.length <= 96) result.add(item)
    if (result.size >= limit) break
  }
  return Array.from(result)
}

export function parseFleetPreferences(raw: string | null): FleetPreferences {
  try {
    const value = raw && raw.length < 128 * 1024 ? JSON.parse(raw) : null
    return { favorites: ids(value?.favorites, favoriteLimit), recent: ids(value?.recent, recentLimit) }
  } catch {
    return { favorites: [], recent: [] }
  }
}

export function visitVehicle(prefs: FleetPreferences, id: string): FleetPreferences {
  return id === prefs.recent[0] ? prefs : { ...prefs, recent: ids([id, ...prefs.recent], recentLimit) }
}

export function favoriteVehicle(prefs: FleetPreferences, id: string): FleetPreferences {
  const { favorites } = prefs
  return {
    ...prefs,
    favorites: favorites.includes(id)
      ? favorites.filter((key) => key !== id)
      : ids([id, ...favorites], favoriteLimit),
  }
}

function teslaOrder(id: string) {
  const i = teslaTemplates.findIndex((t) => t.id === paintShopId(id) || t.carId === id)
  return i < 0 ? Infinity : i
}

export function indexFleet(cars: readonly Car[]) {
  const brands = new Map<string, number>()
  const items = cars.map((car) => {
    brands.set(car.make, (brands.get(car.make) ?? 0) + 1)
    return { car, report: modelReadiness(car), layouts: layoutsFor(car) }
  })
  return { items, brands: [...brands].sort(([a], [b]) => a.localeCompare(b, 'en')) }
}

/** Query a copy. A recent list keeps its MRU order even for Tesla templates. */
export function browseFleet(
  entries: ReturnType<typeof indexFleet>['items'],
  filters: FleetFilters,
  prefs: FleetPreferences,
) {
  const { make, search, scope, grade, uv } = filters
  const subset = scope === 'recent' ? prefs.recent : scope === 'favorites' ? prefs.favorites : null
  const scoped = entries.filter(
    ({ car }) =>
      (!make || car.make === make) && (!subset || subset.includes(car.id)) && matchVehicle(car, search),
  )
  const catalog = scoped.filter(({ report }) => !grade || report.grade === grade)
  const counts = { studio: 0, native: 0, tesla: 0, source: 0 }
  for (const item of catalog) for (const layout of item.layouts) ++counts[layout]
  const list = catalog.filter(({ layouts }) => layouts.some((x) => x === uv))
  if (scope === 'recent')
    list.sort((a, b) => prefs.recent.indexOf(a.car.id) - prefs.recent.indexOf(b.car.id))
  else if (make === 'Tesla' || uv === 'tesla' || list.every((c) => c.car.make === 'Tesla')) {
    list.sort((a, b) => teslaOrder(a.car.id) - teslaOrder(b.car.id))
  }
  return { list, counts }
}
