import type { Environment } from '../studio/types'

export interface Scene {
  id: string
  name: string
  weather: Environment['weather']
  time: 'night' | 'dawn' | 'day' | 'studio'
  key: [number, number, number]
  color: string
  env: number
  wetness: number
}
export function dryVenue(id: string) {
  return id === 'studio' || id === 'garage' || id === 'showroom'
}
export const scenes: Scene[] = [
  {
    id: 'neon',
    name: '霓虹街区',
    time: 'night',
    weather: 'rain',
    key: [-4, 6, 3],
    color: '#eeeaff',
    env: 0.82,
    wetness: 0.87,
  },
  {
    id: 'city',
    name: '外滩夜景',
    time: 'night',
    weather: 'sun',
    key: [-4, 4, 3],
    color: '#dae1ff',
    env: 0.53,
    wetness: 0.39,
  },
  {
    id: 'towers',
    name: '都市楼宇',
    time: 'day',
    weather: 'cloud',
    key: [2, 2.3, -3.96],
    color: '#dde8ff',
    env: 0.86,
    wetness: 0.12,
  },
  {
    id: 'coast',
    name: '海岸公路',
    time: 'day',
    weather: 'cloud',
    key: [-3, 6, 3],
    color: '#f5faff',
    env: 0.9,
    wetness: 0.08,
  },
  {
    id: 'pass',
    name: '秋枫山道',
    time: 'day',
    weather: 'sun',
    key: [-4.4, 3.6, 1.62],
    color: '#ffe4c0',
    env: 0.91,
    wetness: 0,
  },
  {
    id: 'hills',
    name: '山间公路',
    time: 'dawn',
    weather: 'sun',
    key: [4.32, 0.55, -2.46],
    color: '#ffdcaf',
    env: 0.65,
    wetness: 0,
  },
  {
    id: 'beach',
    name: '晨光海滩',
    time: 'dawn',
    weather: 'sun',
    key: [2.48, 0.18, -4.34],
    color: '#ffce8c',
    env: 0.86,
    wetness: 0.32,
  },
  {
    id: 'square',
    name: '琥珀街巷',
    time: 'night',
    weather: 'rain',
    key: [-3, 4, 4],
    color: '#ffdda0',
    env: 0.82,
    wetness: 0.82,
  },
  {
    id: 'bund',
    name: '滨江广场',
    time: 'day',
    weather: 'sun',
    key: [-1.77, 1.74, 4.34],
    color: '#fff9ea',
    env: 0.73,
    wetness: 0.01,
  },
  {
    id: 'studio',
    name: '摄影棚',
    time: 'studio',
    weather: 'cloud',
    key: [-5, 4, 2],
    color: '#ffffff',
    env: 0.65,
    wetness: 0,
  },
  {
    id: 'alley',
    name: '林荫街道',
    time: 'day',
    weather: 'sun',
    key: [3.11, 3.79, -0.99],
    color: '#fff6ed',
    env: 0.8,
    wetness: 0.02,
  },
  {
    id: 'shop',
    name: '汽车工坊',
    time: 'studio',
    weather: 'cloud',
    key: [-2, 6, 3],
    color: '#ffffff',
    env: 0.92,
    wetness: 0.06,
  },
  {
    id: 'garage',
    name: '地下车库',
    time: 'night',
    weather: 'cloud',
    key: [-2, 6, 1],
    color: '#cfe3ef',
    env: 0.6,
    wetness: 0,
  },
  {
    id: 'showroom',
    name: '汽车展厅',
    time: 'day',
    weather: 'cloud',
    key: [2, 6, 1],
    color: '#f9efdf',
    env: 0.84,
    wetness: 0,
  },
  {
    id: 'pits',
    name: '赛道维修区',
    time: 'day',
    weather: 'sun',
    key: [-2.12, 4.1, 2.2],
    color: '#fff4ec',
    env: 0.84,
    wetness: 0.04,
  },
  {
    id: 'alps',
    name: '阿尔卑斯',
    time: 'day',
    weather: 'sun',
    key: [3.22, 3.36, -1.83],
    color: '#fff5e8',
    env: 0.8,
    wetness: 0,
  },
]
export function sceneInfo(id: string): Scene {
  const scene = scenes.find((s) => s.id === id)
  if (!scene) throw Error('找不到这个场景')
  return scene
}
export function newScene(id: string) {
  const s = sceneInfo(id)
  const studio = id === 'studio'
  return {
    setting: 'model',
    scene: id,
    time: s.time === 'studio' ? 'day' : s.time,
    roadPosition: 0,
    roadLane: dryVenue(id) ? 0 : -1.59,
    backgroundBlur: studio ? 0.24 : 0.32,
    weather: s.weather,
    wetness: s.wetness,
    exposure: studio ? 0.08 : 0,
    lights: s.time === 'night' || s.time === 'dawn',
    intensity: 1,
  } satisfies Environment
}
