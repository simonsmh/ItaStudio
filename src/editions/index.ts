import type { Asset, Paint } from '../studio/types'
import type { Edition, Part } from './spec'
import lily from './lily'
import yae from './yae'
import acheron from './acheron'
import ellen from './ellen'
import firefly from './firefly'
import si from './si'

export type StudioEdition = Edition & { id: string; hero: string; artId: string }
const lineUp: [string, string, Edition][] = [
  ['lily', 'lily', lily],
  ['yae', 'yae', yae],
  ['acheron', 'acheron', acheron],
  ['ellen', 'ellen', ellen],
  ['firefly', 'firefly', firefly],
  ['si', 'si', si],
]
export const featured = lineUp.map(([, hero]) => hero)
export const editions: StudioEdition[] = lineUp.map(([key, hero, def]) => ({
  ...def,
  id: 'ed-' + key,
  hero,
  artId: def.artId ?? hero,
}))
export const editionById = (id: string | undefined) => editions.find((e) => e.id === id)
export const editionForHero = (id: string) => editions.find((e) => e.hero === id)
export function editionFromURL(search: string) {
  const key = new URLSearchParams(search).get('edition')
  if (!key) return
  return editionById(key.startsWith('ed-') ? key : 'ed-' + key)
}

// Never share the active draft, local uploads, or existing URL parameters.
export function editionLink(base: string, id: string) {
  const e = editionById(id)
  if (!e) throw Error('只能分享精选整车方案')
  const url = new URL('.', base)
  url.username = url.password = ''
  url.searchParams.set('edition', e.id.slice(3))
  return url.href
}

// Mark graphic wordmarks separately from ornamental art. This also protects
// the reading direction when a user drags a single badge onto the car.
export const readablePatterns = new Set(
  editions.flatMap((e) => e.layers.flatMap((l) => (l.readable && l.part ? [e.id + '-' + l.part] : []))),
)
const parts = new Map<string, Part>()
export const editionPatterns: Asset[] = editions.flatMap((e) =>
  Object.entries(e.parts).map(([part, pattern]): Asset => {
    const id = e.id + '-' + part
    parts.set(id, pattern)
    return {
      id,
      name: pattern.name,
      game: e.name,
      type: 'pattern',
      width: 1000 * pattern.ratio,
      height: 1000,
      image: '',
      thumb: '',
    }
  }),
)
export function drawEdition(ctx: CanvasRenderingContext2D, id: string, p: Paint, w: number, h: number) {
  const part = parts.get(id)
  if (!part) return
  ctx.save()
  ctx.scale(w / 1000, (h * part.ratio) / 1000)
  part.draw(ctx, p)
  ctx.restore()
}
