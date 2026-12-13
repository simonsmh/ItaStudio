import type { Environment, Panorama, Project } from '../studio/types'

export interface Scene {
  id: string
  name: string
  source: string
  weather: Environment['weather']
  time: 'night' | 'dawn' | 'day' | 'studio'
  yaw: number
  height: number
  radius?: number
  key: [number, number, number]
  color: string
  env: number
  wetness: number
}
export const scenes: Scene[] = [
  {
    id: 'neon',
    name: '霓虹街区',
    source: '',
    time: 'night',
    weather: 'rain',
    yaw: 0,
    height: 1,
    key: [-4, 6, 3],
    color: '#eeeaff',
    env: 0.82,
    wetness: 0.87,
  },
  {
    id: 'city',
    radius: 9.4,
    name: '外滩夜景',
    source: 'shanghai_bund',
    time: 'night',
    weather: 'sun',
    yaw: 0.569,
    height: 1.45,
    key: [-4, 4, 3],
    color: '#dae1ff',
    env: 0.53,
    wetness: 0.39,
  },
  {
    id: 'towers',
    radius: 12,
    name: '都市楼宇',
    source: 'modern_evening_street',
    time: 'day',
    weather: 'cloud',
    yaw: 0.585,
    height: 1.5,
    key: [2, 2.3, -3.96],
    color: '#dde8ff',
    env: 0.86,
    wetness: 0.12,
  },
  {
    id: 'coast',
    radius: 9.4,
    name: '海岸公路',
    source: 'cloudy_cliffside_road',
    time: 'day',
    weather: 'cloud',
    yaw: 0.246,
    height: 1.25,
    key: [-3, 6, 3],
    color: '#f5faff',
    env: 0.9,
    wetness: 0.08,
  },
  {
    id: 'hills',
    radius: 108,
    name: '山间公路',
    source: 'goegap_road',
    time: 'dawn',
    weather: 'sun',
    yaw: 0.52,
    height: 1.2,
    key: [4.32, 0.55, -2.46],
    color: '#ffdcaf',
    env: 0.65,
    wetness: 0,
  },
  {
    id: 'beach',
    radius: 85,
    name: '晨光海滩',
    source: 'umhlanga_sunrise',
    time: 'dawn',
    weather: 'sun',
    yaw: 0.605,
    height: 1.25,
    key: [2.48, 0.18, -4.34],
    color: '#ffce8c',
    env: 0.86,
    wetness: 0.32,
  },
  {
    id: 'square',
    radius: 10.3,
    name: '琥珀街巷',
    source: 'hansaplatz',
    time: 'night',
    weather: 'rain',
    yaw: 0.155,
    height: 1.42,
    key: [-3, 4, 4],
    color: '#ffdda0',
    env: 0.82,
    wetness: 0.82,
  },
  {
    id: 'bund',
    radius: 24,
    name: '滨江广场',
    source: 'shanghai_riverside',
    time: 'day',
    weather: 'sun',
    yaw: 0.112,
    height: 1.52,
    key: [-1.77, 1.74, 4.34],
    color: '#fff9ea',
    env: 0.73,
    wetness: 0.01,
  },
  {
    id: 'studio',
    radius: 12,
    name: '摄影棚',
    source: 'studio_small_08',
    time: 'studio',
    weather: 'cloud',
    yaw: 0.29,
    height: 2.9,
    key: [-5, 4, 2],
    color: '#ffffff',
    env: 0.65,
    wetness: 0.13,
  },
  {
    id: 'alley',
    radius: 8.1,
    name: '林荫街道',
    source: 'urban_street_01',
    time: 'day',
    weather: 'sun',
    yaw: 0.31,
    height: 1.75,
    key: [3.11, 3.79, -0.99],
    color: '#fff6ed',
    env: 0.8,
    wetness: 0.02,
  },
  {
    id: 'shop',
    radius: 10,
    name: '汽车工坊',
    source: 'autoshop_01',
    time: 'studio',
    weather: 'cloud',
    yaw: 0.261,
    height: 1.52,
    key: [-2, 6, 3],
    color: '#ffffff',
    env: 0.92,
    wetness: 0.06,
  },
  {
    id: 'alps',
    radius: 78,
    name: '阿尔卑斯',
    source: 'alps_field',
    time: 'day',
    weather: 'sun',
    yaw: 0.52,
    height: 1.4,
    key: [3.22, 3.36, -1.83],
    color: '#fff5e8',
    env: 0.8,
    wetness: 0,
  },
]
export const allScenes = (p: Pick<Project, 'worlds'>) => [...(p.worlds || []), ...scenes]
export function sceneInfo(id: string, p?: Pick<Project, 'worlds'>): Scene {
  const pano = p?.worlds?.find((l) => l.id === id)
  if (!pano) return scenes.find((s) => s.id === id) ?? scenes[0]
  return customScene(pano)
}
export function customScene({ time, id, name }: Panorama): Scene {
  const base = scenes.find(
    (s) => s.id === (time === 'studio' ? 'studio' : time === 'night' ? 'city' : 'alley'),
  )!
  return { ...base, id, name, source: '', yaw: 0.5, height: 1.55 }
}
export function newScene(id: string, p?: Pick<Project, 'worlds'>): Environment {
  const s = sceneInfo(id, p)
  return {
    scene: id,
    rotation: 0,
    backgroundBlur: 0,
    cameraHeight: s.height,
    weather: s.weather,
    wetness: s.wetness,
    exposure: 0,
    lights: s.time === 'night' || s.time === 'dawn',
    intensity: 1,
  }
}
