import { sourceUVProfile, vehicleUVMode } from './sourceUV'
import { editionPatterns, featured } from '../editions'
import { portraitCollection } from './portraits'
import { withLandmarks } from '../studio/subject'
import legacyMotifs from './legacy-motifs.json'
import raw from './art.json'
import arkArt from './ark-art.json'
import seriesArt from './series-art.json'
import arkStickers from './ark-stickers.json'
import seriesStickers from './series-stickers.json'
import { extraPatterns, extraStickers } from './motifs'
import tones from './motifs/tones.json'
import vehicles from './cars.json'
import { supportsTeslaUV } from '../engine/tesla'
import type { Asset, Car, Project, Focus, UVLayout } from '../studio/types'
export const gameLabels: Record<string, string> = {
  鸣潮: 'WUTHERING WAVES',
  原神: 'GENSHIN IMPACT',
  '崩坏：星穹铁道': 'HONKAI / STAR RAIL',
  绝区零: 'ZENLESS ZONE ZERO',
  崩坏3: 'HONKAI IMPACT 3RD',
  明日方舟: 'ARKNIGHTS',
  '明日方舟：终末地': 'ARKNIGHTS / ENDFIELD',
}
const archiveMotifs: Record<string, string> = {
  ...legacyMotifs,
  texas: 'ak-logo-penguin',
  amiya: 'ak-logo-rhodes',
  exusiai: 'ak-logo-penguin',
  skadi: 'ak-logo-abyssal',
  kaltsit: 'ak-logo-rhodes',
  perlica: 'ef-logo-endfield',
  chen: 'ef-logo-endfield',
  endmin: 'ef-logo-endfield',
  ardelia: 'ak-logo-rhodes',
}
type Entry = Omit<Asset, 'type' | 'image' | 'thumb'>
const colors: Record<string, string[]> = tones
const allArt: Entry[] = [...raw, ...seriesArt, ...arkArt]
const artwork = portraitCollection(allArt, featured).map(withLandmarks)
const emblems: Entry[] = [...seriesStickers, ...arkStickers]
export const heroes: Asset[] = artwork.map((i) => ({
  ...i,
  colors: i.colors ?? colors[i.id] ?? colors[i.id === 'si' ? 'ef-jsspsi' : i.id.replace(/^v1-/, '')],
  motif: i.motif ?? archiveMotifs[i.id],
  type: 'hero',
  image: featured.includes(i.id)
    ? './art/portraits/' + i.id + '.webp'
    : './art/' + i.id.replace(/^v1-/, '') + '.webp',
  thumb: featured.includes(i.id)
    ? './art/portraits/' + i.id + '-thumb.webp'
    : './art/thumbs/' + i.id.replace(/^v1-/, '') + '.webp',
}))
const originalStickers: Asset[] = (
  [
    ['lily-chibi', '莉莉 · 花语', '鸣潮', 479, 504],
    ['flower', '白百合', '花卉', 1268, 1240],
    ['yae-chibi', '八重神子 · 小狐', '原神', 489, 511],
    ['sakura', '春樱', '花卉', 443, 471],
    ['raiden-chibi', '雷电将军 · 团子', '原神', 462, 500],
    ['butterfly', '蝶翼', '装饰', 486, 440],
    ['star', '星芒', '装饰', 429, 408],
  ] as const
).map(([id, name, game, width, height]) => ({
  id,
  name,
  game,
  type: 'sticker',
  width,
  height,
  image: './stickers/' + id + '.webp',
  thumb: './stickers/' + id + '.webp',
}))
export const stickers: Asset[] = [
  ...originalStickers,
  ...extraStickers,
  ...emblems.map<Asset>((item) => ({
    ...item,
    type: 'sticker',
    image: './stickers/' + item.id + '.webp',
    thumb: './stickers/thumbs/' + item.id + '.webp',
  })),
]
const originalPatterns: Asset[] = (
  [
    ['shards', '棱镜', '速度线', 4],
    ['ribbon', '极光', '流线', 4],
    ['bolt', '电弧', '光效', 3],
    ['crown', '花冠', '徽记', 4 / 3],
    ['sprint', '疾驰', '条纹', 3.4],
    ['hex', '六角网', '底纹', 2],
    ['stars', '星轨', '光效', 3],
    ['flag', '方格旗', '赛车', 2.6],
  ] as const
).map(([id, name, game, ratio]) => ({
  id,
  name,
  game,
  type: 'pattern',
  width: ratio * 512,
  height: 512,
  image: '',
  thumb: '',
}))
export const patterns: Asset[] = [...originalPatterns, ...extraPatterns, ...editionPatterns]
export const cars: Car[] = vehicles
for (const sticker of stickers) sticker.colors ??= colors[sticker.id]
const index = new Map([...heroes, ...stickers, ...patterns].map((a) => [a.id, a]))
// Preserve early private-preview projects after correcting a catalog key.
index.set('chixia', index.get('sirin')!)
const overrides = new WeakMap<Focus, { source: Asset; asset: Asset }>()
export function assetById(id: string, p?: Pick<Project, 'uploads' | 'focuses'>) {
  const source = index.get(id) ?? p?.uploads.find((a) => a.id === id)
  const point = p?.focuses?.find((f) => f.assetId === id)
  if (!source || !point) return source
  const saved = overrides.get(point)
  if (saved?.source === source) return saved.asset
  const asset = { ...source, eyes: undefined, focus: [point.x, point.y, point.width] }
  overrides.set(point, { source, asset })
  return asset
}
export const carById = (p: Pick<Project, 'carId' | 'cars'>) =>
  cars.find((c) => c.id === p.carId) ?? p.cars.find((c) => c.id === p.carId) ?? cars[0]
export function usesStudioUV(project: Pick<Project, 'skin' | 'carId'>) {
  const mode = vehicleUVMode(project)
  return mode === 'studio' || mode === 'combined'
}
// The model's original texture coordinates (including legacy projects).
// Every paint mesh can also be unwrapped to an independent ItaStudio UV set.
export function supportsSkin(car: Car) {
  return car.nativeUV ?? !['nsx', 'amg', 'r8', 'taycan'].includes(car.id)
}
export function layoutsFor(car: Car): UVLayout[] {
  const layouts: UVLayout[] = ['studio']
  if (supportsTeslaUV(car.id)) layouts.push('tesla')
  if (supportsSkin(car)) layouts.push('native')
  if (sourceUVProfile(car)) layouts.push('source')
  return layouts
}
