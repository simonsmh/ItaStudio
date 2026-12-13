import { heroes } from '../data/library'
import type { Colorway } from './colorways'

// A share link can only select a built-in recipe. Never include the active
// project, imported assets, page queries, account identifiers or custom URLs.
export function paletteFromURL(search: string): { id: string; variant: Colorway } | undefined {
  const query = new URLSearchParams(search)
  const id = query.get('palette')
  const variant = query.get('colorway') ?? 'theme'
  if (!id || id.length > 100 || !heroes.some((a) => a.id === id)) return
  if (variant !== 'theme' && variant !== 'contrast' && variant !== 'analogous') return
  return { id, variant }
}

export function paletteLink(base: string, id: string, variant: Colorway) {
  if (!heroes.some((a) => a.id === id)) throw Error('只能分享内置角色的配色')
  const url = new URL('.', base)
  url.username = url.password = ''
  url.searchParams.set('palette', id)
  url.searchParams.set('colorway', variant)
  return url.href
}
