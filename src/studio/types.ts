export const faces = ['left', 'right', 'hood', 'front', 'rear', 'roof'] as const
export const faceNames = {
  left: '左侧',
  right: '右侧',
  hood: '前盖',
  front: '前杠',
  rear: '车尾',
  roof: '车顶',
} as const
export type Face = (typeof faces)[number]
export const printRatios: Record<Face, number> = {
  left: 4,
  right: 4,
  hood: 4 / 3,
  front: 2,
  rear: 2,
  roof: 2 / 3,
}
export const finishes = ['gloss', 'satin', 'matte'] as const
export const finishNames = { gloss: '亮面', satin: '缎面', matte: '磨砂' } as const
export const weathers = ['sun', 'cloud', 'rain'] as const
export const schemes = ['contrast', 'analogous'] as const
export const layouts = ['sprint', 'flow', 'clean'] as const
export const views = ['free', 'left', 'right', 'front', 'rear', 'hood', 'roof', 'backCorner'] as const
export const viewNames = {
  free: '自由视角',
  left: '左侧视角',
  right: '右侧视角',
  front: '车头视角',
  rear: '车尾视角',
  hood: '前盖视角',
  roof: '俯视视角',
  backCorner: '后侧视角',
} as const
export type View = (typeof views)[number]
export type Weather = (typeof weathers)[number]
export type Finish = (typeof finishes)[number]
export type Scheme = (typeof schemes)[number]
export type Layout = (typeof layouts)[number]
export type Panel =
  'library' | 'layers' | 'text' | 'paint' | 'scene' | 'vehicles' | 'auto' | 'agent' | 'credits' | 'help'
export type Dialog =
  | 'presets'
  | 'palette'
  | 'export'
  | 'import'
  | 'new'
  | 'vehicleImport'
  | 'transfer'
  | 'rename'
  | 'proof'
  | 'compare'
export type Source = 'hero' | 'sticker' | 'custom' | 'pattern' | 'skin'
export interface Asset {
  id: string
  name: string
  game: string
  type: Source
  width: number
  height: number
  image: string
  thumb: string
  label?: string
  src?: string
  focus?: number[]
  eyes?: number[][]
  /** Prefer a complete silhouette for die-cut or full-body art. */
  contain?: boolean
  colors?: string[]
  variant?: string
  motif?: string
}
export const wheelStyles = ['stock', 'five', 'split', 'mesh', 'aero', 'rally'] as const
export const wheelFinishes = ['satin', 'polished', 'matte'] as const
export type WheelStyle = (typeof wheelStyles)[number]
export type WheelFinish = (typeof wheelFinishes)[number]
export interface WheelSpec {
  style: WheelStyle
  color?: string
  finish: WheelFinish
}
export interface Paint {
  base: string
  primary: string
  accent: string
  line: string
  coat: number
  metal: number
  finish: Finish
}
export interface Environment {
  setting: 'model'
  time?: 'day' | 'night' | 'dawn'
  roadPosition?: number
  roadLane?: number
  backgroundBlur?: number
  scene: string
  weather: Weather
  exposure: number
  wetness: number
  lights: boolean
  intensity: number
}
export interface Decal {
  id: string
  name: string
  kind: 'image' | 'text' | 'pattern'
  face: Face
  assetId: string
  x: number
  y: number
  width: number
  ratio: number
  rotation: number
  opacity: number
  flipX: boolean
  flipY: boolean
  locked: boolean
  visible: boolean
  generated: boolean
  slot?: string
  // Before adapting generated artwork to another car. User edits establish a new anchor.
  fitOrigin?: { carId: string; x: number; y: number; width: number }
  text?: string
  subtitle?: string
  font?: 'race' | 'sans' | 'serif' | 'narrow'
  color?: string
  stroke?: string
  outline?: number
  spacing?: number
}
export interface Car {
  id: string
  make: string
  model: string
  series: string
  length: number
  width: number
  height: number
  triangles: number
  credit: { author: string; source: string; title: string; license: string }
  source?: string
  rotation?: number
  body?: string[]
  nativeUV?: boolean
}
export interface Settings {
  edition?: string
  kit?: string
  kitColors?: boolean
  mode: Layout
  scheme: Scheme
  mirror: boolean
  avoid: boolean
  recolor: boolean
  decoration: boolean
}
export type Focus = { assetId: string; x: number; y: number; width: number }
export interface Zone {
  id: string
  carId: string
  face: Face
  x: number
  y: number
  width: number
  height: number
  shape: 'rect' | 'ellipse'
}
export interface Project {
  version: 1
  artRevision?: 2
  name: string
  carId: string
  hero: string
  paint: Paint
  wheels?: WheelSpec
  scene: Environment
  zones?: Zone[]
  focuses?: Focus[]
  layers: Decal[]
  settings: Settings
  skin?: { assetId: string; opacity: number; carId: string }
  uploads: Asset[]
  cars: Car[]
}
export type SaveState = 'saving' | 'saved' | 'unsaved'
export interface State {
  project: Project
  selection: string | null
  face: Face
  favorites: string[]
  recent: string[]
  canUndo: boolean
  canRedo: boolean
  panel: Panel | null
  dialog: Dialog | null
  exportTemplate?: string
  presetEntry?: string
  focusPivot?: { id: string; enabled: boolean }
  paletteEntry?: { id: string; variant: 'theme' | Scheme }
  preview: boolean
  save: SaveState
  ready: boolean
  tab: 'characters' | 'stickers' | 'uploads'
  mcp: string
  notice: { message: string; serial: number; error?: boolean } | null
}
export interface SurfacePoint {
  face: Face
  x: number
  y: number
}
export type CameraState = {
  angle: number
  pitch: number
  zoom: number
  panX: number
  panY: number
  view: View
}
export const viewFace = (view: View): Face => (view === 'free' || view === 'backCorner' ? 'left' : view)
export const maxFileBytes = 280 * 1024 * 1024
// Keep headroom for layer metadata, names, credits, and multi-byte characters
// in the JSON container. Media here are already encoded data URLs.
export function checkMediaSize(p: Pick<Project, 'uploads' | 'cars'>) {
  const bytes =
    p.uploads.reduce((n, a) => n + a.image.length + a.thumb.length, 0) +
    p.cars.reduce((n, c) => n + (c.source?.length || 0), 0)
  if (bytes > maxFileBytes - 12 * 1024 * 1024)
    throw Error('工程素材过大，请先移除未使用的导入文件。编码后的素材合计不能超过 268 MB')
  return bytes
}
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
export const isSide = (face: Face) => face === 'left' || face === 'right'
export const faceView = (face: Face): View => face
export const opposite = (face: Face): Face => (face === 'left' ? 'right' : 'left')
