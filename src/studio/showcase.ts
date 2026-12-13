import type { Face, Project, CameraState } from './types'

export type ShowcaseTip = {
  title: string
  text: string
  layerId: string
  face: Face
}

export type Showcase = {
  id: string
  name: string
  carId: string
  hero?: string
  style: string
  description: string
  colors: readonly string[]
  cover: string
  /** Studio camera azimuth and elevation, in degrees. */
  angle: [number, number]
  tips: readonly ShowcaseTip[]
}

// Metadata remains independent of Three and the full decal library. A card
// downloads a small studio exposure. The editable recipe loads on demand.
type Step = [face: Face, key: string, title: string, text: string]
type Entry = Omit<Showcase, 'tips' | 'cover'> & { tips: Step[] }
const entries: Entry[] = [
  {
    id: 'apex72',
    angle: [30, 10],
    name: '弯心 72',
    carId: 'gt3',
    style: '耐力赛车',
    colors: ['#f9ecd4', '#0b4b50', '#fa542e', '#161f27'],
    description: '车窗周围留出象牙白，深青腰带和橙红细线托住车门号码。偏置双带从前盖延伸到尾翼下方。',
    tips: [
      [
        'left',
        'number',
        '车门号码',
        '在「车身文字」中替换 72。缩放数字，留出一圈白边，缩小预览再检查一遍。',
      ],
      [
        'left',
        'belt',
        '上扬腰带',
        '在「平面编辑」中选择「编辑节点」。上移后轮前方的节点，让腰带顺着轮拱抬升。',
      ],
      ['hood', 'lead', '偏置双带', '横移前盖的宽带，给窄带留一道底漆。再从俯视角检查它与车顶的位置。'],
    ],
  },
  {
    id: 'dew',
    angle: [162, 7],
    name: '莉莉 · 晨露',
    carId: 'model3',
    hero: 'lily',
    style: '花卉留白',
    colors: ['#faf5ec', '#63529d', '#a7d8bd', '#ebaf6b'],
    description: '把莉莉的浅紫发梢留在后门，前门只放一枚字标。薄荷色叶片和细金线沿着白色车身舒展。',
    tips: [
      [
        'left',
        'portrait',
        '后门人像',
        '开启「围绕焦点变换」再缩放莉莉。双眼要低于把手，避开前后门之间的接缝。',
      ],
      ['left', 'stem', '叶脉长线', '拖动前门下方节点的手柄，改变金线的弧度。按住 Alt 可单独调整一侧。'],
      ['hood', 'petal', '前盖花瓣', '旋转这片花瓣，比较花朵朝车头和朝挡风玻璃时，留白的形状有何变化。'],
    ],
  },
  {
    id: 'crane',
    angle: [31, 12],
    name: '纸鹤',
    carId: '240z',
    style: '几何折纸',
    colors: ['#efece2', '#202b34', '#cc3925', '#ae8955'],
    description: '一轮朱日、一只展开的纸鹤。用深浅墨色区分折面，把长车头留给一条很细的金线。',
    tips: [
      ['left', 'sun', '朱日', '将红圆往后移一小段，让翅尖越过圆周。留意红圆与轮拱之间的空隙。'],
      ['left', 'wing', '折纸翼面', '用「编辑节点」拖动翼尖，再调整相邻的浅色折面，让两块共用一条边。'],
      ['roof', 'fold', '顶盖折线', '调节「笔宽」，在折线两侧留出底色。从俯视角比较车顶与前盖的疏密。'],
    ],
  },
  {
    id: 'wolf',
    angle: [-159, 8],
    name: '缄默德克萨斯 · 狼迹',
    carId: 'impreza',
    hero: 'ak-1028',
    style: '角色拉力赛',
    colors: ['#162544', '#425abb', '#daff5a', '#edf4ef'],
    description: '把银灰发色衬在深蓝底上，用荧光黄切开后轮上方的暗部。锐角和数字采用同一倾斜方向。',
    tips: [
      ['left', 'portrait', '银灰焦点', '将主图绕人物焦点轻微旋转，观察发梢和蓝色斜切块的交界。'],
      ['left', 'slash', '荧光切口', '调整荧光黄路径的后端节点，使尖角在后轮上方结束，避开眼睛。'],
      ['hood', 'race', '前盖赛号', '换成自己的两位数。从车头和俯视两个角度检查号码与引擎盖进气口的距离。'],
    ],
  },
  {
    id: 'fm86',
    angle: [151, 11],
    name: '日落电台',
    carId: 'ae86',
    style: '复古合成波',
    colors: ['#251535', '#7139a0', '#fa5986', '#ffb756'],
    description: '用紫色山脊挡住夕阳下沿，越靠近地平线，光带越窄。粉色网格呼应老式电台的刻度。',
    tips: [
      ['left', 'sun', '分段落日', '用「擦除」横向划过落日。让上方的光带宽一些，靠近山脊时逐渐收窄。'],
      ['left', 'ridge', '远山剪影', '向下移动山脊路径，看看露出多少太阳时最像黄昏。'],
      ['hood', 'dial', '电台刻度', '把 86.0 改成喜欢的频率，再同步两侧的数字。留出下方的细刻度。'],
    ],
  },
  {
    id: 'orbit',
    angle: [-22, 8],
    name: '流萤 · 星航',
    carId: 'db11',
    hero: 'firefly',
    style: '星轨弧字',
    colors: ['#123944', '#38b9ad', '#f0cb75', '#d7f9e9'],
    description: '金线环绕流萤掌心的光点，弧形字标沿着轨道展开。青绿光带在后轮上方收尖。',
    tips: [
      ['left', 'orbit', '双层轨道', '调整椭圆图层的旋转角度，使金线从人物肩部后方穿过。'],
      [
        'left',
        'title',
        '弧形字标',
        '把「弯曲角度」从 30° 调回 0°，比较文字与轨道的间隔。再到右侧检查阅读方向。',
      ],
      ['hood', 'star', '导航星', '增大星芒的「内径」，让细长的光点变成饱满的四角星。'],
    ],
  },
  {
    id: 'ridge',
    angle: [28, 13],
    name: '等高线',
    carId: 'defender',
    style: '户外地形',
    colors: ['#25443c', '#9ab797', '#f59441', '#f4ead1'],
    description: '用苔绿色磨砂漆承接一组山地等高线。橙色方向标从侧门延续到前盖，车窗和护板保持干净。',
    tips: [
      ['left', 'contour', '地形曲线', '轻移一条等高线的控制柄。相邻线越密，山坡看起来就越陡。'],
      ['left', 'bearing', '方位标记', '旋转橙色箭头，让它指向等高线最密的位置。'],
      ['hood', 'summit', '前盖山峰', '移动顶峰的节点，保留两侧斜面的高度差，让剪影有明确的方向。'],
    ],
  },
  {
    id: 'soda',
    angle: [150, 14],
    name: '艾莲 · 鲨鱼汽水',
    carId: 'mini',
    hero: 'ellen',
    style: 'Q 版贴纸',
    colors: ['#8de1de', '#172331', '#f55048', '#fff5da'],
    description: '用薄荷汽水色和奶油白包住小巧车身。艾莲身后的珊瑚红圆标、气泡和棋盘格像一张复古饮料标签。',
    tips: [
      ['left', 'portrait', '贴纸白边', '调整艾莲图层的描边宽度，在浅色背景上保留一圈清晰的贴纸边缘。'],
      ['left', 'bubble', '汽水气泡', '复制圆环并缩小，沿人物视线排列。让相邻气泡大小不同。'],
      ['roof', 'check', '顶盖棋盘格', '选中一格并换色。拉远视角，确认深浅方格在整块车顶上的节奏。'],
    ],
  },
  {
    id: 'tide',
    angle: [-154, 9],
    name: '潮汐',
    carId: 'su7',
    style: '渐变曲线',
    colors: ['#d8e8ea', '#114a69', '#34b7bf', '#dcae6a'],
    description: '从前轮后方拉出两片渐变浪面，顺着车身肩线向上翻卷。两层浪之间只留一条细窄的浅色缝。',
    tips: [
      ['left', 'wave', '青蓝浪面', '交换矢量渐变的首尾颜色，观察深色落在车头和车尾时重心的变化。'],
      ['left', 'foam', '浪尖金线', '沿曲线拖动控制柄，让金线和浪尖之间仍看得到底漆。'],
      ['rear', 'wake', '车尾余波', '内收金线两端，给车牌凹槽留足空间。转到后侧视角核对弧线的高度。'],
    ],
  },
  {
    id: 'fan',
    angle: [21, 8],
    name: '八重神子 · 朱扇',
    carId: 'rx7',
    hero: 'yae',
    style: '和风扇面',
    colors: ['#751d35', '#d44243', '#e3b063', '#fae7da'],
    description:
      '以朱红和酒红叠出折扇，金色扇骨从车门下方发散。樱色发梢压在深色折面上，让人物比纹样更醒目。',
    tips: [
      ['left', 'rib', '金色扇骨', '编辑这条路径的上端，让相邻扇骨仍在车门下方汇聚到一点。'],
      ['left', 'portrait', '扇前人像', '降低人物图层的「投影强度」，观察樱色头发与酒红底纹的分界。'],
      ['hood', 'crest', '前盖扇纹', '移动最外侧的节点，稍微展开这片折面。在扇缘与前盖边缘之间留出底色。'],
    ],
  },
]

export const showcases: readonly Showcase[] = entries.map(({ id, tips, ...entry }) => ({
  ...entry,
  id,
  cover: './showcase/' + id + '.webp',
  tips: tips.map(([face, key, title, text]) => ({
    title,
    text,
    face,
    layerId: 'show-' + id + '-' + face + '-' + key,
  })),
}))

export function workCamera({ angle: [angle, pitch] }: Showcase): CameraState {
  // The viewer fits 98.2% of its viewport and shifts 1.8% below center.
  // Match the studio cover's 91.7% width, with a wider safety margin for tall vehicles.
  return {
    view: 'free',
    angle: (angle * Math.PI) / 180,
    pitch: (pitch * Math.PI) / 180,
    zoom: 0.917 / 0.982,
    panX: 0,
    panY: -0.009,
  }
}

export async function getShowcase(id: string): Promise<Project> {
  const entry = showcases.find((s) => s.id === id)
  if (!entry) throw new RangeError('Unknown showcase: ' + id)
  const { compose } = await import('./showcase/designs')
  return compose(entry)
}
