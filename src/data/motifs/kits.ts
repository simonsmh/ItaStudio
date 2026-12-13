import { atelierKits } from './atelier/catalog'

export type MotifKit = {
  id: string
  name: string
  /** Front fender, shoulder and hood, lower quarter, upper fender. */
  stickers: string[]
  pattern: string
  /** Primary, accent and pinstripe in sRGB. */
  palette: [string, string, string]
}
function kit(
  name: string,
  background: string,
  stickers: [string, string, string, string],
  palette: MotifKit['palette'],
) {
  return { name, pattern: 'ita-wrap-' + background, stickers: stickers.map((key) => 'ita-' + key), palette }
}

/** The fixed themes stay independent of game licenses or the live character
 * catalog. Character matching below can replace individual positions. */
export const themes = {
  nocturne: kit(
    '白夜花信',
    'nocturne',
    ['lily', 'morpho', 'iris', 'nova'],
    ['#6529ce', '#ec48be', '#ffdc94'],
  ),
  redline: kit(
    '红线排位',
    'gt',
    ['tachometer', 'wings', 'checkers', 'apex'],
    ['#bc0b2c', '#28c9f4', '#ffd867'],
  ),
  tide: kit('浮世浮潮', 'tide', ['wave', 'koi', 'cloud', 'fan'], ['#1453b8', '#18cfc5', '#ffce6b']),
  atlas: kit(
    '星海列车',
    'orbit',
    ['compass', 'saturn', 'constellation', 'comet'],
    ['#4050d7', '#914bf2', '#ffe0a3'],
  ),
  petals: kit(
    '绛樱花筏',
    'sakura',
    ['sakura', 'kitsune', 'umbrella', 'charm'],
    ['#af205b', '#ff829d', '#ffe1af'],
  ),
  volt: kit('紫电一闪', 'storm', ['lightning', 'iris', 'knot', 'cloud'], ['#5827ca', '#ac68fb', '#adffff']),
  mirage: kit(
    '琉光碎梦',
    'prism',
    ['crystal', 'nova', 'prism', 'morpho'],
    ['#5020ad', '#1cd5db', '#ff91e6'],
  ),
  summit: kit(
    '日出山脊',
    'ridge',
    ['mountain', 'falcon', 'compass', 'feather'],
    ['#12516a', '#21beb7', '#ffce70'],
  ),
  alloy: kit(
    '无垠开拓',
    'alloy',
    ['turbine', 'shield', 'grid', 'wheel'],
    ['#394551', '#ff681c', '#ffdb37'],
  ),
  pulse: kit(
    '霓虹脉冲',
    'trace',
    ['pulse', 'circuit', 'headphones', 'lens'],
    ['#2632aa', '#ed3d89', '#45faff'],
  ),
  plume: kit('银翼巡礼', 'plume', ['feather', 'angel', 'tiara', 'nova'], ['#375cbc', '#68cbf5', '#ffe39f']),
  echo: kit(
    '同频共振',
    'field',
    ['headphones', 'equalizer', 'melody', 'cassette'],
    ['#3a1596', '#ff397c', '#70f7ff'],
  ),
  frost: kit('霜月映雪', 'frost', ['snow', 'crystal', 'moon', 'bell'], ['#3055b7', '#3edeea', '#d7faff']),
  gilded: kit('锦上流金', 'brocade', ['mum', 'fan', 'knot', 'ginkgo'], ['#7e193a', '#f27429', '#ffe2a3']),
  flame: kit('赤羽燎原', 'fury', ['flame', 'phoenix', 'sun', 'maple'], ['#c91630', '#ff731a', '#ffeda8']),
  club: kit(
    '午夜放送',
    'club',
    ['cassette', 'vinyl', 'amplifier', 'synth'],
    ['#6d16c9', '#ff167f', '#f3f33c'],
  ),
  eclipse: kit(
    '蚀月之瞳',
    'orbit',
    ['moon', 'eclipse', 'hourglass', 'web'],
    ['#331761', '#bd2468', '#ffc378'],
  ),
  garden: kit(
    '翡翠春庭',
    'nocturne',
    ['clover', 'luna', 'willow', 'dragonfly'],
    ['#047c72', '#75be50', '#fff18e'],
  ),
  abyss: kit('深蓝鲸落', 'tide', ['shark', 'whale', 'water', 'pendant'], ['#102d79', '#00a5d3', '#ff536a']),
  opera: kit('蔷薇夜曲', 'plume', ['rose', 'tiara', 'mirror', 'locket'], ['#820f4f', '#e4426e', '#fff3ba']),
  jade: kit(
    '竹影游龙',
    'brocade',
    ['bamboo', 'dragon', 'lotus', 'crane'],
    ['#036866', '#38cfbb', '#fbda91'],
  ),
  bloom: kit(
    '燃灯花火',
    'sakura',
    ['plum', 'lantern', 'swallowtail', 'fan'],
    ['#ae1926', '#fe7149', '#ffdb84'],
  ),
  lab: kit(
    '极光实验',
    'trace',
    ['molecule', 'helix', 'atom', 'hologram'],
    ['#086a7f', '#19f7ba', '#ddff75'],
  ),
  rush: kit('湾岸追逐', 'gt', ['wheel', 'falcon', 'apex', 'start'], ['#0f427c', '#13bee6', '#ff8945']),
  velvet: kit('绒糖电台', 'club', ['heart', 'cat', 'bunny', 'melody'], ['#9b2d95', '#f971ad', '#92ffea']),
  alpine: kit(
    '北境极昼',
    'ridge',
    ['snow', 'penguin', 'compass', 'crystal'],
    ['#314e7b', '#8bddf6', '#e6efff'],
  ),
  dusk: kit(
    '苍雷疾行',
    'storm',
    ['lightning', 'falcon', 'turbine', 'wings'],
    ['#1141a4', '#04e7fc', '#ffed78'],
  ),
  orchid: kit(
    '幽兰蝶梦',
    'field',
    ['orchid', 'morpho', 'wisteria', 'pendant'],
    ['#45208f', '#7b59f5', '#7cfaf8'],
  ),
  mint: kit(
    '薄荷飞光',
    'prism',
    ['luna', 'dragonfly', 'crystal', 'feather'],
    ['#12647b', '#22eab8', '#ffe1a3'],
  ),
  dawn: kit('晨曦协奏', 'plume', ['sun', 'angel', 'feather', 'key'], ['#754d54', '#fda744', '#fff1be']),
  blaze: kit(
    '熔核过载',
    'alloy',
    ['turbine', 'wings', 'flame', 'tachometer'],
    ['#721735', '#ff401f', '#ffc85e'],
  ),
  maple: kit('晚枫归岚', 'brocade', ['maple', 'ginkgo', 'cloud', 'koi'], ['#b22e1c', '#ef8222', '#ffeeb6']),
} satisfies Record<string, Omit<MotifKit, 'id'>>
export type Theme = keyof typeof themes
export const motifKits: MotifKit[] = [
  ...Object.entries(themes).map(([id, theme]) => ({ id, ...theme })),
  ...atelierKits,
]
