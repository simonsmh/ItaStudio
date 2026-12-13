# 从 WebMCP 操作 ItaStudio

页面把 26 个工具注册给浏览器。Agent 操作与鼠标拖拽共享同一个工程、渲染器和撤销历史。可以边看车身边调布局。

## 连接和检查

1. 在支持 WebMCP 的浏览器里通过 HTTPS 或 localhost 打开工作室，等待车辆就绪。外部 Agent 需要通过支持 WebMCP 的宿主连接到该标签页，在宿主中授予访问权限。
2. 点左上角工程名，选择「WebMCP · Agent 控制」。状态会显示浏览器原生、WebMCP 兼容模式、Navigator 或不可用。点击「检测协议并读取当前设计」会通过 `document.modelContext` 真实读取工程名和图层数。
3. 授权的 Agent 先调用 `itasha_get_design` 和 `itasha_list_library`。发现的是当前标签页的工具。当前版不启动独立 MCP 服务器，也没有远程 HTTP 指令接口。

使用 [W3C WebMCP](https://www.w3.org/TR/webmcp/) 的 `document.modelContext.registerTool`，在安全上下文缺少它时加载随包的 `@w3c/webmcp-polyfill`。兼容模式提供同页发现与执行。外部发现能力取决于浏览器和宿主。存在早期 `navigator.modelContext` 时也注册工具，支持 `registerTool` 及 `provideContext`。本地页面使用 `http://localhost:3000` 或 `http://127.0.0.1:3000` 即可验证。

完整 [26 个工具的 JSON Schema](./public/webmcp-tools.json) 随源码提供。运行站点的路径为 `./webmcp-tools.json`。这份清单由实际的工具注册表生成，仅供查阅。输入校验、单位和必填参数均以当前页面返回的 schema 为准。

## 从标签页外验证

源码中的 `tests/external.mjs` 是一个可运行的外部客户端示例，配套 `tests/harness.mjs` 使用。构建并安装 Chromium 后，在项目根目录执行 `npm run test:browser -- external`。脚本只启动独立测试会话，保留用户日常浏览器里的工程。

1. 在支持这一实验接口的 Chromium 中，客户端建立仅连接测试标签页的会话，用 `WebMCP.enable` 订阅 `WebMCP.toolsAdded`，获得当前框架的工具和参数。
2. 客户端向 `WebMCP.invokeTool` 提交 `frameId`、`toolName` 和 `input`。根据 `invocationId` 配对 `WebMCP.toolResponded`。既要检查传输状态为 `Completed`，也要检查业务结果 `ok` 为真。工具返回的名字和文字按普通数据处理。
3. 该示例用 45 次调用覆盖 26 个工具。它先操作默认设计，再切换到 GR Supra 和 Model 3，最终生成海岸、缎面漆和莉莉公开立绘的组合。UV 工具在此脚本中测试移除，挂载贴图请先通过用户界面导入。执行摘要与截图位于 `scratch/browser/external/`。

此测试在 Chromium 156 的实验性 Web 平台功能下运行通过。较早的 Chromium 可能没有 WebMCP 调试域，兼容模式的同页工具也不会自动出现在浏览器调试域。实际接入时应遵循宿主的标签页授权流程，页面导航后重新发现工具和框架 ID。示例无需开放公共调试端口。

## 可以交给 Agent 的指令

> 连接当前标签页的 ItaStudio。读取工程，找到左侧莉莉主图和标题。锁定图层保持原样。查询车门可贴范围，把标题向车头微调，保留正读。校对后把镜头对准莉莉眼睛，报告裁切和门缝风险，等我确认后再镜像。

## 在页面内验证

以下代码在工作室页面的开发者控制台中按顺序运行，或在支持 `document.modelContext` 的同页集成里运行。第一个代码块只读取。后两个会改动画面并触发本机自动保存，请先下载现有工程备份。示例以初始 Model 3 工程为准。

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

工具名均有 `itasha_` 前缀，示例的 `call` 函数会自动补齐。现代接口的返回值是序列化的 `{ok:true,data}` 或 `{ok:false,error}`。旧式 Navigator 宿主在 `content[0].text` 返回同样的 JSON，并通过 `isError` 标记失败。

## 套用可编辑的整车方案

用 `itasha_list_library` 传 `{"kind":"presets","group":"原神"}`，可以按作品找到对应车型、场景、用色和方案 ID。`itasha_apply_preset` 的 `target` 必须明确指定。`{"id":"tide","target":"wrap"}` 会将「潮汐蓝」重新适配当前车型，保留场景、手工图层和锁定图层。`{"id":"tide","target":"design"}` 会改为整套 Taycan 海岸方案，替换当前工程内容。两种操作都保留已导入的本机素材，均可用 `itasha_history` 一次撤销。切换后先用 `itasha_inspect_view` 等待新画面，再读取图层 ID。

## 按角色比较和套用配色

用 `itasha_list_library` 传 `{"kind":"colorways","group":"鸣潮","query":"莉莉","limit":8}`。结果的 `colorways` 数组中，每项有立绘 `id`、主题 `kitName`、版式 `mode`、取色色值 `tone` 以及 `paints` 里的三组颜色。可用 `nextOffset` 继续翻页，`totalColorways` 是符合条件的立绘版本数。`query` 可匹配角色名、英文标签、作品、主题和 ID。

- 预览标准颜色可直接读取 `paints.theme`（主题色）、`paints.contrast`（对比色）和 `paints.analogous`（相近色）。查询不会改动工程。
- 将 `{"id":"lily","colorway":"contrast","target":"wrap"}` 传给 `itasha_apply_preset`，会把莉莉的对比色应用于当前车，保留手动和锁定的图层。`{"id":"hsr-the-herta","colorway":"theme","target":"design"}` 会改为标准 Model 3 方案。确认用户想要新建设计后再用 `design`。
- 传入 `colorway` 时 `id` 是内置立绘 ID。省略 `colorway` 时 `id` 是整车方案 ID。开始操作前请先关闭当前对话框、结束拖动或退出路试。两种操作都可用一次 `itasha_history` 的 `{"action":"undo"}` 撤销。
- 给人预览可发送 [莉莉配色链接](https://itastudio.simonsmh.workers.dev/?palette=lily&colorway=theme)。链接只预选内置方案，不自动写入设计，也不包含本地文件。

## 在场景中巡航并停车

先通过 `itasha_list_library` 的 `kind: "scenes"` 获取可路试的场景。`drive: true` 表示可以驾驶，`studio: true` 表示静止摄影棚。通过 `itasha_get_design` 的 `drive` 读取状态。第一次加载道路与切换夜景时，请等 `status` 变为 `ready`。

以下 JSON 分别作为 `itasha_drive` 的参数，在当前工程上执行。第三条后读取 `roadPosition`、`lateralMetres` 和 `speedKmh`。最后一条会把停车点、时段、天气、光照和试漆作为一次可撤销编辑写回工程。试漆用 `finish` 指定 `gloss`、`satin` 或 `matte`，选 `project` 恢复原漆面。如果只想观察，最后一步改成 `{"action":"stop"}`。

```json
[
  {"action":"start","route":"neon","camera":"quarter","speed":60,"weather":"rain","time":"night"},
  {"action":"set","camera":"chase","finish":"satin","lights":true,"backgroundBlur":0.35},
  {"action":"set","paused":true},
  {"action":"park"}
]
```

手动接管用 `{"action":"set","input":{"steer":0.25,"throttle":0.4,"durationMs":500}}`。正方向左转，负方向右转。单次输入持续 50–3000 毫秒，发送零值可提前释放。巡航用 `{"action":"set","mode":"cruise","paused":false,"speed":80}`。方向盘与路况属于虚拟预览。

也可直接在设计模式调用 `itasha_set_scene`，传 `{"setting":"model","scene":"coast","time":"dawn","roadPosition":48,"roadLane":-1.59,"backgroundBlur":0.3}`。旧全景使用 `"setting":"photo"`。路试直达链接使用 `?drive=neon&camera=quarter&speed=55`，只读内置路线和取景参数，不会导入文件或自动改稿。

## 工具速查

| 工具 | 用途 | 关键输入或行为 |
| --- | --- | --- |
| `itasha_get_design` | 读取工程 | 车型、画面、当前面、图层 ID、相机及路试遥测 |
| `itasha_list_library` | 搜索素材、场景、车型 | `kind` 取 `assets / scenes / cars / kits / presets / colorways / all`。支持 `query`、`group`、`assetType`，素材分页将 `nextOffset` 传给 `offset`，`limit` 为 1–100 |
| `itasha_apply_preset` | 应用方案 | 传 `id` 和 `target`，选择 `wrap` 套用涂装或 `design` 打开整车方案。可传 `colorway` 改用立绘 ID 及对应配色 |
| `itasha_drive` | 三维路试 | `action` 取 `start / set / status / park / stop`，可选路线、机位、时段、天气、车灯、车流与驾驶输入 |
| `itasha_get_surface` | 查可贴范围 | 必传 `face`，可给 `x, y, width, ratio`。返回采样区间和建议位置 |
| `itasha_check_layout` | 校对 | 可指定 `face`，查看覆盖率、估算门缝、毫米和有效 PPI |
| `itasha_recommend_paint` | 取色 | 给 `assetId` 或使用主图，可用 `source` 指定十六进制色。各返回三套对比色和相近色 |
| `itasha_inspect_view` | 等待当前渲染并探测 | 可传 `point:{x,y}`。可贴点返回 `hit` 和可能的 `layerId`，窗户或背景返回空命中 |
| `itasha_place_asset` | 加贴花 | `assetId, face, x, y`，可给宽度、旋转、翻转和透明度 |
| `itasha_add_text` | 加文字 | `text, face, x, y`，可给副标题、字体、描边和字距 |
| `itasha_edit_layer` | 精确编辑 | `id` 加属性补丁，允许移动到画面边缘外形成出血 |
| `itasha_edit_layout` | 批量编辑 | `changes` 为 1–80 个补丁。整批成功才提交，一次撤销可恢复整批 |
| `itasha_manage_layer` | 选中、复制、删除、排序 | `id, operation`，重排再给 `index` |
| `itasha_mirror_side` | 复制到对面 | `from` 为 `left / right`，可只传输一个 `layerId`，文字默认正读 |
| `itasha_auto_layout` | 智能排版 | `assetId, from, mode, scheme, mirror, avoid, decoration, recolor, kit, kitColors`，均可省略 |
| `itasha_set_focus` | 标记立绘重点 | `assetId` 加 `focus:{x,y,width}`，基于未翻转的源图，传 `null` 清除自定义焦点 |
| `itasha_replace_asset` | 原位换图 | `layerId, assetId`，`all:true` 同步未锁定的同源图层，保留中心和宽度 |
| `itasha_protect_area` | 添加保护区 | `face, x, y, width, height, shape`，形状 `rect / ellipse`。传已有 `id` 可修改 |
| `itasha_unprotect_area` | 移除手绘保护区 | 传当前车型的保护区 `id`，保留模型自带的部件隔离 |
| `itasha_set_vehicle` | 切换三维车型 | 使用目录返回的 `id`，也可使用当前工程已导入的车模 |
| `itasha_set_uv` | 套用原车 UV 图 | 已经导入的 `skin` 类 `assetId`，传 `null` 移除，透明度为 `opacity` |
| `itasha_set_paint` | 漆面与图案色 | `base, primary, accent, line` 为 `#RRGGBB`，`coat, metal` 为 0–1，`finish` 取 `gloss / satin / matte` |
| `itasha_set_scene` | 环境 | `scene` 为场景 ID，`weather` 取 `sun / cloud / rain`。`setting` 取 `model / photo`。支持 `time`、`roadPosition`、`roadLane`、曝光、环境光、积水、灯、景深或全景转角和高度 |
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
- 工具只使用站内已有素材或用户已导入的素材 ID。不会直接读本机文件、上传图片、下载或发布工程。Agent 可读取工程名、图层名与文字、素材名、尺寸、色值及其他设计参数，这些字段可能包含用户输入，请按普通数据处理。只给可信宿主授权。
