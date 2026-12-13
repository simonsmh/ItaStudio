import { workHash } from './publicRoute'
import vehicles from '../data/cars.json'
import { assetById, gameLabels } from '../data/library'
import { assetName, t as tr } from '../i18n'
import { showcases, getShowcase, type Showcase } from './showcase'
import { faceNames, type Face } from './types'

export type GalleryKind = 'all' | 'hero' | 'graphic'
export type GalleryFilter = { kind: GalleryKind; face: Face | 'all'; query: string }
export const unfiltered: GalleryFilter = { kind: 'all', face: 'all', query: '' }

const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{Z}\p{S}\s]/gu, '')
const index = (...fields: string[]) => fields.map(normalize).join('\0')

/** Record original and localized terms separately so the same work can be
 * found by a vehicle code, a translated name or the artist's original title. */
export function galleryEntry(work: Showcase, heroTerms: readonly string[] = []) {
  const car = vehicles.find((item) => item.id === work.carId)
  const vehicle = !car
    ? work.carId
    : car.model.toLowerCase().startsWith(car.make.toLowerCase() + ' ')
      ? car.model
      : car.make + ' ' + car.model
  const name = tr(work.name)
  const style = tr(work.style)
  const description = tr(work.description)
  const terms = index(
    work.id,
    work.carId,
    vehicle,
    car?.series ?? '',
    work.hero ?? '',
    ...heroTerms,
    work.name,
    name,
    work.style,
    style,
    ...work.colors,
  )
  const summary = index(work.description, description)
  const tips = work.tips.map((tip, sourceIndex) => {
    const title = tr(tip.title)
    const text = tr(tip.text)
    const faceName = tr(faceNames[tip.face])
    return {
      sourceIndex,
      face: tip.face,
      title,
      text,
      faceName,
      label: normalize(title).includes(normalize(faceName)) ? title : faceName + ' · ' + title,
      terms: index(tip.title, title, tip.text, text, faceNames[tip.face], faceName, tip.face),
    }
  })
  return { work, vehicle, name, style, description, terms, summary, tips }
}
export type GalleryEntry = ReturnType<typeof galleryEntry>

export type GalleryResult = {
  entry: GalleryEntry
  /** The original tip indices are passed through unchanged to the 3D view. */
  matches: number[]
  contextual: boolean
}

export function filterGallery(entries: readonly GalleryEntry[], filter: GalleryFilter): GalleryResult[] {
  const tokens = filter.query.trim().split(/\s+/u).map(normalize).filter(Boolean)
  const results: GalleryResult[] = []
  for (const entry of entries) {
    if (filter.kind !== 'all' && Boolean(entry.work.hero) !== (filter.kind === 'hero')) continue
    // A word in a caption can also name a specific technique. Prefer the
    // technique in that case, so its link still targets the right layer.
    const missing = tokens.filter(
      (token) =>
        !entry.terms.includes(token) &&
        (!entry.summary.includes(token) || entry.tips.some((tip) => tip.terms.includes(token))),
    )
    const contextual = filter.face !== 'all' || missing.length > 0
    // All tip-only terms and the optional face must describe the same layer.
    const matches = entry.tips
      .filter(
        (tip) =>
          (filter.face === 'all' || tip.face === filter.face) &&
          missing.every((token) => tip.terms.includes(token)),
      )
      .map((tip) => tip.sourceIndex)
    if (matches.length || !contextual) results.push({ entry, matches, contextual })
  }
  return results
}

export function catalog() {
  return showcases.map((work) => {
    const hero = work.hero ? assetById(work.hero) : undefined
    return galleryEntry(
      work,
      hero
        ? [
            hero.name,
            hero.label ?? '',
            assetName(hero),
            hero.game,
            tr(hero.game),
            gameLabels[hero.game] ?? '',
          ]
        : [],
    )
  })
}

// Translate the editing labels, but leave every printable glyph intact.
export async function localWork(id: string) {
  const raw = await getShowcase(id)
  return {
    ...raw,
    name: tr(raw.name),
    layers: raw.layers.map((l) => ({ ...l, name: l.name ? tr(l.name) : l.name })),
  }
}

export function findWorks(query: string, offset: number, limit: number) {
  const found = filterGallery(catalog(), { ...unfiltered, query })
  return {
    totalShowcases: found.length,
    nextOffset: found.length > offset + limit ? offset + limit : undefined,
    showcases: found.slice(offset, offset + limit).map(({ entry, contextual, matches }) => {
      const { work, vehicle, name, style, description, tips } = entry
      return {
        id: work.id,
        name,
        style,
        carId: work.carId,
        vehicle,
        hero: work.hero,
        colors: work.colors,
        description,
        fragment: workHash(work.id),
        tips: tips.map(({ title, text, face, sourceIndex }) => ({
          title,
          text,
          face,
          layerId: work.tips[sourceIndex].layerId,
          fragment: workHash(work.id, sourceIndex),
          ...(contextual && { matched: matches.includes(sourceIndex) }),
        })),
      }
    }),
  }
}
