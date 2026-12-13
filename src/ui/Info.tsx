import { useMemo, useState } from 'react'
import { Bot, ChevronRight, Copy, ExternalLink, Keyboard, MousePointer2, ShieldCheck } from 'lucide-react'
import { cars, heroes, stickers, patterns } from '../data/library'
import { scenes } from '../data/scenes'
import { studio } from '../studio/store'
import { toolsFor } from '../studio/webmcp'
import { Head, IconButton } from './Common'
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
export function AgentPanel() {
  const { mcp } = useStudio()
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
      report('已通过协议读取「' + r.data.name + '」，共 ' + r.data.layers.length + ' 个图层。')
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
          Agent 控制
        </Head>
        <p className="connection">
          <i className={'live-dot' + (enabled ? '' : ' offline')} />
          {mcp}
        </p>
        <p>
          在支持 WebMCP 的浏览器中，授权的 Agent
          可以直接读取画布并调整图层、车漆、场景和视角。每次修改都能在本页查看。
        </p>
        <p>
          工具与手工操作共享历史。打开工程后，先用读取工具取得最新的图层
          ID。工具只返回素材信息，不包含上传的图片和模型原文件。
        </p>
        <p>
          用 itasha_list_library 分页筛选品牌、作品和套装。itasha_drive
          可沿用当前设计路试、切换镜头和控制巡航。路试状态可从 itasha_get_design 读取。用 park 保存取景或
          stop 直接返回。
        </p>
        <button disabled={!enabled || busy} className="primary wide" onClick={() => void check()}>
          {busy ? '检测中…' : '检测协议并读取当前设计'}
        </button>
        {result && (
          <p className="result" role="status">
            {result}
          </p>
        )}
      </section>
      <section>
        <Head
          extra={
            <IconButton icon={Copy} label="复制调用示例" size={17} onClick={() => void copyText(snippet)} />
          }
        >
          同页调用示例
        </Head>
        <p>示例会读取工程，在左侧添加一朵百合花。需要 HTTPS 或 localhost，可在此页的开发者控制台中执行。</p>
        <pre>{snippet}</pre>
      </section>
      <section>
        <Head extra={<small>{list.length} 项</small>}>可用工具</Head>
        {list.map((t) => (
          <details key={t.name}>
            <summary>
              {t.title}
              <small>{t.annotations.readOnlyHint ? '只读' : '可操作'}</small>
            </summary>
            <code>{t.name}</code>
            <pre>{JSON.stringify(t.inputSchema, null, 2)}</pre>
          </details>
        ))}
        <p>兼容模式提供同页 API。外部 Agent 能否发现工具，取决于浏览器及其连接方式。</p>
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
          车身设计
        </Head>
        <p>
          点击素材库顶部的图册图标打开「整车方案库」。可以将喜欢的涂装套用到你的车，也可以带着示例车和街景一起新建。
        </p>
        <p>
          在「角色配色册」里选角色，点三张色样之一可选择主题色、对比色或相近色。套用到当前车会保留手动层和锁定层。
          复制的链接只分享内置角色与标准配色。若需保存自己的改动，请下载工程。
        </p>
        <p>
          点选立绘可替换主图。将角色、装饰贴纸或电脑中的透明 PNG
          拖到车身，即可单独添加。手机上长按素材再拖动，也可以先选中车面再点选素材。你也可以从剪贴板粘贴图片。
        </p>
        <p>
          点击车上的图案，再拖动来调整位置。双击图案打开详情。图层列表支持拖动排序、锁定、隐藏、变换和双侧复制。锁定图层可避免被智能布局重排。
        </p>
        <p>
          在「图层」里打开「分面校对」，对照钣金和出血图案。拖动图案可以定位，按住 Shift
          可平移画布。车身上的圆形手柄可以缩放、旋转，按住 Shift 旋转会按 15° 吸附。
        </p>
        <p>
          在图片图层底部可原位替换成高清图。可选同步相同素材，保留其他车面的位置与翻转。锁定图层会被跳过。
        </p>
        <p>
          「车漆 →
          对比漆面」固定当前机位，将亮面、缎面和磨砂分别渲染。拖动分界线或点放大镜查看反射。点击应用才会修改工程。
        </p>
        <p>
          智能布局会根据标题下方的底色和图案选择字色。手动移动文字后，可在「文字」里点「根据背景调整字色」重新计算。
        </p>
        <p>
          拖动面板标题栏可移动窗口。移到左侧时，镜头工具会让位。双击标题复位。手机上向上滑动标题栏可展开面板，向下滑动可收起。
        </p>
      </section>
      <section>
        <Head>
          <ShieldCheck size={18} />
          保护区域
        </Head>
        <p>
          车贴仅投射到选定的车身材质。玻璃、车轮和独立车牌等部件不会被覆盖。导入模型如果把这些部件与车身合并为同一材质，请先在建模软件里分开。
        </p>
        <p>
          进入「图层 →
          分面校对」点击盾牌，可在当前车型上手画保护区，给充电口和把手留白。保护区会裁切图层和分面导出，不改变原车
          UV 和底漆。
        </p>
        <p>
          切换车型后请复查门缝、油箱盖、轮拱等细节。导出的分面图用于平面设计交流，实车施工前需根据实际钣金尺寸校对。
        </p>
      </section>
      <section>
        <Head>三维路试</Head>
        <p>
          在「场景 →
          三维场景」中移动停车点，比较不同位置的灯光和倒影。切换到「摄影背景」可选实拍全景或导入自己的环境。
        </p>
        <p>
          在路试中点「在此处设计」会将当前位置、天气、光照和试漆一起写回工程，可撤销。「返回设计」保留出发前的设置。
        </p>
        <p>
          点击车型和场景旁的「路试」，带着当前车贴巡航。按 W 加速、S 减速或倒车、A 和 D
          转向，空格刹车。方向键和触屏踏板也可以接管驾驶。
        </p>
        <p>
          按 C 更换镜头、H 切换车灯、P 暂停、V 隐藏界面。拖动绕车、滚轮或双指缩放，双击复位。Esc
          返回设计。摄影棚用于停放检查，导入的全景图片仅用于编辑。
        </p>
      </section>
      <section>
        <Head>
          <Keyboard size={18} />
          快捷操作
        </Head>
        <div className="shortcuts">
          {keys.map(([title, key]) => (
            <div key={title}>
              {title}
              <kbd>{key}</kbd>
            </div>
          ))}
        </div>
        <p>macOS 可以用 Command 代替 Ctrl。点击项目名可下载 .ita 工程以备份所有自定义素材。</p>
      </section>
      <button className="subtle wide" onClick={() => openPanel('agent')}>
        <Bot size={19} />
        WebMCP · Agent 控制
        <ChevronRight size={15} />
      </button>
    </div>
  )
}
function Link({ url, name }: { url: string; name: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {name} <ExternalLink size={12} />
    </a>
  )
}
export function CreditsPanel() {
  const [query, filter] = useState('')
  const media = [...heroes, ...stickers].filter(
    (h) =>
      h.src && [h.name, h.id, h.game, h.label].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <div className="sections details-panel credits">
      <section>
        <Head>三维车辆</Head>
        <p>
          车模经过比例校正、材质重建、车漆分区、环境遮蔽烘焙和网格压缩。原作者按{' '}
          <Link url="https://creativecommons.org/licenses/by/4.0/" name="CC BY 4.0" /> 授权。
        </p>
        {cars.map((c) => (
          <p className="credit" key={c.id}>
            <Link url={c.credit.source} name={c.make + ' ' + c.model} />
            <small>{c.credit.author.split(' (')[0]}</small>
          </p>
        ))}
        <p>
          自定义车型索引采用 <Link name="NHTSA vPIC" url="https://vpic.nhtsa.dot.gov/api/" />{' '}
          公开数据。品牌名与商标归各权利人所有。
        </p>
      </section>
      <section>
        <Head>环境与渲染</Head>
        <p>
          路试由实体建筑、道路、植被与高程网格组成。编辑器中的霓虹街区为生成式街景背景。其余全景与 HDR
          环境贴图由 Poly Haven 按 CC0 提供。
        </p>
        <p>
          <Link url="./roads/city/credits.txt" name="城市材质" />　
          <Link url="./roads/scenery/credits.md" name="山海与高程" />　
          <Link url="./roads/traffic/credits.txt" name="对向车辆" />
        </p>
        {scenes
          .filter((l) => l.source)
          .map((l) => (
            <p key={l.id}>
              <Link url={'https://polyhaven.com/a/' + l.source} name={l.name + ' · ' + l.source} />
            </p>
          ))}
      </section>
      <section>
        <Head>角色与装饰</Head>
        <p>
          内置 {heroes.length} 张角色图、{stickers.length} 张装饰和 {patterns.length}{' '}
          种矢量图案。角色来自库洛游戏、米哈游、鹰角网络等作品，相关权利归原权利人。角色特写和部分装饰为 AI
          辅助创作。
        </p>
        <p>
          内置角色仅用于个人试排与效果验证。对外发布、印制或商用前请核实授权，或使用自己有权使用的素材。
        </p>
        <details>
          <summary>查看图片来源与参考</summary>
          <label className="credit-query">
            <input
              placeholder="搜索作品、角色或贴纸"
              type="search"
              aria-label="搜索素材来源"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
            <small>{media.length} 项</small>
          </label>
          {media.slice(0, 50).map((h) => (
            <p key={h.id}>
              {h.src && (
                <Link
                  url={h.src}
                  name={h.game + ' · ' + h.name + (h.variant === 'illustration' ? '（参考）' : '')}
                />
              )}
            </p>
          ))}
          {media.length > 50 && <p>当前列出前 50 项，更多请查阅完整来源清单。</p>}
        </details>
      </section>
      <section>
        <Head>本地存储</Head>
        <p>工程自动保存在此浏览器。导入图片和自定义车型保存在本地，清除网站数据前请先下载工程。</p>
        <p>
          <Link url="./credits.md" name="完整来源清单" />　
          <Link url="./third-party-notices.txt" name="软件及字体许可" />
        </p>
      </section>
    </div>
  )
}
