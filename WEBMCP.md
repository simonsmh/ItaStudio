# 从 WebMCP 操作 ItaStudio

页面把 43 个工具注册给浏览器。Agent 操作与鼠标拖拽共享同一个工程、渲染器和撤销历史。可以边看车身边调布局。

## 连接和检查

1. 在支持 WebMCP 的浏览器里通过 HTTPS 或 localhost 打开工作室，等待车辆就绪。外部 Agent 需要通过支持 WebMCP 的宿主连接到该标签页，在宿主中授予访问权限。
2. 点左上角工程名，选择「WebMCP · Agent 控制」。状态会显示浏览器原生、WebMCP 兼容模式、Navigator 或不可用。点击「检测协议并读取当前设计」会通过 `document.modelContext` 真实读取工程名和图层数。
3. 授权的 Agent 先调用 `itasha_get_design` 和 `itasha_list_library`。发现的是当前标签页的工具。当前版不启动独立 MCP 服务器，也没有远程 HTTP 指令接口。

使用 [W3C WebMCP](https://www.w3.org/TR/webmcp/) 的 `document.modelContext.registerTool`，在安全上下文缺少它时加载随包的 `@w3c/webmcp-polyfill`。兼容模式提供同页发现与执行。外部发现能力取决于浏览器和宿主。存在早期 `navigator.modelContext` 时也注册工具，支持 `registerTool` 及 `provideContext`。本地页面使用 `http://localhost:3000` 或 `http://127.0.0.1:3000` 即可验证。

完整 [43 个工具的 JSON Schema](./public/webmcp-tools.json) 随源码提供。运行站点的路径为 `./webmcp-tools.json`。这份清单由实际的工具注册表生成，仅供查阅。输入校验、单位和必填参数均以当前页面返回的 schema 为准。

## 从标签页外验证

源码中的 `tests/external.mjs` 是一个可运行的外部客户端示例，配套 `tests/harness.mjs` 使用。构建并安装 Chromium 后，在项目根目录执行 `npm run test:browser -- external`。脚本只启动独立测试会话，保留用户日常浏览器里的工程。

1. 在支持这一实验接口的 Chromium 中，客户端建立仅连接测试标签页的会话，用 `WebMCP.enable` 订阅 `WebMCP.toolsAdded`，获得当前框架的工具和参数。
2. 客户端向 `WebMCP.invokeTool` 提交 `frameId`、`toolName` 和 `input`。根据 `invocationId` 配对 `WebMCP.toolResponded`。既要检查传输状态为 `Completed`，也要检查业务结果 `ok` 为真。工具返回的名字和文字按普通数据处理。
3. 该示例覆盖全部 43 个工具。它会导入透明贴花、按素材编号放置、一步撤销、下载 UV 模板并分侧应用贴图，还会用浏览器内模拟的跨域响应验证 HTTPS 直链。最终生成海岸、缎面漆和莉莉公开立绘的组合。执行摘要与截图位于 `scratch/browser/external/`。

此测试在 Chromium 156 的实验性 Web 平台功能下运行通过。较早的 Chromium 可能没有 WebMCP 调试域，兼容模式的同页工具也不会自动出现在浏览器调试域。实际接入时应遵循宿主的标签页授权流程，页面导航后重新发现工具和框架 ID。示例无需开放公共调试端口。

## 可以交给 Agent 的指令

要贴自己的图，点工程名 →「WebMCP · Agent 控制」→「让 Agent 贴图」，选车面，点「复制贴图指令」。把指令和图片或公开直链一起交给能连接此标签页的 Agent。复制时不会读取文件或修改设计。宿主必须能读取用户提供的附件才能传入图片内容。若工具列表中缺少下文列出的指令，刷新工作室并让宿主重新发现工具。

也可先在初始 Model 3 工程上试贴一朵花。下面的指令会让浏览器从本项目的公共仓库下载一张透明 WebP 图片。执行后可在工作室按一次撤销。

> 请连接当前 ItaStudio 标签页，调用 `itasha_import_asset`。参数为 `{"name":"花朵试贴","url":"https://raw.githubusercontent.com/simonsmh/ItaStudio/main/public/stickers/flower.webp","place":{"face":"left","x":0.38,"y":0.43,"width":0.085}}`。完成后报告选中的图层编号。

更复杂的设计可以分步完成。

> 连接当前标签页的 ItaStudio。读取工程，找到左侧莉莉主图和标题。锁定图层保持原样。查询车门可贴范围，把标题向车头微调，保留正读。校对后把镜头对准莉莉眼睛，报告裁切和门缝风险，等我确认后再镜像。

## 在页面内验证

以下代码在工作室页面的开发者控制台中按顺序运行，或在支持 `document.modelContext` 的同页集成里运行。第一个代码块只读取。后面三段会改动设计并触发本机自动保存，请先下载现有工程备份。示例以初始 Model 3 工程为准。

### 1. 发现工具并读取数据

```js
const context = document.modelContext
const tools = await context.getTools()
const call = async (name, input = {}) => {
  const def = tools.find(t => t.name === 'itasha_' + name)
  if (!def) throw new Error('宿主未发现工具 ' + name)
  const result = JSON.parse(await context.executeTool(def, input))
  if (!result.ok) throw new Error(result.error)
  return result.data
}
const initial = await call('get_design')
const lilyAssets = await call('list_library', {kind: 'assets', query: '莉莉'})
console.log(initial.name, lilyAssets.assets, await call('inspect_view'))
```

### 2. 查落点、加一朵花、镜像到右侧

```js
const guide = await call('get_surface', {
  face: 'left', x: 0.4, y: 0.38, width: 0.065, ratio: 1
})
if (!guide.measured) throw new Error('等待当前车型的投影数据就绪后再试')
const flower = await call('place_asset', {
  ...guide.suggested, assetId: 'flower', width: 0.065
})
const [right] = await call('mirror_side', {
  from: 'left', layerId: flower.id, mirror: true, readableText: true
})
await call('edit_layout', {changes: [
  {id: flower.id, rotation: -12, opacity: 0.92},
  {id: right.id, rotation: 12, opacity: 0.92}
]})
console.log(await call('check_layout', {face: 'left'}))
await call('focus_layer', {id: flower.id, subject: false})
```

### 3. 从立绘取色，切换海岸环境

```js
const palette = await call('recommend_paint', {assetId: 'lily'})
await call('set_paint', {...palette.contrast[0], finish: 'satin'})
await call('set_scene', {scene: 'coast', weather: 'sun', wetness: 0.06, lights: false})
await call('set_camera', {view: 'free', zoom: 1, preview: false})
console.log(await call('inspect_view'))
```

### 4. 导入透明 PNG 并贴到左侧车门

这里在浏览器内画一个透明底的橙色菱形。外部 Agent 已有图片时，给 `dataUrl` 传对应的图片数据即可。

```js
const stamp = document.createElement('canvas')
stamp.width = stamp.height = 512
const brush = stamp.getContext('2d')
brush.translate(256, 256)
brush.rotate(Math.PI / 4)
brush.fillStyle = '#FF5722'
brush.fillRect(-168, -168, 336, 336)
brush.clearRect(-92, -92, 184, 184)
const imported = await call('import_asset', {
  name: '车门菱形',
  dataUrl: stamp.toDataURL('image/png'),
  place: {face: 'left', x: 0.64, y: 0.43, width: 0.065}
})
const mine = await call('list_library', {kind: 'assets', assetType: 'custom', query: '车门菱形'})
console.log(imported.assetId, imported.layer.id, mine.assets)
```

工具名均有 `itasha_` 前缀，示例的 `call` 函数会自动补齐。现代接口的返回值是序列化的 `{ok:true,data}` 或 `{ok:false,error}`。旧式 Navigator 宿主在 `content[0].text` 返回同样的 JSON，并通过 `isError` 标记失败。

## 导入自己的素材

`itasha_import_asset` 每次导入一张 PNG、JPEG、WebP 或 AVIF 图片。可选的 `name` 是「我的素材」中的名字。以下三种来源选一种。

| 来源 | 参数 |
| --- | --- |
| 完整数据地址 | `dataUrl`，如 `data:image/png;base64,…` |
| 已编码的原始文件 | `base64` 传标准 Base64 字符串，另传 `mimeType`，取 `image/png`、`image/jpeg`、`image/webp` 或 `image/avif` |
| 公开图片直链 | `url` 传允许 CORS 的 HTTPS 直链，最长 2,048 个字符，下载限时 30 秒 |

同时省略 `place` 和 `uvLayout` 时只加入素材库，返回 `assetId`、`asset` 元数据和 `layer: null`。之后可用 `itasha_place_asset` 传 `{"assetId":"返回的编号","face":"left","x":0.38,"y":0.43,"width":0.065}` 重复使用，也可把该编号交给 `itasha_auto_layout` 作为主图。

传 `place` 时必填 `face, x, y`，可加 `width, rotation, opacity, flipX, flipY`。新图层会被选中，`layer.id` 可直接交给 `itasha_edit_layer`。导入和放置共享一次撤销。若落点位于保护区或已测量的不可贴区域，请先用 `itasha_get_surface` 取得 `suggested` 坐标。导入中改变工程会取消本次写入。

单张文件上限为 95 MiB，单边最多 16,384 像素，总像素不超过 75,497,472。原始图片随工程保存在本机并写入下载的 `.ita`，工具只返回元数据。部分宿主的消息长度上限更低，遇到限制可用允许跨域的图片直链或在页面手动导入。

直链由浏览器直接读取。图片站会收到访问请求和来源站点的域名。请求不携带 Cookie、登录凭据或来源页面地址，不转发到工作室后端。仅使用公开域名和默认 HTTPS 端口。会拒绝本机地址、IP 字面量和重定向。请避免在 URL 中放入密钥，导入私密图片时优先用 `dataUrl` 或 `base64`。链接需要登录、返回网页、禁止跨域或格式不符时，请改传图片内容。

## 独立编辑左右车身

1. 调用 `itasha_get_design`。`uv.layouts` 列出当前车型支持的底图类型。`uv.left` 和 `uv.right` 分别给出两侧的 `assetId`、`layout` 和 `opacity`。没有贴图的一侧返回 `null`。选车前可查 `itasha_list_library` 返回的 `cars[].uvLayouts`。例如 `{"kind":"cars","uvLayout":"source","grade":"A"}` 只列出支持源 UV 重排的 A 级模型。省略 grade 可查看全部准备度。选车后查看 `readiness`、`wheelCapabilities` 和 `uvLayouts`。
2. 用 `itasha_export_uv_template` 下载空白模板。`{"layout":"studio","size":4096}` 把左右侧、顶部和两个保险杠分成五个区域，两侧都能正向排字。`native` 沿用车模的原始 UV。`source` 重排已验证的原始图块，拆开两侧并校正朝向，可在同一张图上分别排字。支持该模板的车型会返回 `sourceUV` 及其版本号。三者都支持 2048、4096、8192 像素和 `wire:true` 网格。`tesla` 下载对应车款的 Paint Shop 蒙版，宽度固定为 1024，不支持网格。
3. 给 `itasha_import_asset` 加上 `uvLayout` 和图片来源。`{"uvLayout":"native","uvSide":"left","dataUrl":"data:image/png;base64,…"}` 只换左半车，即使原车模板左右门共用同一区域，右半车也会保留原图和强度。`uvLayout` 必须与绘图模板一致，不能和 `place` 同用。省略 `uvSide` 时应用到整车。
4. 复用旧图时，给 `itasha_set_uv` 传 `{"assetId":"已导入的贴图编号","side":"right","opacity":0.8}`。`side` 指定半车，分界线沿车身纵向中心穿过车顶和前后杠。替换单侧时，省略 `opacity` 会沿用该侧强度。`{"assetId":null,"side":"right"}` 仅移除右侧。省略 `side` 会对整车生效。

要把当前左右底图合并为一张可编辑的透明 PNG，调用 `itasha_export_uv_template` 并传 `{"layout":"studio","size":4096,"underlay":true}`。两侧的强度会写入透明度。此模式不含贴花，不能叠加网格。修好后用 `uvLayout:"studio"` 整车导入，强度保持 100%。

两侧可选不同的模板，导入的底图与当时的车型绑定。普通贴花位于底图上层，仍用 `itasha_edit_layer` 调整。切换车型或撤销后，请重新读取 `itasha_get_design` 核对当前分配。

## 生成提案与检查构图

在编辑界面等待车型就绪。调用 `itasha_suggest_focus` 并传入 `assetId`，可查看原始焦点和双眼坐标，或查询导入图片在本机估算的焦点。坐标基于未翻转原图。没有可靠建议时 `suggested` 可为 `null`。若需要更改焦点，把建议中的三个数字放入 `focus` 后传给 `itasha_set_focus`，例如 `{"assetId":"lily-full","focus":{"x":0.52,"y":0.21,"width":0.20}}`。

1. 调用 `itasha_plan_concepts`，例如 `{"assetId":"lily-full","from":"right"}`。返回三套方案的样式、分项得分、配色、轮毂、各面图层数和临时 `proposalId`。没有绘制任何新图层到当前工程。
2. 用 `itasha_review_composition` 检查当前设计，传入 `proposalId` 可改为检查某个未应用的方案。根据 `issues` 中的 `face`、`layerId` 和 `at` 定位。坐标相对于车面左上角。分数是未打光图案的抽样估计，`sampling` 为 `bounds` 时只有几何估计。
3. 选定方案后调用 `itasha_apply_concept`，只传 `proposalId`。工程修改、撤销、重做、应用提案或生成下一批提案都会使原 ID 失效。请重新获取提案。不要把样式名当作 ID。应用可一步撤销。
4. 若只希望微调当前稿，调用 `itasha_improve_composition` 查看预计影响的图层和分数。传 `{"apply":true}` 才会提交有改进的结果。微调与整车提案都保留编组、锁定、手工新增及手动编辑过的自动图层。

**预览图授权**　默认关闭。用户可在「WebMCP · Agent 控制」手动打开「允许 Agent 读取预览图」，对当前页面已连接的 Agent 生效 5 分钟。可随时关闭，刷新、切换工程或撤销到另一个工程也会失效。工具只能通过 `itasha_get_design.agentPreview` 查询授权状态，无法自行开启。预览可能含用户图案与文字，仅向可信客户端开放。

授权后调用 `itasha_render_preview`。空参数返回当前三维相机的 960 × 540 JPEG。传 `{"face":"left","size":480}` 可读遮罩裁切后的 PNG，附加 `proposalId` 可读取未应用提案的车面。展开图不含导入的 UV 底图。结果的 `dataUrl` 只包含这一幅预览，不包含应用界面或工程文件。长边仅支持 480 或 960。

## 试排首屏六套方案

1. 读取 `itasha_get_design` 的 `language`、`presetId` 和 `layers`。调用 `itasha_list_library` 时传 `{"kind":"assets","assetType":"hero","limit":6}`，前六项分别对应 `ed-lily`、`ed-yae`、`ed-acheron`、`ed-ellen`、`ed-firefly`、`ed-si`。界面使用其他语言时，另有 `localizedName` 和 `localizedGame`，可以用译名搜索。调用时仍使用原 ID。
2. 用 `itasha_recommend_paint` 传 `{"assetId":"si"}`，`featured` 返回整套车漆和轮毂。要整车适配祀，调用 `itasha_apply_preset` 并传 `{"id":"ed-si","target":"wrap"}`。只想增加一张祀时，先用 `itasha_get_surface` 传 `{"face":"left","assetId":"si","x":0.64,"y":0.51,"width":0.34}`，检查 `obstructions` 与 `suggestedFocus`，再将 `suggestedLayer` 原样交给 `itasha_place_asset`。
3. 要保留脸部中心，用 `itasha_edit_layer` 传 `{"id":"图层 ID","pivot":"focus","width":0.39,"rotation":-7}`。焦点模式下 `x` 和 `y` 表示眼部焦点的目标位置，省略的坐标保持不变。没有设置 `pivot` 时仍围绕图片中心修改。两种编辑工具都支持这个字段。
4. 用 `itasha_inspect_view` 传 `{"points":[{"x":0.4,"y":0.5},{"x":0.6,"y":0.5}],"includeLayers":true}`。最多同时查 48 个画布归一化坐标。`samples` 与输入同序，`layerIds` 从上到下包含锁定层，`layerId` 是最上方可编辑的命中层。窗户和背景可能没有任何命中。
5. 用 `itasha_check_layout` 传 `{"checkText":true,"minimumPpi":60}`，检查 `textSamples` 的取样对比度和 `coveredFraction`。`needReview` 统计几何风险，另看 `lowContrast`、`obscuredText` 和 `lowResolution`。图片的 `ppiExact` 用于阈值比较，估算值不能替代印前校样。测量完成后仍应转到侧视、俯视和前后视角目检。

## 浏览精选作品与检查分享条件

只读分享页和精选展的独立网址不注册编辑工具。从编辑器的 WebMCP 可以查内置作品，无需读取个人版本库。

1. 调用 `itasha_list_library`，传入 `{"kind":"showcases","query":"GT3 车门号码"}`。返回 `showcases` 列表和 `totalShowcases`。作品和每条 `tips` 都有一个 `fragment`，可以拼接到工作室根地址。匹配具体技法的条目标有 `matched`。
2. 需要修改时，调用 `itasha_apply_preset` 并传 `{"source":"showcase","target":"design","id":"apex72"}`。这会切换整车、场景、图层和配色，保留本地导入库。调用一次 `itasha_history` 并传 `{"action":"undo"}` 可撤销。精选展和普通预设的 ID 可能相同，请传入正确的 `source`。
3. 加载完成后，把对应的 `tips[].layerId` 传给 `itasha_focus_layer`，例如 `{"id":"show-apex72-left-number","subject":false}`。可继续使用 `itasha_edit_layer` 修改车门数字。
4. 调用 `itasha_get_design` 并传 `{"checkShare":true}`，从 `sharing` 查看在默认公开标题、当前取景下能否生成链接、字符数、可见和隐藏图层数、图片、字体、车型数量及受限原因。填写标题或说明后应重新检查长度。

工具不会返回编码后的分享链接、原始文件或本机版本列表。复制、下载精简工程和打开本机历史由用户在界面中操作。

## 套用可编辑的整车方案

用 `itasha_list_library` 传 `{"kind":"presets","group":"原神"}`，可以按作品找到对应车型、场景、用色和方案 ID。`itasha_apply_preset` 的 `target` 必须明确指定。`{"id":"tide","target":"wrap"}` 会将「潮汐蓝」重新适配当前车型，保留场景、手工图层和锁定图层。`{"id":"tide","target":"design"}` 会改为整套 Taycan 海岸方案，替换当前工程内容。两种操作都保留已导入的本机素材，均可用 `itasha_history` 一次撤销。切换后先用 `itasha_inspect_view` 等待新画面，再读取图层 ID。

## 按角色比较和套用配色

用 `itasha_list_library` 传 `{"kind":"colorways","group":"鸣潮","query":"莉莉","limit":8}`。结果的 `colorways` 数组中，每项有立绘 `id`、主题 `kitName`、版式 `mode`、取色色值 `tone` 以及 `paints` 里的三组颜色。可用 `nextOffset` 继续翻页，`totalColorways` 是符合条件的立绘版本数。`query` 可匹配角色名、英文标签、作品、主题和 ID。

- 预览标准颜色可直接读取 `paints.theme`（主题色）、`paints.contrast`（对比色）和 `paints.analogous`（相近色）。查询不会改动工程。
- 将 `{"id":"lily","colorway":"contrast","target":"wrap"}` 传给 `itasha_apply_preset`，会把莉莉的对比色应用于当前车，保留手动和锁定的图层。`{"id":"hsr-the-herta","colorway":"theme","target":"design"}` 会在日间三维摄影棚中建立标准 Model 3 方案。确认用户想要新建设计后再用 `design`。
- 传入 `colorway` 时 `id` 是内置立绘 ID。省略 `colorway` 时 `id` 是整车方案 ID。开始操作前请先关闭当前对话框、结束拖动或退出路试。两种操作都可用一次 `itasha_history` 的 `{"action":"undo"}` 撤销。
- 给人预览可发送 [莉莉配色链接](https://itastudio.simonsmh.workers.dev/?palette=lily&colorway=theme)。链接只预选内置方案，不自动写入设计，也不包含本地文件。

## 布光、车漆与摄影

- 在编辑器中调用 `itasha_set_scene`，传 `{"scene":"studio","studio":{"preset":"split","angle":35,"width":0.46,"floor":0.64,"fill":0.49}}`。四种预设为 `neutral`、`pearl`、`noir` 和 `split`。指定预设后会恢复该套布光的默认参数。单独发送 `{"studio":{"angle":-60}}` 只调灯位。灯位为 −180 到 180 度，面光宽度、地面光泽和反光板补光为 0–1。
- 用 `itasha_set_paint` 传 `{"finish":"gloss","paintEffect":"pearl"}`。材料效果与亮面、缎面、磨砂可以自由搭配。换漆和改灯均不改动设计图层。
- 用 `itasha_set_rendering` 传 `{"monitor":true}` 打开本次会话的性能采样。交互后读 `itasha_inspect_view` 的 `graphics.performance`。`latest` 记录最近一段渲染，`drag` 保留最近一次拖动。时间单位为毫秒。`inputMs` 计算最后一条输入到 CPU 提交绘制的时间，`presentMs` 估计到下一次动画回调的时间。浏览器不支持 GPU 计时或还没有有效样本时，耗时字段会省略。
- 用 `itasha_export_photo` 传 `{"action":"check","longSide":3840,"aspect":"16:9","format":"png","samples":4}` 预检尺寸和文件名，经用户确认下载意图后将 `action` 换成 `download`。编辑器会按当前相机渲染、在本地下载文件并返回文件信息，不把图片发给 Agent。大图会逐块处理，可中途取消。路试中请使用拍照按钮。

## 检查渲染、换轮毂与合成 Tesla 车衣

在 WebGL 编辑视图使用 `itasha_set_rendering`，传 `{"benchmark":"start"}` 开始，传 `{"benchmark":"stop"}` 中止。等待首帧完成后再启动。读 `itasha_inspect_view` 的 `graphics.benchmark` 可获取 `state`、`testing`、`trials`、`selected` 和 `measured`。结果含 FPS、P95 帧间隔及 CPU 提交耗时，GPU 时间可选，耗时单位均为毫秒。`graphics.quality` 表示用户选择，`effectiveQuality` 表示实际画质。自适应模式可以实测升级，固定画质只测当前一档。软件回退模式和路试中不能启动编辑器测速。无需为轮询提交编辑或移动镜头，这些操作会中断测速。

使用上文定义的 `call`。先读取 `get_design`，通过 `canCustomizeWheels` 判断当前车模能否换轮毂。`wheels` 随工程保存，可撤销。`rendering` 是本机偏好，默认只改当前标签页。将 `persist` 设为 `true` 才会保存到本机。`road` 可独立设置路试画质，`follow` 表示跟随设计档位。全景清晰会临时关闭景深和运动模糊，工程里的景深数值保持不变。

```js
const design = await call('get_design')
if (design.canCustomizeWheels) {
  await call('set_wheels', {style: 'mesh', color: '#d8a343', finish: 'polished', focus: true})
}
await call('set_rendering', {quality: 'ultra', clarity: true, road: 'adaptive'})
console.log((await call('inspect_view')).graphics)
```

`model3-highland` 和 `models-plaid` 各有独立车模 ID，分别对应 `model3-2024-base` 和 `models-2021` 官方车衣模板。请保留原有 `carId`。

`teslaTemplate` 是当前车辆建议的[模板 ID](./public/tesla/NOTICE.md)。非 Tesla 车型可能沿用旧款 Model 3 默认值，需按实际车辆确认年款与版本。例如下方使用 2017–2023 Model 3，先合成验证，核对文件名、尺寸和大小后再按需请求下载。

```js
const wrap = {templateId: 'model3', name: 'Lily-Model3'}
const report = await call('export_tesla_wrap', {...wrap, format: 'check'})
console.log(report.filename, report.width, report.height, report.bytes, report.mode)
// 单张 PNG 和 USB 包按需选择一种
// await call('export_tesla_wrap', {...wrap, format: 'png'})
// await call('export_tesla_wrap', {...wrap, format: 'usb'})
```

同款车导出会合成左右两侧的 `tesla`、`studio`、`source` 或 `native` 底图，沿用各自的强度。`tesla` 直接取原图像素，`studio` 按车身区域重投影，`native` 先从当前车模转成独立展开图。跨款导出会跳过工程底图。若要另指定本次导出的底图，可用 `itasha_import_asset` 把匹配同款展开模板的 PNG 加进素材库，同时省略 `place` 和 `uvLayout`，再把返回的 `assetId` 传给 `baseAssetId`。底图只参与这次合成，图层与车漆保持原样。工具只返回文件信息，`downloadRequested` 表示已请求浏览器下载。车机展开图对位近似，轮毂和环境反射不写入文件。要核对左右侧或打包多张图片，可打开[旧款 Model 3 预览](https://itastudio.simonsmh.workers.dev/?wrap=model3)。链接不会自动下载。查看细节可用[极致画质与全景清晰](https://itastudio.simonsmh.workers.dev/?quality=ultra&clarity=1)。

## 在场景中巡航并停车

先通过 `itasha_list_library` 的 `kind: "scenes"` 获取内置三维场景。`drive: true` 表示可以驾驶，`studio: true` 表示静止摄影棚。新工程默认在日间摄影棚，地面干燥，车灯关闭。在这里调用 `{"action":"start"}` 会直接进入霓虹街区巡航。要留在棚内观察，显式指定 `{"action":"start","route":"studio"}`。从道路开始路试时，省略 `route` 会沿用当前道路、停车点和光照。

可试 `pass`（秋枫山道）、`garage`（地下车库）、`showroom`（汽车展厅）和 `pits`（赛道维修区）。室内场景保持干地。机位可选 `quarter / chase / side / hood / high / orbit / wheel / trackside`。其中 `wheel` 为轮侧跟拍，`trackside` 为路边定点。摄影棚不支持跟车、引擎盖与路边定点。

`itasha_set_scene` 和 `itasha_drive` 共用摄影参数。例子为 `{"lens":{"focalLength":50,"aperture":2.8,"shutter":60},"grade":{"look":"tungsten","strength":0.7,"temperature":5200,"tint":0.05,"shoulder":0.25,"vignette":0.18,"grain":0.1}}`。用于路试时加上 `action`。焦距 18–135 mm，光圈 ƒ/1.2–22，快门取曝光秒数的分母 15–2000，运动效果只在路试生效。胶片可选 `neutral / chrome / tungsten / amber / pastel / noir`，色温 2500–10000 K，色调 −1 至 1，其余控制取 0 至 1。省略的子项保持原值，用 `{"grade":{},"lens":{}}` 重置。预览与照片启用调色，车衣和贴图不受影响。通过 `itasha_inspect_view` 的 `graphics.lens.effectiveFocalLength` 和 `focusMetres` 查看编辑镜头实际等效焦距和焦平面距离。

通过 `itasha_get_design` 的 `drive` 读取状态。第一次加载道路与切换夜景时，请等 `status` 变为 `ready`。路试中 `fps` 为画面帧率。`frameMs` 为帧耗时（毫秒），`width` 和 `height` 为渲染宽高（像素），`frameScale` 为渲染缩放比例。`reflectionFps` 与 `probeFps` 分别指地面反射和环境探针每秒的更新次数。部分设备或渲染器会省略尚无采样值的字段。

以下 JSON 分别作为 `itasha_drive` 的参数，在当前工程上执行。第三条后读取 `roadPosition`、`lateralMetres` 和 `speedKmh`。最后一条会把停车点、时段、天气、光照和试漆作为一次可撤销编辑写回工程。试漆用 `finish` 指定 `gloss`、`satin` 或 `matte`，选 `project` 恢复原漆面。如果只想观察，最后一步改成 `{"action":"stop"}`。

```json
[
  {"action":"start","route":"neon","camera":"quarter","speed":60,"weather":"rain","time":"night"},
  {"action":"set","camera":"chase","finish":"satin","lights":true,"backgroundBlur":0.35},
  {"action":"set","paused":true},
  {"action":"park"}
]
```

手动接管用 `{"action":"set","input":{"steer":0.25,"throttle":0.4,"durationMs":500}}`。正方向左转，负方向右转。单次输入持续 50–3000 毫秒，发送零值可提前释放。巡航用 `{"action":"set","mode":"cruise","paused":false,"speed":80}`。当 `trafficAvailable` 为真时，可用 `{"action":"set","mode":"cruise","lane":"outer","traffic":true}` 变到外侧车道。`inner` 切回内侧，`hold` 保持当前位置。手动操作会取消变道，方向盘与路况属于虚拟预览。

也可直接在设计模式调用 `itasha_set_scene`，传 `{"scene":"coast","time":"dawn","roadPosition":48,"roadLane":-1.59,"backgroundBlur":0.3}`。切换场景会先应用该场景的默认值，再应用本次指定的参数。设计和路试共用三维场景，`setting` 可省略，保留兼容值 `"model"`。路试直达链接使用 `?drive=neon&camera=quarter&speed=55`，只读内置路线和取景参数，不会导入文件或自动改稿。

## 画板与图层

用 `itasha_set_workspace` 传 `{"mode":"split","face":"left"}`。选择画板前后都可以用 `itasha_get_design` 查看 `workspace`、`activeFace`、`selectedIds` 和工程字体清单 `fonts`。回到单独三维视图时传 `{"mode":"3d"}`。

以下参数可以制作带有金色渐变的矢量星标，叠放文字，然后一次移动整组。调用时将示例中的 `星标ID` 和 `文字ID` 替换成前两步返回的 `id`。ID 会在复制、导入或新建图层时生成。

| 调用顺序 | 参数 |
| --- | --- |
| `itasha_add_vector` | `{"face":"left","x":0.46,"y":0.59,"width":0.078,"vector":{"shape":"star","sides":5,"fill":"#ffc513","gradient":{"to":"#fff29a","angle":35}}}` |
| `itasha_add_text` | `{"face":"left","x":0.54,"y":0.59,"width":0.067,"text":"01","color":"#ffffff","curve":18}` |
| `itasha_batch_layers` | `{"ids":["星标ID","文字ID"],"command":{"action":"group"}}` |
| `itasha_batch_layers` | `{"command":{"action":"transform","dx":0.025,"dy":-0.015,"rotation":-6,"scale":1.1}}` |

`itasha_edit_layer` 和 `itasha_edit_layout` 接受完整的 `vector` 或 `effects` 对象。矢量锚点及贝塞尔手柄是相对图层框的绝对坐标，描边宽度以图层宽为单位。蒙版、外描边、投影偏移和羽化依照图层短边计算。比如 `{"id":"星标ID","effects":{"blend":"screen","mask":{"shape":"fade","angle":90},"outline":{"color":"#ffffff","width":0.012}}}`。清除效果用 `"effects":{}`。

若要把一张贴图沿左侧续到前杠，先传 `{"id":"图层ID","action":"check","to":"front","share":0.55}` 给 `itasha_continue_layer`。返回的 `source` 和 `target` 是建议的中心及宽度，`seam` 包含两面的接点和估算误差 `gap`（单位为车长）。确认后将 `action` 改为 `apply`。工具会移动原层并返回新层的 `layerId`。两层可独立编辑。只支持相邻的侧面与前后杠、前盖与前杠，需先取消编组并解除锁定。

## 工具速查

| 工具 | 用途 | 关键输入或行为 |
| --- | --- | --- |
| `itasha_plan_concepts` | 生成三套候选方案 | 可传 `assetId` 和 `from: left / right` |
| `itasha_apply_concept` | 应用最新一批中的提案 | `proposalId` |
| `itasha_review_composition` | 读取六面构图检查 | 可传 `proposalId` |
| `itasha_improve_composition` | 微调自动层 | `apply` 默认关闭 |
| `itasha_suggest_focus` | 查询人物焦点建议 | `assetId` |
| `itasha_render_preview` | 获取授权的预览小图 | `size` 为 480 或 960，可传 `face`、`proposalId` |
| `itasha_get_design` | 读取工程 | 车型、轮毂、左右 UV 底图与强度、建议车衣模板、画质、当前面、图层 ID、相机及路试遥测。`checkShare` 可检查分享条件 |
| `itasha_list_library` | 搜索素材、场景、车型 | `kind` 取 `assets / scenes / cars / kits / presets / colorways / showcases / all`。支持 `query`、`group`、`assetType`，素材分页将 `nextOffset` 传给 `offset`，`limit` 为 1–100 |
| `itasha_apply_preset` | 应用方案 | 传 `id` 和 `target`，选择 `wrap` 套用涂装或 `design` 打开整车方案。可传 `colorway` 改用立绘 ID 及对应配色。精选展用 `source=showcase, target=design` |
| `itasha_drive` | 三维路试 | `action` 取 `start / set / status / park / stop`，可选路线、机位、时段、天气、车灯、车流、巡航车道、镜头、调色与驾驶输入 |
| `itasha_get_surface` | 查可贴范围 | 必传 `face`，可给 `x, y, width, ratio`。提供人物 `assetId` 可取得建议贴图参数和眼部焦点 |
| `itasha_check_layout` | 校对 | 可指定 `face`、`checkText` 与 `minimumPpi`，查看覆盖率、门缝、文字遮挡和有效 PPI |
| `itasha_recommend_paint` | 取色 | 给 `assetId` 或使用主图，可用 `source` 指定十六进制色。各返回三套对比色和相近色 |
| `itasha_inspect_view` | 等待当前渲染并探测 | `graphics` 返回当前画质与实际画布参数。可传 `point:{x,y}`、`points` 与 `includeLayers`。可贴点返回 `hit` 和可能的 `layerId`，窗户或背景返回空命中 |
| `itasha_import_asset` | 导入新图片 | 传 `dataUrl`、`base64` 和 `mimeType` 组合或公开 HTTPS `url` 三者之一。可选 `name`。用 `place` 加贴花，或用 `uvLayout` 和可选的 `uvSide` 套用车身底图。返回 `assetId`、`asset` 和 `layer` |
| `itasha_place_asset` | 放置已有素材 | `assetId, face, x, y`，可给宽度、旋转、翻转和透明度 |
| `itasha_set_workspace` | 切换画板 | `mode` 取 `split / 3d`，可传 `face` |
| `itasha_add_vector` | 绘制矢量 | 必传 `face`、`vector`，可给中心、宽度、比例与效果 |
| `itasha_batch_layers` | 选区和成组编辑 | 可传 `ids`、主层 `primary` 和 `command`。省略命令只选择，省略 ID 使用当前选区 |
| `itasha_import_font` | 导入字体 | `name` 和 `dataUrl`，支持 TTF、OTF、WOFF、WOFF2。返回工程字体 ID。不会读取外链或返回字体二进制数据 |
| `itasha_add_text` | 加文字 | `text, face, x, y`，可给副标题、字体、描边、字距，`fontId` 使用工程字体，`curve` 取 −180° 到 180° |
| `itasha_continue_layer` | 跨面续贴 | `id, to, action`，支持 `check / apply`，原面占比 `share` 为 0.1–0.9 |
| `itasha_edit_layer` | 精确编辑 | `id` 加属性补丁，`pivot` 可选 `center / focus`，允许移动到画面边缘外形成出血 |
| `itasha_edit_layout` | 批量编辑 | `changes` 为 1–80 个补丁。整批成功才提交，一次撤销可恢复整批 |
| `itasha_manage_layer` | 选中、复制、删除、排序 | `id, operation`，重排再给 `index` |
| `itasha_mirror_side` | 复制到对面 | `from` 为 `left / right`，可只传输一个 `layerId` 或一组 `ids`，文字默认正读 |
| `itasha_auto_layout` | 智能排版 | `assetId, from, mode, scheme, mirror, avoid, decoration, recolor, kit, kitColors`，均可省略 |
| `itasha_set_focus` | 标记立绘重点 | `assetId` 加 `focus:{x,y,width}`，基于未翻转的源图，传 `null` 清除自定义焦点 |
| `itasha_replace_asset` | 原位换图 | `layerId, assetId`，`all:true` 同步未锁定的同源图层，保留中心和宽度 |
| `itasha_protect_area` | 添加保护区 | `face, x, y, width, height, shape`，形状 `rect / ellipse`。传已有 `id` 可修改 |
| `itasha_unprotect_area` | 移除手绘保护区 | 传当前车型的保护区 `id`，保留模型自带的部件隔离 |
| `itasha_set_vehicle` | 切换三维车型 | 使用目录返回的 `id`，也可使用当前工程已导入的车模。连续选车时以最后一次选择为准。等 `itasha_get_design` 的 `pendingCarId` 为 `null` 并确认 `carId` 后再应用 UV |
| `itasha_export_uv_template` | 下载 UV 模板或展开已有底图 | `layout` 取 `studio / native / source` 时，`size` 可选 2048、4096、8192，`wire: true` 下载网格。`tesla` 仅支持 1024 宽蒙版。`underlay:true` 把现有底图转成 `studio` 展开图 |
| `itasha_set_uv` | 套用原车 UV 图 | 已导入的 `skin` 类 `assetId`，传 `null` 移除。可用 `side` 指定 `left / right`，用 `opacity` 指定 0–1 的强度 |
| `itasha_set_paint` | 漆面与图案色 | `base, primary, accent, line` 为 `#RRGGBB`，`coat, metal` 为 0–1，`finish` 取 `gloss / satin / matte`，`paintEffect` 取 `none / metallic / pearl / chameleon / carbon / orangePeel` |
| `itasha_set_wheels` | 四轮联动 | `style` 取 `stock / five / split / mesh / aero / rally`，`finish` 取 `satin / polished / matte`。`color` 为 `#RRGGBB` 或 `null`。`focus:true` 查看前轮，`reset:true` 恢复原厂 |
| `itasha_set_rendering` | 设备画质 | `quality` 为 `low / adaptive / high / ultra`，`road` 还可选 `follow`。`clarity` 开启全景清晰，`persist` 控制本机保存，`monitor` 开关会话性能采样 |
| `itasha_export_photo` | 预检或下载摄影图 | `action` 为 `check / download`，`samples` 为 1、4 或 8。长边 320–15360 像素，JPEG 上限 8192。画幅可选 `16:9 / 3:2 / 1:1 / 4:5 / 9:16` |
| `itasha_export_tesla_wrap` | 合成车衣 | 必填 `format` 为 `check / png / usb`，另可传 `name`、`templateId` 和已导入的 `baseAssetId` |
| `itasha_set_scene` | 环境 | `scene` 为内置三维场景 ID，`weather` 取 `sun / cloud / rain`。支持 `time`、`roadPosition`、`roadLane`、曝光、环境光、积水、灯、景深、`lens` 和 `grade`。室内保持干地 |
| `itasha_set_camera` | 视角及预览 | 传预设 `view` 或方位、仰角和缩放。`preview:true` 隐藏工具 |
| `itasha_focus_layer` | 放大图层 | `id`，默认对焦人物，`subject:false` 查看整层 |
| `itasha_history` | 撤销或重做 | `action` 取 `undo / redo`，与手工编辑共用历史 |

## 坐标和事务

换车时可给自动图层保留初始车型、中心和宽度。返回图层中的 `fitOrigin` 是可选的只读信息。改变颜色或透明度会保留参照位置，主动移动或缩放后将以当前摆放为准。

- 贴花坐标相对指定车身平面。`left / right / hood / front / rear / roof` 依次对应左侧、右侧、前盖、前杠、车尾和车顶。原点在左上角，向右和向下为正，(1, 1) 是右下角。位置为图层中心，宽度占所在面的比例，角度顺时针为正。`ratio` 为图像宽高比。图层从底到顶排列，最下层的索引为 0。
- `inspect_view.point` 是相对画布的屏幕坐标，返回值中的 `canvas` 给出画布在页面中的 CSS 像素位置和尺寸。将命中结果转换为图层坐标时使用 `hit.face, hit.x, hit.y`。模型保护以可贴材质为准，`get_surface` 的区间用于预估。
- `set_camera` 的 `azimuth, elevation` 使用度。`get_design.camera` 中的 `angle, pitch` 使用弧度。`zoom:1` 表示 100%，范围 0.42–5，`panX, panY` 相对工作区宽高。预设可用 `free, left, right, front, rear, hood, roof, backCorner`。
- 排版风格为 `sprint / flow / clean`，配色策略为 `contrast / analogous`。自动布局按底漆和图案为新标题匹配字色，保留手动和锁定图层，重新生成的图层可能更换 ID。先读后写，每次重排或撤销后刷新 ID。手动镜像默认追加，设 `replace:true` 会清除目标侧未锁定图层，不能与单个 `layerId` 合用。
- 选中、相机和预览属于界面状态。工程内容变更进入撤销历史。锁定的图层应先单独解锁。用户正在拖动、资源仍在载入或工程已经改变时，等待当前操作结束并重新读取。`check_layout` 基于模型采样与投影，不能直接作为裁膜参数。
- 工具可使用已有素材 ID，也可导入 Agent 提供的图片。不能通过本机文件路径读取私有文件。Agent 可读取工程名、图层名与文字、素材名、尺寸、色值及其他设计参数，这些字段可能包含用户输入，请按普通数据处理。只给可信宿主授权。
