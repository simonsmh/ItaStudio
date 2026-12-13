import { editions, editionById } from '../editions'
import { assetById, carById, cars } from '../data/library'
import { matchMotifs } from '../data/motifs'
import { newScene, sceneInfo } from '../data/scenes'
import { loadGuide } from '../engine/guides'
import { loadPrintAssets, titleInk } from '../engine/print'
import { applyEdition, applyLayout, defaults, projectTemplate } from './layout'
import type { Finish, Layout, Project, Weather } from './types'

export type PresetTarget = 'wrap' | 'design'
type Direction = [
  id: string,
  name: string,
  art: string,
  car: string,
  route: string,
  station: number,
  time: 'day' | 'dawn' | 'night',
  weather: Weather,
  finish: Finish,
  base: string,
  mode: Layout,
  exposure: number,
]

// Each combination is a recipe, not a rendered texture. The normal layout
// engine solves for the actual car and preserves editable sources and slots.
const combinations: Direction[] = [
  [
    'supernova',
    '星轨折射',
    'hsr-the-herta',
    'su7',
    'neon',
    10,
    'night',
    'rain',
    'gloss',
    '#f1f0ff',
    'sprint',
    0.15,
  ],
  ['tide', '潮汐蓝', 'furina', 'taycan', 'coast', 47, 'day', 'sun', 'gloss', '#eaf7ff', 'flow', -0.05],
  ['ember', '余烬', 'ef-908e20', 'gtr', 'shop', 18, 'night', 'cloud', 'satin', '#2d2029', 'sprint', 0.36],
  [
    'crystal',
    '雪线',
    'zzz-hoshimi-miyabi',
    'skyline-r34',
    'alps',
    41,
    'day',
    'sun',
    'gloss',
    '#eaf9ff',
    'sprint',
    -0.12,
  ],
  [
    'sakura',
    '樱花电台',
    'hi3-elysia-121974',
    'mini',
    'alley',
    58,
    'dawn',
    'sun',
    'satin',
    '#fff0f5',
    'flow',
    0.04,
  ],
  [
    'redline',
    '红线',
    'ak-e2-1028',
    'm3-e46',
    'city',
    29,
    'night',
    'rain',
    'gloss',
    '#eae4dc',
    'sprint',
    0.2,
  ],
  [
    'seafoam',
    '海风来信',
    'wu-shorekeeper-splash',
    'xpeng-p7',
    'beach',
    48,
    'dawn',
    'sun',
    'satin',
    '#e7fffd',
    'flow',
    0,
  ],
  [
    'whisper',
    '午夜铃兰',
    'lily-splash',
    'model3',
    'bund',
    26,
    'night',
    'rain',
    'gloss',
    '#fbf6ff',
    'sprint',
    0.14,
  ],
  ['paper', '朱砂', 'hutao', 'rx7', 'square', 71, 'night', 'cloud', 'gloss', '#fff1d9', 'flow', 0.15],
  [
    'afterglow',
    '萤火',
    'firefly-full',
    'nsx',
    'towers',
    13,
    'night',
    'rain',
    'gloss',
    '#142939',
    'sprint',
    0.28,
  ],
  ['pilot', '远征', 'ak-e2-2', 'defender', 'hills', 89, 'day', 'cloud', 'matte', '#f0ecdb', 'sprint', 0.07],
  ['ice', '冰川薄荷', 'ef-1347f4', 'rs6', 'coast', 20, 'day', 'sun', 'matte', '#e6e9fb', 'flow', -0.12],
  [
    'abyss',
    '暗潮',
    'ellen-full',
    'supra-a80',
    'neon',
    69,
    'night',
    'rain',
    'satin',
    '#121c35',
    'flow',
    0.3,
  ],
  [
    'moon',
    '月冕',
    'hi3-kiana-kaslana-121991',
    'gt3',
    'studio',
    0,
    'day',
    'cloud',
    'gloss',
    '#faf8ff',
    'sprint',
    0.04,
  ],
]
const standardPresets = combinations.map(
  ([id, name, art, carId, route, roadPosition, time, weather, finish, base, mode, exposure]) => {
    const hero = assetById(art)
    const car = cars.find((c) => c.id === carId)
    if (!hero || !car) throw Error('缺少方案素材 ' + id)
    const kit = matchMotifs(hero)
    return {
      id,
      name,
      assetId: art,
      character: hero.name,
      game: hero.game,
      carId,
      vehicle: car.make + ' ' + car.model,
      route,
      location: sceneInfo(route).name,
      roadPosition,
      time,
      weather,
      finish,
      base,
      mode,
      exposure,
      kit: kit.id,
      palette: kit.palette,
      thumb: './presets/' + id + '.webp',
    }
  },
)
export const editionPresets = editions.map((e) => {
  const hero = assetById(e.hero)!
  const { base, primary, accent, line, finish } = e.paint
  const studio = newScene('studio')
  return {
    id: e.id,
    name: e.name,
    assetId: e.hero,
    character: hero.name,
    game: hero.game,
    carId: 'model3',
    vehicle: 'Tesla Model 3',
    route: 'studio',
    location: sceneInfo('studio').name,
    roadPosition: 0,
    time: 'day' as const,
    weather: studio.weather,
    finish,
    base,
    mode: 'sprint' as const,
    exposure: studio.exposure,
    kit: e.id,
    palette: [primary, accent, line] as [string, string, string],
    thumb: './presets/' + e.id + '.webp',
    wheels: e.wheels,
    artId: e.artId,
  }
})
export const presets = [...editionPresets, ...standardPresets]
export function presetInfo(id: string) {
  const preset = presets.find((p) => p.id === id)
  if (!preset) throw Error('找不到这个车身方案')
  return preset
}

export function makePreset(p: Project, id: string, target: PresetTarget) {
  const edition = editionById(id)
  if (edition) return applyEdition(p, edition, target === 'design')
  const look = presetInfo(id)
  const full = target === 'design'
  const { uploads, cars, zones } = p
  const base: Project = full
    ? {
        ...projectTemplate(true),
        uploads,
        cars,
        zones,
        name: look.character.split(' · ')[0] + ' · ' + look.name,
        carId: look.carId,
        scene: {
          ...newScene(look.route),
          setting: 'model',
          time: look.time,
          roadPosition: look.roadPosition,
          backgroundBlur: 0.34,
          weather: look.weather,
          lights: look.time !== 'day',
          wetness:
            look.route === 'studio'
              ? 0
              : look.weather === 'rain'
                ? 0.87
                : look.weather === 'sun'
                  ? 0.04
                  : 0.18,
          exposure: look.exposure,
        },
      }
    : p
  const hero = assetById(look.assetId, base)!
  const next = applyLayout(
    base,
    hero,
    { ...defaults, mode: look.mode, recolor: false, kit: 'auto', kitColors: true },
    'left',
  )
  next.paint = { ...next.paint, base: look.base, finish: look.finish }
  return next
}
export async function preparePreset(p: Project, id: string, target: PresetTarget) {
  const look = presetInfo(id)
  const car = target === 'design' ? cars.find((c) => c.id === look.carId)! : carById(p)
  const guide = await loadGuide(car)
  if (!guide && !car.source) throw Error('无法读取车身分区，请重试')
  const next = makePreset(p, id, target)
  await loadPrintAssets(next)
  if (editionById(id)) return next
  const retained = new Set(p.layers.map((l) => l.id))
  next.layers = next.layers.map((l) =>
    l.slot === 'title' && !retained.has(l.id) ? { ...l, ...titleInk(next, l) } : l,
  )
  return next
}
