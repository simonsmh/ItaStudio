# 开发指南

[项目首页](../README.md) · [使用指南](./usage.md) · [部署指南](./deployment.md)

## 运行项目

在仓库根目录使用 Node.js 24 和 npm。`npm ci` 会按锁文件安装依赖。

```sh
npm ci
npm run dev
```

访问 [localhost:3000](http://localhost:3000/)。开发和预览服务默认都使用 3000 端口，端口被占用时会退出。要同时运行两者，可以分别用 `npm run dev -- --port 5173` 和 `npm run preview -- --port 4173`。预览前先运行 `npm run build`。

仓库包含启动编辑器所需的车模、预设、场景和缩略图。[Vite 中间件](../vite.config.ts)会按需读取[素材清单](../cloudflare/media.json)中的缺失文件，核对大小和 SHA-256。要离线开发或运行覆盖全车库的测试，先联网执行 `npm run media:pull`，然后重新构建。普通页面开发无需 R2 写权限。

## 从哪里开始改

| 要改的功能 | 入口 |
| --- | --- |
| 浮窗、贴花手柄、导入和导出 | [src/ui](../src/ui/)、[files.ts](../src/studio/files.ts)、[output.ts](../src/studio/output.ts) |
| 图层、撤销、工程状态与 Agent 操作 | [store.ts](../src/studio/store.ts)、[webmcp.ts](../src/studio/webmcp.ts) |
| 平面画板与批量编辑 | [FlatDesk.tsx](../src/ui/FlatDesk.tsx)、[batch.ts](../src/studio/batch.ts)、[continuation.ts](../src/studio/continuation.ts) |
| 矢量、文字、蒙版和混合 | [vector.ts](../src/studio/vector.ts)、[lettering.ts](../src/engine/lettering.ts)、[layerCompositor.ts](../src/engine/layerCompositor.ts) |
| 整车提案、构图评分与预览 | [concepts.ts](../src/studio/concepts.ts)、[composition.ts](../src/studio/composition.ts)、[agentDesign.ts](../src/studio/agentDesign.ts) |
| 智能布局、配色和精选涂装 | [layout.ts](../src/studio/layout.ts)、[src/editions](../src/editions/) |
| 相机、漆面材质和贴图投影 | [stage.ts](../src/engine/stage.ts)、[surfaces.ts](../src/engine/surfaces.ts)、[projection.ts](../src/engine/projection.ts) |
| 路试、光照、天气和后期 | [src/engine/roads](../src/engine/roads/)、[软件渲染器说明](../src/engine/roads/cpu/README.md) |
| 分享入口、公共预览与链接格式 | [main.tsx](../src/main.tsx)、[PublicView.tsx](../src/ui/PublicView.tsx)、[shareLink.ts](../src/studio/shareLink.ts)、[sharePacket.ts](../src/studio/sharePacket.ts) |
| 精选展与教程 | [showcase.ts](../src/studio/showcase.ts)、[作品贡献指南](./contributing-designs.md) |
| 自动保存及本机版本 | [draftStorage.ts](../src/studio/draftStorage.ts)、[versions.ts](../src/studio/versions.ts)、[versionVault.ts](../src/studio/versionVault.ts) |
| 车型、立绘、装饰和翻译 | [src/data](../src/data/)、[src/i18n](../src/i18n/) |

界面和 WebMCP 工具共用同一套编辑操作。增加命令时，在编辑器状态层实现修改、校验和撤销，再从两处调用。调整贴图坐标时，同时检查拾取、WebGL 和软件渲染三个路径，尤其是左右侧文字和接缝。

## 图案与焦点数据

[八套装饰主题](../src/data/motifs/atelier/)使用手绘路径，分为侧面、机盖、前杠、后杠和顶盖五种比例。`npx tsx tools/atelier.ts` 重新生成独立贴纸的 SVG、WebP 和尺寸表。修改后请对照 [atelier.test.ts](../tests/atelier.test.ts) 检查边界、透明度和素材编号。

[landmarks.json](../src/data/landmarks.json) 记录内置图像可见边界和人工校核的眼位，坐标单位为原图长宽的万分之一。导入图片的焦点建议使用本机缩略图的透明范围和局部对比。估算不可靠时可以只建议轮廓区域或不提供建议。用户点击确认才会变更工程。

[对比度排序参数](../src/data/focal-contrast.json)随源码提供，构建和使用不需要 Python。以下可选步骤在开发机按作品和角色分组，用内置立绘逐一提取局部样本，留出约五分之一的角色组。只读取素材目录，无需上传图片。复算需已拉取原图，使用 NumPy 2.3.5 与 scikit-learn 1.8.0。

```sh
npx tsx tools/focus/features.ts
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 python3 tools/focus/fit.py
```

结果写入 `scratch/focus/focal-contrast.json`，不会覆盖站点文件。不同底层数学库或素材版本可能改变拟合结果。更新参数前请验证透明立绘、纯色图、无脸图和导入图片的手工校正流程。

## 测试

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run test:webgl
```

浏览器测试读取 `dist/`，默认临时启动本机 3182 端口。可以用 `CHROME` 指定现有 Chromium 的可执行文件，用 `URL` 指定已运行且以斜杠结尾的站点地址，用 `CAPTURES` 指定截图与下载目录。WebGL 测试使用 SwiftShader，运行耗时不能代表独立显卡帧率。

以下命令适合按改动范围选跑。带 `--` 的命令接受多个[测试脚本名](../tests/)，省略 `.mjs` 后缀。

| 验证范围 | 命令 |
| --- | --- |
| 精选展、链接隐私、语言、版本和多标签页 | `npm run test:browser -- gallery sharing publicviews publicworks versions drafttabs` 和 `npm run test:webgl -- sharing` |
| 所有内置车型、角色、三种版式和左右两侧的组合 | `npm run test:matrix` |
| 画板、批量变换、矢量节点、工程字体与跨面续贴 | `npm run test:browser -- flatdesk multilayer vector lettering continuation` 和 `npm run test:webgl -- flatdesk` |
| 蒙版、透明像素、混合与 16K 分块描边 | `UHD=1 npm run test:browser -- layereffects` |
| 提案试穿、风险定位、手动调焦和撤销 | `npm run test:browser -- concepts composition subject` 和 `npm run test:webgl -- concepts composition` |
| 语言、精选方案、图层焦点 | `npm run test:browser -- language editions pivot` |
| 路试、停靠、场景直达链接、车型搜索 | `npm run test:browser -- drive parked roadlink catalog` |
| 实际标签页中的 [WebMCP](../WEBMCP.md) 工具发现与执行 | `npm run test:browser -- external examples` |
| Tesla 车衣分区、PNG 合成、ZIP 和车型校样 | `node tests/tesla-render.mjs` 和 `npm run test:browser -- tesla atlases` |
| 摄影棚、漆面、摄影导出与取消 | `npm run test:browser -- materials photography` 和 `npm run test:webgl -- materials photography` |
| 分块摄影长边 15360 像素 | `BIG_STILL=15360 SAMPLES=1 npm run test:browser -- photography` |
| 拖动预览局部上传和恢复、输入延迟与历史 | `npm run test:webgl -- ink manipulation` |
| 天空转向、反射着色器、透明玻璃与车身边缘 | `npm run test:webgl -- optics` |
| 原车 UV 分侧替换、混合模板、强度、重开工程和 Tesla 图片往返 | `npm run test:browser -- bodyuv uvreuse sourceuv uvbake teslauv teslatrims` 和 `npm run test:webgl -- bodyuv uvreuse uvbake teslauv` |
| 室内外场景、变道、摄影与车衣颜色隔离 | `npm run test:browser -- venues filmcamera shutter` 和 `npm run test:webgl -- venues filmcamera shutter` |
| 快慢快门、8 次分时轮辐采样 | `WHEEL_SAMPLES=8 npm run test:browser -- shutter` |
| 同机位的远景细节与车门字样 | `npm run test:browser -- lens` 和 `npm run test:webgl -- lens` |
| 画质、测速、轮毂和雨天 | `npm run test:webgl -- graphics benchmark benchauto rims weather` |

本地排查渲染时，可用 [WebGL 2](http://localhost:3000/?renderer=webgl) 和 [WebAssembly](http://localhost:3000/?renderer=cpu) 两条路径对比同一份工程。高分辨率测试可用 `UHD=1 npm run test:webgl -- quality` 检查 8K 照片，或用 `UHD=1 npm run test:browser -- wide` 检查 32768 × 8192 的透明侧面图。后者建议至少预留 500 MiB 临时空间。

### 分享链接与本机版本的兼容性

- 首先解析 URL 片段。`#gallery`、`#showcase=`、`#ita=` 在启动个人工作室前分流。损坏的片段也应停留在只读页，不能处理路试等附加参数。打开分享时不要启动当前工程的 IndexedDB 连接或注册编辑工具。
- `#ita=1.` 使用固定字典和固定字段顺序。修改压缩库、字典、内置 ID 或投影规则时，应保留解码已有链接的能力。需要不兼容的压缩变更时使用新前缀，并保留旧解码器和固定样例。不要在日志或遥测里收集片段。
- 自动保存使用原有 `keyval-store`。写入时在一个事务内比较更新标记，过时的标签页只能另存到版本库。`itastudio:versions:v1` 单独存储版本、预览与按内容去重的素材。恢复或创建分享副本时，原稿备份与新分支一起提交，确认成功后才替换编辑器内的工程。
- 在本机开启开发服务器后可用 `URL=http://127.0.0.1:5173/ node tests/versionsStorage.mjs` 验证配额不足回滚、删除与分支引用、打包和恢复。把端口换成本机实际端口。这个测试在独立浏览器中直接导入源码模块。

## 更新素材和生成文件

常规开发可以直接使用仓库里的生成文件。更改素材前请核对[来源与许可](../public/credits.md)，在提交中保留署名、原始链接和修改说明。原始车模下载件和调研缓存不属于构建输入。

### 车模

[车模来源清单](../tools/vehicle-sources.json)记录 25 个可复现的车模源文件、上游署名、许可页面和 SHA-256。按 ID 取回原始 GLB 并验证时使用 `node tools/vehicle-sources.mjs model3-highland models-plaid`。省略 ID 会读取清单中的全部车模。文件缓存在 `scratch/vehicle-sources/`，其中 `originals/` 是解压后的转换输入。执行 `node tools/vehicles.mjs scratch/vehicle-sources/originals model3-highland` 可转换单辆车。源文件和工作缓存不参与站点发布。

用 `npm run test:browser -- fleetquality vehicleimport wheelcalibration` 验证车库筛选、GLB 材质投影和轮轴数据的工程往返。更新测量数据前，请先核对来源和轴距，用 `npx tsx tools/model-readiness.ts --check` 检查全库，确认后去掉 `--check` 更新测量结果。准备度是预览质量指标，不能证明符合实车钣金尺寸。

下面以旧款 Model 3 为例。`/path/to/originals` 中需要有文件名以来源 UID 开头、带原始许可信息的 GLB。烘焙依赖 Python、NumPy、SciPy 和 embreex。新车型需要先在[车型转换脚本](../tools/vehicles.mjs)或[车辆清单](../tools/vehicle-roster.mjs)中标定长度、朝向和车漆、玻璃、轮组等材质。

```sh
node tools/vehicles.mjs /path/to/originals model3
node tools/vehicle-axles.mjs model3
npx tsx tools/guides.ts model3
# 在另一终端运行 npm run dev 后，从实际模型渲染透明缩略图
node tools/vehicle-thumbs.mjs model3
npx tsx tools/vehicle-check.ts model3
```

标记为改型预览的新年款基础模型、目标车长、轴距和车高见 [tesla-models.mjs](../tools/tesla-models.mjs)。按上面顺序将 `model3` 换成 `model3-2024-performance` 即可从旧款源模型重做高性能版预览。`derivedFrom` 记录原始来源。请勿覆盖旧 ID。S 和 X 的尺寸分别参考 Tesla 车主手册的 [Model S](https://www.tesla.com/ownersmanual/models/en_us/GUID-91E5877F-3CD2-4B3B-B2B8-B5DB4A6C0A05.html) 和 [Model X](https://www.tesla.com/ownersmanual/modelx/en_us/GUID-91E5877F-3CD2-4B3B-B2B8-B5DB4A6C0A05.html) 尺寸表。原始模型沿用各自的轮距，悬架取中位高度。

[独立展开算法](../src/engine/bodyUV.ts)在建立拾取索引之前按三角面选择区域，只拆开跨区共享的顶点。当独立展开与另一种 UV 共用时，`_nativeuv` 保存第二组坐标。左右混用两种展开方式时，WebGL 和 WebAssembly 都按像素判断车身中心线。新模板必须保留[已有的坐标约定](../src/engine/uvCharts.ts)，或单独引入带兼容逻辑的新格式。Tesla 预览复用[导出分区](../src/engine/teslaProjection.ts)，在 Worker 中生成反查表，工程始终保存原图。[展开已有底图](../src/engine/uvBake.ts)按三角面插值原始坐标和车身横坐标，逐块选择最外层车漆，写入带透明通道的 PNG。Tesla 导出优先保留车机原图，按模板中线限制其余类型的采样范围。

检查六个方向的可贴区域、轮轴和车窗遮挡。模型自带纹理坐标时，也要确认车身覆盖率和 UV 岛是否重叠。`python3 tools/catalog.py` 使用 requests 联网刷新 vPIC 车型索引，索引本身不包含三维几何。

[源 UV 重排](../src/engine/sourceUV.ts)保留原作者的图块轮廓。图块按车身侧别和原始坐标连通性拆分，重新定向并留出边距。使用 `UV_SIZE=4096 npx tsx tools/source-uv-audit.ts` 检查已支持车型。支持清单和方法版本写在 [sourceUV.ts](../src/data/sourceUV.ts) 中。已发布的模板要保持兼容，尤其注意车门的水平朝向和左右侧别。

### 车衣、插画和预览

- Tesla 掩模由 `npx tsx tools/teslaMasks.ts /path/to/custom-wraps` 生成，输入版本和校准方法见[模板说明](../public/tesla/NOTICE.md)。构建后可用 `node tools/tesla-samples.mjs` 生成旧款 Model 3 的校样和 USB 包。
- 插画归档的处理流程见 [ark-assets.mjs](../tools/ark-assets.mjs) 和 [series-assets.mjs](../tools/series-assets.mjs)。新增扩展资源时请同步更新[托管清单](./deployment.md#维护扩展素材)。
- 构建后运行 `node tools/edition-previews.mjs` 重拍精选方案。`VIEWS=side,night node tools/edition-previews.mjs ed-si` 只拍祀的侧面和雨夜。其他方案和场景分别使用 `node tools/preset-previews.mjs` 与 `node tools/road-previews.mjs`。
- 更换默认涂装后，构建一次，再运行 `node tools/openings.mjs` 更新启动预览，然后重新构建。`node tools/samples.mjs` 可生成示例工程和照片，设置 `SKIP_SHEETS=1` 可跳过大幅分面导出。

### 渲染器与文档

修改[软件渲染器](../src/engine/roads/cpu/)的 C 代码后，用 Zig 重新生成单线程和多线程模块。`ZIG` 可以指向本机 Zig 可执行文件。

```sh
ZIG=/path/to/zig bash tools/road-cpu.sh
```

将 `public/roads/cpu/v2/drive.wasm` 和 `public/roads/cpu/v2/parallel.wasm` 与源文件一并提交。`npm run notices` 根据素材目录和依赖锁文件重新生成来源清单、第三方声明及 WebMCP 参考。`npm run build` 会自动执行这一步。
