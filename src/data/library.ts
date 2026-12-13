import raw from './art.json'
import vehicles from './cars.json'
import type { Asset, Car, Project, Focus } from '../studio/types'
export const gameLabels: Record<string, string> = {
  鸣潮: 'WUTHERING WAVES',
  原神: 'GENSHIN IMPACT',
  '崩坏：星穹铁道': 'HONKAI / STAR RAIL',
  绝区零: 'ZENLESS ZONE ZERO',
  崩坏3: 'HONKAI IMPACT 3RD',
  明日方舟: 'ARKNIGHTS',
  '明日方舟：终末地': 'ARKNIGHTS / ENDFIELD',
}
export const heroes: Asset[] = raw.map((i) => ({
  ...i,
  type: 'hero',
  image: './art/' + i.id + '.webp',
  thumb: './art/thumbs/' + i.id + '.webp',
}))
export const stickers: Asset[] = (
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
export const patterns: Asset[] = (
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
export const cars: Car[] = vehicles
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
  const asset = { ...source, focus: [point.x, point.y, point.width] }
  overrides.set(point, { source, asset })
  return asset
}
export const carById = (p: Pick<Project, 'carId' | 'cars'>) =>
  cars.find((c) => c.id === p.carId) ?? p.cars.find((c) => c.id === p.carId) ?? cars[0]
export function supportsSkin(car: Car) {
  return car.source ? car.nativeUV !== false : !['nsx', 'amg', 'r8', 'taycan'].includes(car.id)
}
