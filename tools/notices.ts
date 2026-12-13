/** Offline credits and machine-readable WebMCP reference, generated from the live registries. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { cars, heroes, patterns, stickers, supportsSkin } from '../src/data/library'
import { scenes } from '../src/data/scenes'
import { toolsFor } from '../src/studio/webmcp'
import { Studio } from '../src/studio/store'
import sources from './panorama-authors.json'
import catalog from '../public/vehicles/catalog.json'

const copyright = [
  '# ItaStudio 素材与许可',
  '',
  '这里列出随安装包提供的网格、环境、插画、字体和代码来源。导入的文件由使用者自行管理。',
  '',
  '## 车型',
  '',
  '车模原作见下表，包含通过 [Objaverse 1.0](https://objaverse.allenai.org/objaverse-1.0) 获取的 Sketchfab 网格。各项按来源文件标注采用 [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) 授权。品牌、车标及外观相关权利归各自权利人，列出名称不表示获得品牌背书。',
  '',
  '本项目对模型进行了朝向与比例校正、按材质分区、物理材质调整、环境遮蔽烘焙、Meshopt 压缩，并从网格计算缩略图、深度投影和保护轮廓。部分车型还做了独立修整，包括 Model 3 灯组与饰件细节、Taycan 玻璃分离与 R8 法线修正。车型年份为选型参考，模型未经过厂商工程认证。',
  '',
  '| 文件 | 原作及原始页面 | 原作者 | 许可 | 原车 UV |',
  '| --- | --- | --- | --- | --- |',
  ...cars.map((c) => {
    const { title, source, license, author } = c.credit
    const link = author.replace(/^(.+) \((https?:.*)\)$/, '[$1]($2)')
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
      (supportsSkin(c) ? '可套用' : '仅投影贴花') +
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
  '编辑模式下的霓虹街区使用 AI 生成的新宿风格静态街景，分辨率为 1536 × 1024。反光、照明、阴影与车身合成由渲染器完成。开场占位图取自编辑器自身的渲染。',
  '',
  '以下实拍全景来自 [Poly Haven](https://polyhaven.com/license)，素材按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供，经过重采样、色调映射、编码和预览裁切。',
  '',
  '| 场景 | 原始全景 | 摄影与制作 |',
  '| --- | --- | --- |',
  ...scenes
    .filter((s) => s.source)
    .map((s) => {
      const ref = sources[s.source as keyof typeof sources]
      return (
        '| ' +
        s.name +
        ' | [' +
        ref.name +
        '](https://polyhaven.com/a/' +
        s.source +
        ') | ' +
        ref.authors.join('、') +
        ' |'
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
    ' 张 AI 辅助角色特写。来源包括官方站点、B 站游戏 Wiki 和 PRTS。公开图经裁切、透明区域整理、尺寸优化与 WebP 转码，缩略图另行取景。AI 特写是参考图辅助的再创作，可能与官方设定存在差别。没有从游戏安装包提取文件。',
  '',
  '《明日方舟》条目参考 [ArknightsGameResource 干员数据](https://github.com/yuanyan3060/ArknightsGameResource/tree/37fea2c1be8dc6a6d0fbcccd2bc955e8f2871fa4)。PRTS 游戏图片归上海鹰角网络科技有限公司及关联公司，站点其他内容的许可不授予游戏图片的再许可。本项目为非官方、非商业展示。',
  '',
  '| 文件 | 作品 | 角色 | 图片来源或参考 | 尺寸 |',
  '| --- | --- | --- | --- | --- |',
  ...heroes.map(
    (a) =>
      '| ' +
      a.id +
      '.webp | ' +
      a.game +
      ' | ' +
      a.name +
      ' | [' +
      (a.variant === 'illustration' ? 'AI 特写 · 形象参考' : '公开图片来源') +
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
