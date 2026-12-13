import { atelierPanels, atelierWraps } from './atelier/catalog'
import type { Asset } from '../../studio/types'

function pattern(id: string, name: string, game: string, ratio = 4): Asset {
  return {
    id: 'ita-' + id,
    name,
    game,
    type: 'pattern',
    width: 512 * ratio,
    height: 512,
    image: '',
    thumb: '',
  }
}

// A wrap covers the entire 4:1 panel. Strips also work independently on a
// hood, bumper or fender, and remain editable after the kit is applied.
const originalWraps = [
  pattern('wrap-nocturne', '月下百合', '整侧'),
  pattern('wrap-gt', '排位赛', '整侧'),
  pattern('wrap-tide', '汐见', '整侧'),
  pattern('wrap-orbit', '群星航迹', '整侧'),
  pattern('wrap-sakura', '晚樱花筏', '整侧'),
  pattern('wrap-storm', '雷切', '整侧'),
  pattern('wrap-prism', '幻棱折光', '整侧'),
  pattern('wrap-ridge', '雪峰等高线', '整侧'),
  pattern('wrap-alloy', '蜂巢装甲', '整侧'),
  pattern('wrap-trace', '速接回路', '整侧'),
  pattern('wrap-plume', '银翼', '整侧'),
  pattern('wrap-field', '干涉波', '整侧'),
  pattern('wrap-frost', '六花碎冰', '整侧'),
  pattern('wrap-brocade', '金箔织锦', '整侧'),
  pattern('wrap-fury', '燎原', '整侧'),
  pattern('wrap-club', '重低音', '整侧'),
]
export const wrapPatterns = [...originalWraps, ...atelierWraps]
export const extraPatterns = [
  ...originalWraps,
  pattern('garland', '花吹雪', '花卉', 3.5),
  pattern('audio', '相位', '音浪'),
  pattern('hexane', '碳链', '科技', 3),
  pattern('paws', '猫步', '萌宠', 3),
  pattern('laurel', '桂冠', '徽记', 1.5),
  pattern('silk', '流云丝带', '流线'),
  pattern('carbon', '斜纹碳纤', '底纹', 2),
  pattern('comic', '半调疾影', '速度线'),
  pattern('pixel', '失真像素', '底纹', 3),
  pattern('ellipse', '双星环', '光效', 2.5),
  pattern('afterburn', '尾焰', '速度线'),
  pattern('strada', '赛道三色', '赛车'),
  ...atelierWraps,
  ...atelierPanels,
]
