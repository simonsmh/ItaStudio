// The existing character recommendations are intentionally independent of
// this opt-in collection. The five prints share a palette, never a template.
export const series = {
  vitesse: {
    name: '银湾廿七',
    palette: ['#153955', '#f4572e', '#f7d169'],
    badges: ['交叉方格旗', '廿七号圆标', '维修区识别条', '飞轮月桂'],
  },
  aerosol: {
    name: '巷口留声',
    palette: ['#5324b5', '#f43379', '#ccf43e'],
    badges: ['高压喷罐', '怪笑花', '疾书箭头', '街头音箱'],
  },
  iris: {
    name: '鸢尾长廊',
    palette: ['#123e48', '#9b5294', '#efc577'],
    badges: ['鸢尾花冠', '珐琅蜻蜓', '金藤卷草', '孔雀翎眼'],
  },
  vectoring: {
    name: '钛翼切流',
    palette: ['#303b4f', '#ed521e', '#a8ece6'],
    badges: ['斜切锁扣', '矢量风扇', '层叠风腮', '蜂格风口'],
  },
  estuary: {
    name: '汐岬归鹤',
    palette: ['#183a69', '#d54a30', '#efbe72'],
    badges: ['卷浪潮头', '朱顶归鹤', '松岬流云', '折纸帆舟'],
  },
  herbarium: {
    name: '蓝晒藏叶',
    palette: ['#0d3277', '#2989af', '#b5e6cf'],
    badges: ['羽蕨标本', '银莲花影', '草甸穗序', '桉叶双枝'],
  },
  transit: {
    name: '落日环游',
    palette: ['#50205a', '#f6673b', '#ffd762'],
    badges: ['升空舱', '行星唱片', '环游航标', '落日沙丘'],
  },
  metropolis: {
    name: '都会金阶',
    palette: ['#1e243e', '#4e948e', '#e3b872'],
    badges: ['晨光扇窗', '都会尖塔', '流金风翼', '黑曜八角窗'],
  },
} as const
export type Series = keyof typeof series
export const seriesKeys = Object.keys(series) as Series[]
export const parts = ['side', 'hood', 'front', 'rear', 'roof'] as const
export type Part = (typeof parts)[number]
export const pageHeight: Record<Part, number> = { side: 250, hood: 750, front: 500, rear: 500, roof: 1500 }
export const badgeId = (style: Series, i: number) => 'ita-at-' + style + '-' + (i + 1)
export const panelId = (style: Series, part: Part) =>
  part === 'side' ? 'ita-wrap-at-' + style : 'ita-at-' + style + '-' + part
