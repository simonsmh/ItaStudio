import { z } from 'zod'
import { studioStyles } from '../engine/roads/studioRig'
import { priorPortrait, restorePortraits } from '../data/portraits'
import { newScene, scenes } from '../data/scenes'
import { weathers, type CameraState, type Environment, type Project } from './types'

// Both project files and IndexedDB used the same version 1 location shape.
// Only read legacy IDs. Discard proprietary media, unused camera controls and
// any other unknown fields before a design can reach the editor or WebMCP.
const id = z.string().min(1).max(100)
const proportion = z.number().min(0).max(1)
export const rigSchema = z.strictObject({
  preset: z.enum(studioStyles).optional(),
  width: proportion.optional(),
  angle: z.number().min(-180).max(180).optional(),
  fill: proportion.optional(),
  floor: proportion.optional(),
})
export const savedLocation = z.object({
  scene: z.object({
    scene: id,
    setting: z.enum(['model', 'photo']).optional(),
    time: z.enum(['day', 'dawn', 'night']).optional(),
    roadPosition: z.number().min(0).max(384).optional(),
    roadLane: z.number().min(-5.6).max(5.6).optional(),
    backgroundBlur: proportion.optional(),
    studio: rigSchema.optional(),
    weather: z.enum(weathers),
    exposure: z.number().min(-2).max(2),
    wetness: proportion,
    lights: z.boolean(),
    intensity: z.number().min(0.1).max(2),
  }),
  worlds: z.array(z.object({ id })).max(16).optional(),
})

type SavedLocation = z.infer<typeof savedLocation>
export function restoreScene({ scene, worlds }: SavedLocation): Environment {
  if (worlds?.some((item) => item.id === scene.scene)) {
    if (scenes.some((s) => s.id === scene.scene)) throw Error('旧工程场景编号与内置场景冲突')
    return newScene('studio')
  }
  const defaults = newScene(scene.scene)
  if (scene.setting === 'model') return { ...scene, setting: 'model' }
  const result = { ...defaults, ...scene, setting: 'model' as const }
  if (result.scene === 'studio') {
    result.weather = 'cloud'
    result.wetness = 0
  }
  return result
}

export const projectKey = 'itastudio:active:v1'
const migratedKey = 'itastudio:active:3d:v1'
type RecordV1 = {
  project: Omit<Project, 'scene'> & SavedLocation
  favorites: string[]
  recent: string[]
  camera?: CameraState
  poster?: { image: string; aspect: number }
}

// If a private scene library exists, leave the original record untouched.
// Saving the migrated design in a different slot also protects the original
// when quota is exhausted. Subsequent loads skip the old media altogether.
export async function readAutosave(read: (key: string) => Promise<RecordV1 | undefined>) {
  const migrated = await read(migratedKey)
  const saved = migrated ?? (await read(projectKey))
  const archived = !!saved?.project?.worlds?.length
  const key = migrated || archived ? migratedKey : projectKey
  if (saved?.project?.version !== 1) return { key }
  const { scene, worlds, ...data } = saved.project
  const restored = restoreScene(savedLocation.parse({ scene, worlds }))
  const currentPoster = scene.setting === 'model' && scene.scene === restored.scene && !archived
  return {
    key,
    design: {
      project: restorePortraits({ ...data, scene: restored }),
      favorites: data.artRevision === 2 ? saved.favorites : saved.favorites?.map(priorPortrait),
      recent: saved.recent,
      camera: saved.camera,
      poster: currentPoster ? saved.poster : undefined,
      archived,
    },
  }
}
