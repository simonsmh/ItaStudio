/** Offline credits and machine-readable WebMCP reference, generated from the live registries. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { cars, heroes, patterns, stickers, layoutsFor } from '../src/data/library'
import { scenes } from '../src/data/scenes'
import { showcases } from '../src/studio/showcase'
import { toolsFor } from '../src/studio/webmcp'
import { Studio } from '../src/studio/store'
import catalog from '../public/vehicles/catalog.json'

const copyright = [
  '# ItaStudio 素材与许可',
  '',
  '这里列出随安装包提供的网格、环境、插画、字体和代码来源。导入的文件由使用者自行管理。',
  '',
  '## 车型',
  '',
  'Tesla 车机导出采用 12 套官方模板识别的车身区域。详见[模板出处与投影校准](./tesla/NOTICE.md)。五款可更换轮毂由工作室在运行时生成，原厂轮组随各车型提供。',
  '',
  '车模原作见下表，包含通过 [Objaverse 1.0](https://objaverse.allenai.org/objaverse-1.0) 获取的 Sketchfab 网格。各项按来源文件标注采用 [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) 授权。品牌、车标及外观相关权利归各自权利人，列出名称不表示获得品牌背书。',
  '',
  '本项目对模型进行了朝向与比例校正、按材质分区、物理材质调整、环境遮蔽烘焙、Meshopt 压缩，并从网格计算缩略图、深度投影和保护轮廓。部分车型还做了独立修整，包括 Model 3 灯组与饰件细节、Taycan 玻璃分离与 R8 法线修正。车型年份为选型参考，模型未经过厂商工程认证。',
  '',
  '所有车型均可在 ItaStudio 中生成独立展开图。标有“模型”的车型同时保留原作者的 UV 坐标。即使原图重用一片区域，仍可分别替换左右半车。标有“Tesla”的车型可导入对应的 Paint Shop 图片。三维映射用于预览。',
  '',
  '标注“改型预览”的九个 Model 3、Y、Y L、S 和 X 版本为现有模型改造。它们沿用表内原作的车门、内饰和轮组，调整轴距、车身比例、前后杠和灯组，并重建部分格栅、尾标和饰件。Y L 加长轴距并抬高后部车顶。Cybertruck 以早期概念车为基础，调整轮胎、轮拱和面数。改型不代表厂商提供了新款车辆的网格。',
  '',
  'Model 3 Highland 与 Model S Plaid 为独立作品。Highland 采用 tonielpro520 的 [2024 Tesla Model 3 + Interior](https://sketchfab.com/3d-models/61ddcbdbd3854c239e0c95bf60b00022)，由 [Solomon Alemu · CabinWise](https://solomonalemu.com/cabinwise/) 清理玻璃、移除轮罩并调整漆面，详见[上游许可和修改记录](https://github.com/Franky-01/ModelYMate/blob/b87b8ac4a439b523eb4ce1c52643c63ce66d0233/public/assets/vehicles/model3-2024/LICENSE.md)。SU7 Ultra 为原型车，已分离碳纤部件并移除比赛贴片。DB11 以左侧外板修复右门。P1 保留闭合姿态并移除演示骨架。720S、Huracán 和 180SX 按车轮接地点调平，ROUSH 保留一套轮圈，Legacy 修正镜像网格朝向。',
  '',
  '“源 UV 重排”沿用模型中可用的原始 UV 图块，拆分重合的两侧并调整方向、大小和位置。它有单独的模板，未映射的部位保留底漆。',
  '',
  '| 文件 | 原作及原始页面 | 原作者 | 许可 | 可用 UV |',
  '| --- | --- | --- | --- | --- |',
  ...cars.map((c) => {
    const { title, source, license, author } = c.credit
    const link = author
      .split(' / ')
      .map((part) => part.replace(/^(.+) \((https?:.*)\)$/, '[$1]($2)'))
      .join(' / ')
    if (!license.startsWith('CC-BY-4.0')) throw Error(license)
    return (
      '| ' +
      c.id +
      '.glb | [' +
      title +
      '](' +
      source +
      ') | ' +
      link +
      ' | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ' +
      layoutsFor(c)
        .map((k) => ({ studio: 'ItaStudio', native: '模型', source: '源 UV 重排', tesla: 'Tesla' })[k])
        .join('、') +
      ' |'
    )
  }),
  '',
  '本地车型名称索引由美国交通部 [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/) 的 GetModelsForMake 数据整理，共 ' +
    Object.keys(catalog).length +
    ' 个品牌、' +
    Object.values(catalog).flat().length +
    ' 条车型名称。该索引辅助车型输入，不提供车模或尺寸。',
  '',
  '## 环境',
  '',
  '三维路试的道路与建筑为原创场景，地图与地标经过艺术化处理，不适用于导航。远山网格采样自公开的数字高程。车辆另行分离车轮和转向轴，用于运动演示。',
  '',
  '- [楼宇和街区的表面与室内素材](./roads/city/credits.txt)',
  '- [高程、岩层、植被和海面的来源](./roads/scenery/credits.md)',
  '- [对向车辆的模型与加工说明](./roads/traffic/credits.txt)',
  '- 路面使用 [Clean Asphalt](https://polyhaven.com/a/clean_asphalt)，Dimitrios Savva 制作，Poly Haven CC0 许可，2K 漫反射、法线和粗糙度贴图。',
  '',
  '摄影棚、街景、山路和海岸由三维网格构成。场景选择和冷启动时的预览图来自工作室自身的三维渲染。',
  '',
  '## 精选展',
  '',
  '封面由 ItaStudio 在三维摄影棚以可编辑图层渲染。下列车辆及角色的出处与许可分别见车模和插画条目。公开链接和本地复制功能不改变原始素材的授权范围。',
  '',
  ...showcases.map(({ cover, name, carId, hero }) => {
    const car = cars.find((c) => c.id === carId)
    const art = heroes.find((h) => h.id === hero)
    return (
      '- [' +
      name +
      '](' +
      cover +
      ') · ' +
      [car?.make, car?.model].join(' ') +
      (art ? ' · ' + art.game + ' / ' + art.name + ' (' + art.id + ')' : ' · 矢量与文字')
    )
  }),
  '',
  '## 角色及装饰',
  '',
  '以下角色、名称、商标、立绘及相关形象的权利由其原权利人保留。涉及《鸣潮》（库洛游戏）、《原神》《崩坏：星穹铁道》《崩坏3》《绝区零》（米哈游及相关权利人）、《明日方舟》《明日方舟：终末地》（鹰角网络及相关权利人）。此版本用于个人设计试排和功能测试。链接用于出处标识或形象参考，公开可访问不等于获得复制、散发、印刷或商用许可。公开部署和生产使用前，请核实授权或替换为拥有相应权利的图片、衍生预览和示例。',
  '',
  '本版有 ' +
    heroes.filter((x) => x.variant !== 'illustration').length +
    ' 张公开来源图和 ' +
    heroes.filter((x) => x.variant === 'illustration').length +
    ' 张 AI 辅助角色特写。来源包括官方站点、B 站游戏 Wiki 和 PRTS。公开图经裁切、透明区域整理、尺寸优化与 WebP 转码，缩略图另行取景。六张精选插画分别依据游戏模型、图鉴或独立角色设定进行 AI 辅助创作，未以原立绘或旧稿作为构图参考。它们是二次创作，细节可能与官方设定有差别。初版图保留给旧工程。没有从游戏安装包提取文件。',
  '',
  '《明日方舟》条目参考 [ArknightsGameResource 干员数据](https://github.com/yuanyan3060/ArknightsGameResource/tree/37fea2c1be8dc6a6d0fbcccd2bc955e8f2871fa4)。PRTS 游戏图片归上海鹰角网络科技有限公司及关联公司，站点其他内容的许可不授予游戏图片的再许可。本项目为非官方、非商业展示。',
  '',
  '人物译名参考[库洛多语言站](https://hw-media-cdn-mingchao.kurogame.com/akiwebsite/website2.0/json/G152/en/MainMenu.json)、[原神 Enka 资料](https://github.com/EnkaNetwork/API-docs/blob/master/store/gi/locs.json)、[星穹铁道 StarRailRes](https://github.com/Mar-7th/StarRailRes/tree/master/index_new)、[绝区零 GachaBase](https://zzz.gachabase.net/)、[崩坏 3](https://honkaiimpact3.hoyoverse.com/)、[明日方舟工具箱](https://github.com/arkntools/arknights-toolbox-data)、[海外版干员资料](https://github.com/Kengxxiao/ArknightsGameData_YoStar)、[终末地官网](https://endfield.hypergryph.com/)及玩家社区资料。部分新角色暂用英文代号，版本名与贴纸名包含项目自译。',
  '',
  '| 文件 | 作品 | 角色 | 图片来源或参考 | 尺寸 |',
  '| --- | --- | --- | --- | --- |',
  ...heroes.map(
    (a) =>
      '| ' +
      a.image.replace('./art/', '') +
      ' | ' +
      a.game +
      ' | ' +
      a.name +
      ' | [' +
      (a.variant === 'illustration'
        ? a.image.includes('/portraits/')
          ? '独立创作 · 人设资料'
          : 'AI 辅助 · 形象参考'
        : '公开图片来源') +
      '](' +
      a.src +
      ') | ' +
      a.width +
      ' × ' +
      a.height +
      ' |',
  ),
  '',
  '早期 AI 辅助制作的贴纸包括 ' +
    stickers
      .filter((x) => !x.src && !x.id.startsWith('ita-'))
      .map((x) => x.name)
      .join('、') +
    '。',
  '',
  '银湾廿七、巷口留声、鸢尾长廊、钛翼切流、汐岬归鹤、蓝晒藏叶、落日环游、都会金阶的 40 个分面图案和 32 张独立贴纸均以项目内矢量路径绘制。源码见 src/data/motifs/atelier 和 tools/atelier.ts。',
  '',
  '原创 SVG 装饰包括 ' +
    stickers
      .filter((x) => x.id.startsWith('ita-'))
      .map((x) => x.name)
      .join('、') +
    '。',
  '',
  '### 游戏贴纸与徽记',
  '',
  '贴纸原图来自库街区、米游社、官网、维基等公开页面，权利归相关权利人。图片按原始细节优化透明区域和文件格式，小图适宜点缀。尺寸为目录内使用的像素尺寸。',
  '',
  '| 文件 | 作品 | 装饰 | 尺寸 |',
  '| --- | --- | --- | --- |',
  ...stickers
    .filter((x) => x.src)
    .map(
      (x) =>
        '| ' +
        x.id +
        '.webp | ' +
        x.game +
        ' | [' +
        x.name +
        '](' +
        x.src +
        ') | ' +
        x.width +
        ' × ' +
        x.height +
        ' |',
    ),
  '',
  '代码绘制的矢量图案包括 ' + patterns.map((x) => x.name).join('、') + '。',
  '',
  '## 软件与字体',
  '',
  '首屏题字在本地使用 [马善政毛笔楷书](https://github.com/googlefonts/mashanzheng) 的“祀”字（[许可](./ui/type/ma-shan-zheng-OFL.txt)）与 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 的“八重神子”字形（[许可](./ui/type/noto-serif-sc-OFL.txt)）。字形子集由 Google Fonts 提供，均采用 SIL OFL 1.1。',
  '',
  '[运行时依赖和字体的原文许可](./third-party-notices.txt) 随站点提供。',
  '',
]
writeFileSync('public/credits.md', copyright.join('\n'))
const deps = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages as Record<
  string,
  { dev?: boolean; version: string; license?: string }
>
const notices = ['ItaStudio / Runtime dependencies and type definitions', '']
for (const [path, p] of Object.entries(deps)) {
  if (!path || p.dev) continue
  const name = path.replace(/^node_modules\//, '')
  const textFile = readdirSync(path).find((t) => /^(license|ofl)(\.md|\.txt)?$/i.test(t))
  let file = textFile ? path + '/' + textFile : ''
  let note = ''
  if (!file && name === 'idb-keyval' && p.license === 'Apache-2.0') {
    note =
      'Author: Jake Archibald. https://github.com/jakearchibald/idb-keyval\nApache License 2.0 (standard text reproduced below).'
    file = 'node_modules/@w3c/webmcp-polyfill/LICENSE'
  }
  if (!file) throw Error('License missing for ' + name)
  notices.push(
    '='.repeat(78),
    name + ' ' + p.version + ' | ' + p.license,
    'https://www.npmjs.com/package/' + name,
    note,
    readFileSync(file, 'utf8').trim(),
    '',
  )
}
writeFileSync('public/third-party-notices.txt', notices.join('\n'))
const tools = toolsFor(new Studio(), () => undefined).map(
  ({ name, title, description, inputSchema, annotations }) => ({
    name,
    title,
    description,
    inputSchema,
    annotations,
  }),
)
writeFileSync('public/webmcp-tools.json', JSON.stringify({ tools }, null, 2) + '\n')
console.log(
  'Generated references for',
  cars.length,
  'cars,',
  scenes.length,
  'scenes,',
  heroes.length,
  'illustrations and',
  tools.length,
  'WebMCP tools.',
)
