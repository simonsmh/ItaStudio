import { t as tr, assetName, projectTitle } from '../i18n'
import { useMemo, useState } from 'react'
import { Bot, ChevronRight, Copy, ExternalLink, Keyboard, MousePointer2, ShieldCheck } from 'lucide-react'
import { cars, heroes, stickers, patterns } from '../data/library'
import { studio } from '../studio/store'
import { toolsFor } from '../studio/webmcp'
import { FaceSelect, Head, IconButton, Toggle } from './Common'
import { faceNames } from '../studio/types'
import { copyText, openPanel, useStudio, viewport } from './session'

const snippet = `const mc = document.modelContext
const tools = await mc.getTools()
const call = async (name, args = {}) =>
  JSON.parse(await mc.executeTool(
    tools.find(t => t.name === 'itasha_' + name), args))
const design = await call('get_design')
console.log(design.data)
await call('place_asset', {
  assetId: 'flower', face: 'left',
  x: 0.43, y: 0.36, width: 0.08
})`
const localizedImport = () =>
  snippet.slice(0, snippet.indexOf('const design =')) +
  tr(`// 传入完整的 PNG Data URL
const addImage = (dataUrl) => call('import_asset', {
  name: '我的贴纸.png', dataUrl,
  place: { face: 'left', x: 0.38, y: 0.43, width: 0.065 }
})
// await addImage('data:image/png;base64,...')`)
export function AgentPanel() {
  const importSnippet = localizedImport()
  const { mcp, face } = useStudio()
  const [target, setTarget] = useState(face)
  const prompt = tr(
    `请用当前 ItaStudio 标签页的 WebMCP 把我附的图片贴到{0}（face="{1}"）。先用 itasha_get_design 读取工程，用 itasha_get_surface 查找可贴区域，避开保护区和主图。调用 itasha_import_asset，用 dataUrl 传原图，或用 url 传我给的公开 HTTPS 图片直链。带上 place（face、x、y、width）一次贴好并选中，保留原有图层。最后用 itasha_inspect_view 确认效果。不要将图片上传到其他网站。`,
    tr(faceNames[target]),
    target,
  )
  const list = useMemo(() => toolsFor(studio, () => viewport.stage), [])
  const [result, report] = useState('')
  const [busy, test] = useState(false)
  const enabled = !mcp.includes('不可用')
  const check = async () => {
    test(true)
    try {
      if (!document.modelContext) throw Error('当前环境仅支持外部 Agent 调用')
      const tools = await document.modelContext.getTools()
      const tool = tools.find((t) => t.name === 'itasha_get_design')
      if (!tool) throw Error('未发现读取设计工具，请检查当前环境授权')
      const r = JSON.parse(await document.modelContext.executeTool(tool, {}))
      if (!r.ok) throw Error(r.error)
      report(tr('已通过协议读取「{0}」，共 {1} 个图层。', projectTitle(r.data.name), r.data.layers.length))
    } catch (e) {
      report(e instanceof Error ? e.message : '调用失败')
    } finally {
      test(false)
    }
  }
  return (
    <div className="sections details-panel">
      <section>
        <Head>
          <Bot size={21} />
          {tr('Agent 控制')}
        </Head>
        <p className="connection">
          <i className={'live-dot' + (enabled ? '' : ' offline')} />
          {tr(mcp)}
        </p>
        <p>{tr('授权 Agent 连接此标签页，即可编辑当前工程。手动操作和 Agent 修改共用撤销记录。')}</p>
        <button disabled={!enabled || busy} className="primary wide" onClick={() => void check()}>
          {busy ? tr('检测中…') : tr('检测协议并读取当前设计')}
        </button>
        {result && (
          <p className="result" role="status">
            {tr(result)}
          </p>
        )}
      </section>
      <section>
        <Head>{tr('设计复核')}</Head>
        <p>{tr('Agent 可比较三套提案、检查遮挡和调整自动图层。默认仅返回评分与图层参数。')}</p>
        <Toggle
          label="允许 Agent 读取预览图"
          checked={!!studio.agentPreviewAccess}
          onChange={(value) => studio.allowAgentPreviews(value)}
        />
        <p>
          {tr(
            '开启后，已连接的 Agent 在 5 分钟内可读取包含你作品的车身渲染和分面小图。随时关闭，刷新或打开其他工程后自动失效。',
          )}
        </p>
      </section>
      <section>
        <Head extra={<FaceSelect face={target} onChange={setTarget} />}>{tr('让 Agent 贴图')}</Head>
        <p>{tr('选好车面，把下方指令和图片一起发给 Agent。也可以附上允许跨域读取的 HTTPS 图片直链。')}</p>
        <button className="subtle wide" onClick={() => void copyText(prompt)}>
          <Copy size={16} /> {tr('复制{0}贴图指令', tr(faceNames[target]))}
        </button>
        <details>
          <summary>{tr('查看贴图指令')}</summary>
          <p>{prompt}</p>
        </details>
        <details>
          <summary>{tr('素材导入与隐私')}</summary>
          <p>
            {tr(
              'itasha_import_asset 把图片保存到当前浏览器的「我的素材」。省略 place 可只入库。图片直链由浏览器直接访问，工具只返回素材信息。',
            )}
          </p>
          <p>{tr('已有素材用 itasha_list_library 查找 ID，再用 itasha_place_asset 指定车面和位置。')}</p>
        </details>
        <details>
          <summary>{tr('轮毂、画质与 Tesla 车衣')}</summary>
          <p>
            {tr(
              '调用 itasha_set_wheels 选择样式与颜色，itasha_set_rendering 调整画质。导出前可用 itasha_export_tesla_wrap 的 check 模式校验尺寸、文件名和体积。png 和 usb 模式会在本机请求下载。',
            )}
          </p>
        </details>
        <details>
          <summary>{tr('路试与取景')}</summary>
          <p>
            {tr(
              'itasha_drive 可切换镜头和控制巡航。用 itasha_get_design 读取状态，用 park 保存取景或 stop 返回设计界面。',
            )}
          </p>
        </details>
      </section>
      <section>
        <Head
          extra={
            <IconButton icon={Copy} label="复制调用示例" size={17} onClick={() => void copyText(snippet)} />
          }
        >
          {tr('同页调用示例')}
        </Head>
        <p>
          {tr(
            '示例会读取工程，在左侧添加一朵百合花。需要 HTTPS 或 localhost，可在此页的开发者控制台中执行。',
          )}
        </p>
        <pre>{snippet}</pre>
        <details>
          <summary>{tr('导入新图片并贴到左侧')}</summary>
          <p>{tr('将示例中的 dataUrl 换成完整图片数据。只想放入素材库时，省略 place。')}</p>
          <pre>{importSnippet}</pre>
          <button className="subtle wide" onClick={() => void copyText(importSnippet)}>
            <Copy size={16} /> {tr('复制导入示例')}
          </button>
        </details>
      </section>
      <section>
        <Head
          extra={
            <small>
              {list.length} {tr('项')}
            </small>
          }
        >
          {tr('可用工具')}
        </Head>
        {list.map((t) => (
          <details key={t.name}>
            <summary>
              {tr(t.title)}
              <small>{t.annotations.readOnlyHint ? tr('只读') : tr('可操作')}</small>
            </summary>
            <code>{t.name}</code>
            <pre>{JSON.stringify(t.inputSchema, null, 2)}</pre>
          </details>
        ))}
        <p>{tr('兼容模式提供同页 API。外部 Agent 能否发现工具，取决于浏览器及其连接方式。')}</p>
      </section>
    </div>
  )
}
const keys = [
  ['旋转车辆', '拖动空白处'],
  ['平移视角', '右键 / Shift + 拖动'],
  ['缩放', '滚轮 / 双指'],
  ['调整图案', '选中后拖动'],
  ['微调图层', '方向键'],
  ['快速移动', 'Shift + 方向键'],
  ['复制图层', 'Ctrl + D'],
  ['删除图层', 'Delete'],
  ['切换视角', '1 – 8'],
  ['重置视角', '0'],
  ['撤销 / 重做', 'Ctrl + Z / Y'],
  ['保存到本机', 'Ctrl + S'],
  ['切换预览', 'P'],
  ['全屏', 'F'],
  ['取消或退出', 'Esc'],
]
export function HelpPanel() {
  return (
    <div className="sections details-panel">
      <section>
        <Head>
          <MousePointer2 size={19} />
          {tr('车身设计')}
        </Head>
        <p>
          {tr(
            '点击素材库顶部的图册图标打开「整车方案库」。可以将喜欢的涂装套用到你的车，也可以带着示例车和街景一起新建。',
          )}
        </p>
        <p>
          {tr(
            '在「角色配色册」里选角色，点三张色样之一可选择主题色、对比色或相近色。套用到当前车会保留手动层和锁定层。 复制的链接只分享内置角色与标准配色。若需保存自己的改动，请下载工程。',
          )}
        </p>
        <p>
          {tr(
            '首屏六张角色卡右下的色标可预览专属整车方案。在默认双侧布局下点选头像即可套用，拖动头像只添加立绘。将角色、装饰贴纸或电脑中的透明 PNG 拖到车身，即可单独添加。手机上长按素材再拖动，也可以先选中车面再点选素材。你也可以从剪贴板粘贴图片。',
          )}
        </p>
        <p>
          {tr(
            '点击车上的图案，再拖动来调整位置。选框左上角删除、左下角复制，右上角旋转、右下角缩放。拖动时按 Esc 可取消，双击图案打开详情。图层列表支持排序、锁定、隐藏和双侧复制。',
          )}
        </p>
        <p>
          {tr(
            '整幅原画超出车门时，可在「图层」的「变换」中打开「围绕焦点变换」。此时选框对准眼睛，缩放、旋转或翻转图案都能保持眼睛的位置。关闭后按原图中心调整。',
          )}
        </p>
        <p>
          {tr(
            '在「图层」里打开「分面校对」，对照钣金和出血图案。拖动图案可以定位，按住 Shift 可平移画布。车身上的圆形手柄可以缩放、旋转，按住 Shift 旋转会按 15° 吸附。',
          )}
        </p>
        <p>
          {tr(
            '在图片图层底部可原位替换成高清图。可选同步相同素材，保留其他车面的位置与翻转。锁定图层会被跳过。',
          )}
        </p>
        <p>
          {tr(
            '「车漆 → 对比漆面」固定当前机位，将亮面、缎面和磨砂分别渲染。拖动分界线或点放大镜查看反射。点击应用才会修改工程。',
          )}
        </p>
        <p>
          {tr(
            '智能布局会根据标题下方的底色和图案选择字色。手动移动文字后，可在「文字」里点「根据背景调整字色」重新计算。',
          )}
        </p>
        <p>
          {tr(
            '拖动面板标题栏可移动窗口。移到左侧时，镜头工具会让位。双击标题复位。手机上向上滑动标题栏可展开面板，向下滑动可收起。',
          )}
        </p>
      </section>
      <section>
        <Head>
          <ShieldCheck size={18} />
          {tr('保护区域')}
        </Head>
        <p>
          {tr(
            '车贴仅投射到选定的车身材质。玻璃、车轮和独立车牌等部件不会被覆盖。导入模型如果把这些部件与车身合并为同一材质，请先在建模软件里分开。',
          )}
        </p>
        <p>
          {tr(
            '进入「图层 → 分面校对」点击盾牌，可在当前车型上手画保护区，给充电口和把手留白。保护区会裁切图层和分面导出，不改变原车 UV 和底漆。',
          )}
        </p>
        <p>
          {tr(
            '切换车型后请复查门缝、油箱盖、轮拱等细节。导出的分面图用于平面设计交流，实车施工前需根据实际钣金尺寸校对。',
          )}
        </p>
      </section>
      <section>
        <Head>{tr('轮毂与画质')}</Head>
        <p>
          {tr(
            '去「车漆 → 轮毂」选择样式、颜色和表面质感。用前轮特写看轮辐，点「恢复原厂」可还原车模自带轮组。导入车模缺少轮轴和部件分区，仅保留原车轮组。',
          )}
        </p>
        <p>
          {tr(
            '点右上角的画质按钮查看当前渲染尺寸。检查文字和接缝时，可选「极致」并打开「全景清晰」。路试设置可单独选档。高分辨率和高采样率会增加显存占用。',
          )}
        </p>
      </section>
      <section>
        <Head>{tr('拆分左右 UV')}</Head>
        <p>
          {tr(
            '在「车漆」里拆分左右 UV，可独立替换车身两侧的底图和强度。点「展开当前底图」可把左右两侧导出到同一张 PNG。',
          )}
        </p>
        <p>
          {tr('Model 3 双侧示例')}
          <br />
          <a href="./examples/model3-sides.ita" download="Model3-Sides.ita">
            {tr('下载工程')} (.ita)
          </a>
          {' · '}
          <a href="./examples/model3-sides.png" download="Model3-Sides.png">
            {tr('下载展开贴图')} (4K)
          </a>
        </p>
      </section>
      <section>
        <Head>{tr('导出 Tesla 车衣')}</Head>
        <p>
          {tr(
            '点「导出 → Tesla 车衣」选择车型年款。可选同款车衣 PNG 做底图，叠加当前可见图层。切到「左右侧」检查文字方向和门缝，点击大图查看原始像素。',
          )}
        </p>
        <p>
          {tr(
            '将单张 PNG 上传到 Tesla App，或把 USB 包解压到 U 盘根目录。车衣只用于车机预览，保留工程文件可随时修改。',
          )}
        </p>
      </section>
      <section>
        <Head>{tr('三维路试')}</Head>
        <p>
          {tr(
            '打开「场景」，在摄影棚切换标准、暖调或冷夜灯光，检查涂装颜色。切换到室外后，可以沿路移动停车点，比较路灯和建筑在漆面上的倒影。',
          )}
        </p>
        <p>
          {tr(
            '在路试中点「在此处设计」会将当前位置、天气、光照和试漆一起写回工程，可撤销。「返回设计」保留出发前的设置。',
          )}
        </p>
        <p>
          {tr(
            '在摄影棚点「路试」将前往霓虹街区。点左上角的场景名称可换一条路线或回棚看车。按 W 加速、S 减速或倒车、A 和 D 转向，空格刹车。方向键和触屏踏板也可以接管驾驶。',
          )}
        </p>
        <p>
          {tr(
            '按 C 更换镜头、H 切换车灯、P 暂停、V 隐藏界面。拖动绕车、滚轮或双指缩放，双击复位。Esc 返回设计。在「路试设置」中选择画质，查看实测帧率和渲染分辨率。',
          )}
        </p>
      </section>
      <section>
        <Head>
          <Keyboard size={18} />
          {tr('快捷操作')}
        </Head>
        <div className="shortcuts">
          {keys.map(([title, key]) => (
            <div key={title}>
              {tr(title)}
              <kbd>{tr(key)}</kbd>
            </div>
          ))}
        </div>
        <p>{tr('macOS 可以用 Command 代替 Ctrl。点击项目名可下载 .ita 工程以备份所有自定义素材。')}</p>
      </section>
      <button className="subtle wide" onClick={() => openPanel('agent')}>
        <Bot size={19} />
        {tr('WebMCP · Agent 控制')}
        <ChevronRight size={15} />
      </button>
    </div>
  )
}
function Link({ url, name }: { url: string; name: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {tr(name)} <ExternalLink size={12} />
    </a>
  )
}
export function CreditsPanel() {
  const [query, filter] = useState('')
  const media = [...heroes, ...stickers].filter(
    (h) =>
      h.src &&
      [h.name, assetName(h), h.id, h.game, tr(h.game), h.label]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  return (
    <div className="sections details-panel credits">
      <section>
        <Head>{tr('三维车辆')}</Head>
        <p>
          {tr('车模经过比例校正、材质重建、车漆分区、环境遮蔽烘焙和网格压缩。原作者按')}{' '}
          <Link url="https://creativecommons.org/licenses/by/4.0/" name="CC BY 4.0" /> {tr('授权。')}
        </p>
        {cars.map((c) => (
          <p className="credit" key={c.id}>
            <Link url={c.credit.source} name={tr(c.make) + ' ' + tr(c.model)} />
            <small>{tr(c.credit.author.split(' (')[0])}</small>
          </p>
        ))}
        <p>
          {tr('自定义车型索引采用')} <Link name="NHTSA vPIC" url="https://vpic.nhtsa.dot.gov/api/" />{' '}
          {tr('公开数据。品牌名与商标归各权利人所有。')}
        </p>
      </section>
      <section>
        <Head>{tr('环境与渲染')}</Head>
        <p>{tr('摄影棚和室外场景均采用三维建模。编辑和路试共用道路、建筑、植被及地形。')}</p>
        <p>
          <Link url="./roads/city/credits.txt" name="城市材质" />　
          <Link url="./roads/scenery/credits.md" name="山海与高程" />　
          <Link url="./roads/traffic/credits.txt" name="对向车辆" />
        </p>
      </section>
      <section>
        <Head>{tr('角色与装饰')}</Head>
        <p>
          {tr('内置')} {heroes.length} {tr('张角色图、')}
          {stickers.length} {tr('张装饰和')} {patterns.length}{' '}
          {tr(
            '种矢量图案。角色来自库洛游戏、米哈游、鹰角网络等作品，相关权利归原权利人。角色特写和部分装饰为 AI 辅助创作。',
          )}
        </p>
        <p>
          {tr(
            '内置角色仅用于个人试排与效果验证。对外发布、印制或商用前请核实授权，或使用自己有权使用的素材。',
          )}
        </p>
        <details>
          <summary>{tr('查看图片来源与参考')}</summary>
          <label className="credit-query">
            <input
              placeholder={tr('搜索作品、角色或贴纸')}
              type="search"
              aria-label={tr('搜索素材来源')}
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
            <small>
              {media.length} {tr('项')}
            </small>
          </label>
          {media.slice(0, 50).map((h) => (
            <p key={h.id}>
              {h.src && (
                <Link
                  url={h.src}
                  name={
                    tr(h.game) + ' · ' + assetName(h) + (h.variant === 'illustration' ? tr('（参考）') : '')
                  }
                />
              )}
            </p>
          ))}
          {media.length > 50 && <p>{tr('当前列出前 50 项，更多请查阅完整来源清单。')}</p>}
        </details>
      </section>
      <section>
        <Head>{tr('本地存储')}</Head>
        <p>{tr('工程自动保存在此浏览器。导入图片和自定义车型保存在本地，清除网站数据前请先下载工程。')}</p>
        <p>
          <Link url="./credits.md" name="完整来源清单" />　
          <Link url="./third-party-notices.txt" name="软件及字体许可" />
        </p>
      </section>
    </div>
  )
}
