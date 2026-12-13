import type { CameraSettings } from '../engine/roads/exposure'
import type { WheelCalibration } from './wheelCalibration'
import type { ProjectFont } from './fonts'
import type { LayerEffects } from './layerEffects'
import type { VectorSpec } from './vector'
import type { PaintEffect } from '../engine/paintEffect'
import type { StudioRig } from '../engine/roads/studioRig'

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
  | 'gallery'
  | 'versions'
  | 'share'
  | 'concepts'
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
export const uvLayouts = ['studio', 'native', 'tesla', 'source'] as const
export type UVLayout = (typeof uvLayouts)[number]
export const uvNames: Record<UVLayout, string> = {
  studio: 'ItaStudio 展开图',
  native: '模型自带 UV',
  source: '源 UV 重排',
  tesla: 'Tesla Paint Shop',
}
export type UVSide = 'left' | 'right'
export interface Skin {
  carId: string
  assetId: string
  opacity: number
  layout?: UVLayout
  // A legacy or whole-car file has neither field. A split assignment can
  // refer to the same asset on both sides without duplicating its pixels.
  side?: UVSide
  oppositeId?: string
  // Omitted on legacy/shared assignments and when both settings match.
  oppositeLayout?: UVLayout
  oppositeOpacity?: number
}
export const skinOn = (skin: Skin | undefined, side: UVSide) =>
  !skin?.side || skin.side === side ? skin?.assetId : skin.oppositeId

export const skinLayoutOn = (skin: Skin, side: UVSide): UVLayout =>
  (skin.side && skin.side !== side && skin.oppositeLayout) || skin.layout || 'native'
export function skinOpacityOn(skin: Skin | undefined, side: UVSide) {
  if (!skin || !skinOn(skin, side)) return 0
  return skin.side && skin.side !== side ? (skin.oppositeOpacity ?? skin.opacity) : skin.opacity
}
// When a split mixes an original GLB with an unwrapped texture the geometry
// carries both coordinate pairs. Select per fragment, even on the centerline.
export function nativeUVSide(skin?: Skin) {
  if (!skin?.oppositeId || !skin.side || !skin.oppositeLayout) return 0
  const left = skinLayoutOn(skin, 'left')
  const right = skinLayoutOn(skin, 'right')
  const auxiliary = left === 'native' || right === 'native' ? 'native' : 'source'
  return (left === auxiliary ? 1 : 0) - (right === auxiliary ? 1 : 0)
}

// The renderers share this encoding. The sign identifies the primary side.
// 0 = shared texture, 1 = unpainted opposite half, 2 = independent texture.
export function skinChannel(skin?: Skin) {
  if (!skin?.side || skin.assetId === skin.oppositeId) return 0
  return (skin.side === 'left' ? 1 : -1) * (skin.oppositeId ? 2 : 1)
}
export interface Asset {
  /** Present for UV imports made after the multi-atlas editor was added. */
  uvLayout?: UVLayout
  uvCarId?: string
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
  paintEffect?: PaintEffect
  base: string
  primary: string
  accent: string
  line: string
  coat: number
  metal: number
  finish: Finish
}
export interface Environment extends CameraSettings {
  studio?: Partial<StudioRig>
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
  vector?: VectorSpec
  effects?: LayerEffects
  group?: string
  curve?: number
  fontId?: string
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
  /** A user's explicit change to an auto-generated layer. */
  edited?: true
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
  wheelCalibration?: WheelCalibration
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
  /** ID of the credited vehicle used as the basis for this approximate remodel. */
  derivedFrom?: string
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
  fonts?: ProjectFont[]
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
  skin?: Skin
  uploads: Asset[]
  cars: Car[]
}
export type SaveState = 'saving' | 'saved' | 'unsaved'
export interface State {
  multi?: string[]
  flat?: boolean
  project: Project
  pendingVehicle?: { id: string }
  selection: string | null
  face: Face
  favorites: string[]
  recent: string[]
  canUndo: boolean
  canRedo: boolean
  panel: Panel | null
  dialog: Dialog | null
  conceptAsset?: string
  conceptFace?: UVSide
  conceptPreview?: Project
  /** Opt-in for rendered previews. Session memory only, never serialized. */
  agentPreviewGrant?: { until: number }
  uvTarget?: UVSide
  uvPreset?: UVLayout
  uvExisting?: string
  uvBake?: boolean
  exportTemplate?: string
  galleryEntry?: string
  presetEntry?: string
  focusPivot?: { id: string; enabled: boolean }
  paletteEntry?: { id: string; variant: 'theme' | Scheme }
  preview: boolean
  save: SaveState
  saveConflict?: boolean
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
// front, hood and roof are viewed from the nose. Only the rear view
// reverses the lateral coordinate. The sign matches the fragment shader.
export function halfAt(point: SurfacePoint): UVSide {
  if (point.face === 'left' || point.face === 'right') return point.face
  return (point.face === 'rear' ? point.x <= 0.5 : point.x >= 0.5) ? 'left' : 'right'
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
export function checkMediaSize(p: Pick<Project, 'uploads' | 'cars' | 'fonts'>) {
  const bytes =
    (p.fonts?.reduce((n, f) => n + f.data.length, 0) ?? 0) +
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
