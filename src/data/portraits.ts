import type { Asset, Project } from '../studio/types'

// These are new illustrations. Preserve the old pictures under stable IDs
// for saved work, including the original portrait's size and focal point.
export const archiveKeys = ['lily', 'yae', 'acheron', 'ellen', 'firefly']
export const priorPortrait = (key: string) => (archiveKeys.includes(key) ? 'v1-' + key : key)
export function restorePortraits<T extends Project>(project: T): T {
  if (project.artRevision === 2) return project
  return {
    ...project,
    artRevision: 2,
    hero: priorPortrait(project.hero),
    layers: project.layers.map((l) =>
      l.kind === 'image' ? { ...l, assetId: priorPortrait(l.assetId) } : l,
    ),
    ...(project.focuses
      ? { focuses: project.focuses.map((f) => ({ ...f, assetId: priorPortrait(f.assetId) })) }
      : {}),
  }
}

type Artwork = Omit<Asset, 'type' | 'image' | 'thumb'>
export type Portrait = Pick<Artwork, 'width' | 'height' | 'focus' | 'eyes'>
export const details: Record<string, Portrait> = {
  firefly: {
    width: 1536,
    height: 1024,
    focus: [0.381, 0.324, 0.214],
    eyes: [
      [0.3379, 0.3516],
      [0.4238, 0.2969],
    ],
  },
  si: {
    width: 1536,
    height: 1024,
    focus: [0.65625, 0.43115, 0.215],
    eyes: [
      [0.6074, 0.4473],
      [0.7051, 0.415],
    ],
  },
  ellen: {
    width: 1254,
    height: 1254,
    focus: [0.3544, 0.359, 0.37],
    eyes: [
      [0.2865, 0.3756],
      [0.4224, 0.3424],
    ],
  },
  acheron: { width: 1672, height: 941, focus: [0.379, 0.421, 0.27], eyes: [[0.33313, 0.3831]] },
  lily: {
    width: 1774,
    height: 887,
    focus: [0.33371, 0.41995, 0.265],
    eyes: [
      [0.27227, 0.44532],
      [0.39515, 0.39459],
    ],
  },
  yae: {
    width: 1254,
    height: 1254,
    focus: [0.517, 0.392, 0.29],
    eyes: [
      [0.445, 0.404],
      [0.589, 0.38],
    ],
  },
}
export function portraitCollection(all: Artwork[], order: string[]) {
  const prior = (key: string) => all.find((a) => a.id === (key === 'si' ? 'ef-jsspsi' : key))!
  const newCards = order.map((id) => ({
    ...prior(id),
    id,
    ...details[id],
    ...(id === 'ellen' ? { contain: true } : {}),
    variant: 'illustration',
    src: 'https://github.com/simonsmh/ItaStudio/blob/main/DESIGN.md',
  }))
  const existing = all
    .filter((a) => !order.includes(a.id))
    .map((a) => (a.id === 'ef-jsspsi' ? { ...a, name: a.name + ' · 立绘' } : a))
  const archives = archiveKeys.map((id) => ({
    ...prior(id),
    id: 'v1-' + id,
    name: prior(id).name + ' · 初版',
  }))
  return [...newCards, ...existing, ...archives]
}
