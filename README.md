# ItaStudio · 痛车设计工作室

[打开在线工作室](https://itastudio.simonsmh.workers.dev/) · [首屏六套设计](./DESIGN.md) · [预览祀](https://itastudio.simonsmh.workers.dev/?edition=si) · [莉莉配色册](https://itastudio.simonsmh.workers.dev/?palette=lily&colorway=theme) · [霓虹雨夜巡航](https://itastudio.simonsmh.workers.dev/?drive=neon&camera=quarter&speed=55&time=night&weather=rain) · [海岸跟车](https://itastudio.simonsmh.workers.dev/?drive=coast&camera=chase&speed=85&time=dawn&weather=sun) · [线上版本](https://itastudio.simonsmh.workers.dev/version.json)

一个可静态托管的多语言 Three.js 车身设计器。首次进入会在三维摄影棚打开「莉莉 · 蝶影鎏金」，车型为第一代 Tesla Model 3。新建工程也从摄影棚开始。再次进入会恢复这个浏览器上次保存的工程，包括三维场景、机位和涂装。

![三维摄影棚中的默认设计](./public/ui/opening.webp)

## 首屏精选

| [莉莉 · 蝶影鎏金](https://itastudio.simonsmh.workers.dev/?edition=lily) | [八重神子 · 绯樱金屏](https://itastudio.simonsmh.workers.dev/?edition=yae) |
| --- | --- |
| [![珍珠白、紫金线与百合](./public/presets/ed-lily-side.webp)](https://itastudio.simonsmh.workers.dev/?edition=lily) | [![绯红漆、樱花与金边圆窗](./public/presets/ed-yae-side.webp)](https://itastudio.simonsmh.workers.dev/?edition=yae) |
| [黄泉 · 一刃渡川](https://itastudio.simonsmh.workers.dev/?edition=acheron) | [艾莲 · 赤潮巡鲨](https://itastudio.simonsmh.workers.dev/?edition=ellen) |
| [![墨线、彼岸花与朱月](./public/presets/ed-acheron-side.webp)](https://itastudio.simonsmh.workers.dev/?edition=acheron) | [![04 号赛车与旗格](./public/presets/ed-ellen-side.webp)](https://itastudio.simonsmh.workers.dev/?edition=ellen) |
| [流萤 · 萤海折光](https://itastudio.simonsmh.workers.dev/?edition=firefly) | [祀 · 山海留名](https://itastudio.simonsmh.workers.dev/?edition=si) |
| [![薄荷绿、光圈与机翼](./public/presets/ed-firefly-side.webp)](https://itastudio.simonsmh.workers.dev/?edition=firefly) | [![山水、玉璧和白文朱印](./public/presets/ed-si-side.webp)](https://itastudio.simonsmh.workers.dev/?edition=si) |

- 点卡片右下角的三条色带，查看棚拍、左右侧、前后杠、机盖、顶盖、实顶和雨夜。选「立绘」可单看人物的透明主图。点图可打开高清预览，用方向键换角度，原始尺寸下可拖动查看细节。点「复制示例链接」只分享内置示例，打开不会覆盖接收方的草稿。吟霖仍在第七位。
- 默认双侧自动搭配下，点首屏人物会套用配套的车漆、图层、题字和轮毂。直接拖动人物只会添加一张图。切到「装饰贴纸 → 主图搭配」可以把 66 个专属矢量部件拆开用。
- 六套主图均独立绘制，原来的五幅初版图和「祀 · 立绘」仍在素材库，旧工程自动保留原图。选中后在「图层」里可以围绕人物焦点缩放、旋转和翻转，两侧的车号、印章和落款保持正读。点「角色配色册」可试主题、对比、相近三套配色。
- [设计说明与实车参考](./DESIGN.md) 收录 54 张高清图、角色资料、车聚和赛事案例、WebMCP 试排反馈和施工限制。

## 界面语言

首次打开依次匹配浏览器偏好语言，支持简体中文、繁体中文、英语、日语和韩语。没有可用语言时显示英语。点顶部地球图标可切换或恢复「跟随浏览器」。设置只保存在本机。可临时使用 `?lang=zh-CN`、`?lang=zh-Hant`、[`?lang=en`](https://itastudio.simonsmh.workers.dev/?lang=en)、`?lang=ja`、`?lang=ko` 或 `?lang=auto`。

界面切换会保留镜头、选区和撤销记录，也不会改写工程中的题字、素材名或用户输入的内容。素材搜索可用本地化名称，WebMCP 始终使用稳定 ID。部分新角色暂用英文代号或社区译名。

## 画质和轮毂

点右上角的显示器图标切换画质。窗口下方显示当前实际渲染的像素尺寸。选择[极致画质与全景清晰](https://itastudio.simonsmh.workers.dev/?quality=ultra&clarity=1)可以直接查看文字和门缝。链接临时指定档位，在界面里选档会保存到本机。其他人在自己的设备上打开同一份工程时，可选择适合自己的档位。

| 档位 | 适合的操作 | 桌面硬件 WebGL 的静止画面上限 |
| --- | --- | --- |
| 流畅 | 低功耗设备和长时间路试 | 约 207 万像素，侧面贴图 2K |
| 自适应 | 空闲后按实景测速选档，雨景和路试可继续调节 | 标准起点约 829 万像素，实测通过可升至极致 |
| 高质量 | 放大看文字、漆面高光和轮辐 | 约 1475 万像素，提高阴影和反射分辨率 |
| 极致 | 高性能显卡精查成图 | 每个方向以 2 倍物理像素为目标，约 2123 万像素，侧面贴图最高 8K |

**场景测速**　硬件 WebGL 2 的自适应档会等当前画面稳定，空闲约一秒后逐档渲染。用浏览器 Performance API 测帧间隔、P95 和 CPU 提交时间，支持 GPU 计时器时还会异步读取 GPU 时间。标准档实测接近 60 FPS 且慢帧达标才会尝试高质量和极致，未达标则保留已测过的较低档。测速不写进工程，切后台、拖拽或编辑会中断。画质面板可停止或重新测速。手选档只测当前档，软件渲染不会在后台自动升级。

同一设备按视口像素、场景、时段、天气、清晰度等条件在本机保留最多八份结果，七天后失效。它们反映当前静止视角的绘制负载，行驶、雨夜和不同显卡的帧率会有差别。

画布按视口比例分配像素。移动设备、软件渲染和行驶中的预算更低，超出设备能力时也会限制尺寸。拖动中暂用较低分辨率，松手后恢复。路试可单独选档或跟随设计画质。高质量和极致以细节优先，帧率取决于设备。开启「全景清晰」暂时关闭景深与行驶模糊，拍照时同样生效，关闭后恢复工程原来的景深值。

在「车漆 → 轮毂」中可保留原厂样式单独改色，也可选择五辐、双五辐、交叉网辐、空力盘或多辐样式。可选缎面、抛光、哑光，输入 HEX 色值或沿用车身色。点击前轮特写可检查细节。85 款内置车型保留各自的轮胎和轴距，路试时轮辐跟随转动和转向。自行导入的 GLB 缺少对应的零件分区与轮轴标定，会保留模型原有轮组。

## 带着涂装上路

点击车名、场景旁的「路试」开始巡航。切换到跟车、前侧、正侧、引擎盖、航拍或环绕镜头，观察同一块车漆经过路灯、店面和阴影时的变化。在「路试设置」中可临时试用亮面、缎面、磨砂漆，切换时段、天气、积水、灯光、曝光和景深。路试照片按当前画幅重新渲染，最长边 3840 像素。

| 操作 | 键盘与触控 |
| --- | --- |
| 巡航 | 点击巡航，用 + 和 − 调到 10–150 km/h |
| 手动接管 | W / S 或上下方向键加速、减速和倒车，A / D 或左右方向键转向，空格刹车。手机有转向和踏板 |
| 取景 | C 换镜，拖动旋转，滚轮或双指缩放，双击复位 |
| 对照 | H 车灯，P 暂停，V 隐藏界面 |
| 保留当前停车点 | 暂停后点「在此处设计」，把位置、车道、天气、光照和试漆带回编辑器。一次撤销可还原 |
| 只看效果 | 选「返回设计」或用 Esc 退出，原工程不变 |

在编辑器的「场景」面板可切换摄影棚灯光，也可到街道挑选停车点。从摄影棚点击「路试」会前往霓虹街区。场景只使用三维模型。加载时的短暂占位图和场景缩略图均由同一个三维渲染器拍摄。

![三维霓虹路段的车身反射](./public/roads/previews/neon.webp)

- 11 条道路均为原创的循环路段，每条 8 段、全长 384 米，另有一个静止摄影棚。海岸、海滩、山道与阿尔卑斯有弯道和地形。建筑、道路、店招、路缘、灯和植被有三维空间位置。场景用于观察涂装，并未复刻实际城市完整路网。
- 硬件 WebGL 2 支持动态环境反射、车灯、湿地倒影、阴影、景深及稀疏对向车流。对向车辆是视觉模拟，无碰撞物理，工坊、摄影棚与软件渲染关闭车流。车轮随路程和转向联动，具体效果取决于车模拆分。
- 自适应画质以 60 FPS 为目标，按实际帧间隔与可用的 GPU 计时调整分辨率。行驶中可以在「路试设置」查看近期实测值。反射探针按方向轮换更新，探针帧率统计当帧有更新的次数。静止摄影棚按需绘制，雨天停车时单独更新雨景。系统开启「减少动态效果」会暂停停车时的连续雨景。低配置设备自动调整分辨率，无合适显卡时用 WebAssembly 绘制同一组几何，部分光效简化。`?roadRenderer=cpu` 和 `?roadRenderer=webgl` 可指定路试后端。没有跨源隔离头时，软件路试使用单线程。

## 先试一次贴图

1. 把透明 PNG 从文件管理器直接拖到车门。落点提示会告诉你命中的车面，玻璃、轮毂和独立车牌不会接受贴花。手机上可长按素材卡片约三分之一秒后拖出。普通滑动用于浏览。
2. 点车上的图案再拖动调整位置。选框左上角可删除，左下角可复制并选中新副本。右上角旋转、右下角缩放。松开后记录一次修改，拖动中按 Esc 可取消。旋转时按 Shift 以 15° 为步长吸附。双击图案打开图层参数。可从图层底部原位换成高清图，并选择是否同步未锁定的同源图层。
3. **拖动角色会新增一层**。默认在车侧点选首屏六张角色卡片可套用专属方案，其他角色按当前设置替换主图。「智能布局」右侧的设置可选主图、标记眼睛或关键图案、选起始侧和布局风格，并决定是否镜像、自动点缀和从立绘取色。
4. 「图层」中选左/右侧，点底部的镜像按钮，可指定整侧或单层、同向复制或镜像、保留文字正读。复制后两边能独立修改。锁定已定稿的图层可以在重新排版时保留它。
5. 在「图层 → 分面校对」查看车身投影。可拖动图层、切换出血显示、放大看门缝。盾牌工具可画矩形或椭圆保护区，给门把手、油箱盖、充电口等需要额外留白的位置做标记。
6. 点击顶部「预览」隐藏浮窗。点「导出」保存照片、分面 PNG、Tesla 车衣或工程。点击工程名还可以查看 WebMCP、操作指南与素材授权。

**WebMCP 导入**　点工程名 →「WebMCP · Agent 控制」→「让 Agent 贴图」，选车面，复制贴图指令并与图片一起发给 Agent。也可在授权的 Agent 中用 `itasha_list_library` 搜索现有图案，再用 `itasha_place_asset` 贴到车身。要增加一张新图，使用 `itasha_import_asset`，传入 `dataUrl`、`base64` 加 `mimeType` 或允许跨域读取的 HTTPS 图片直链 `url`。不传 `place` 时仅加入「我的素材」。加上 `place` 时可一步导入并放置，撤销也只需一次。直链由浏览器直接读取，请确认图片来源可信。工具不读取磁盘路径。用法、大小限制和浏览器支持见 [WebMCP 参考](./WEBMCP.md)。

**还原工作台**　桌面上拖动浮窗标题可移动，移到左侧时镜头工具会让位，双击标题复位。可点 × 关闭，再点左侧对应工具打开。手机竖屏切换为底部工具条和可上下滑动的面板。若画面移出屏幕，按 0 或点底部重置视角。

**切换车型**　开启自动避让时，切换内置车型会重新适配自动生成的主图与标题。每次从原位计算，切回起始车型时恢复原位。手动移动、调整尺寸或旋转会把当前摆放设为新的参照。手工新增及锁定的图层保持原样，换车后可在分面校对里检查。

### 先比较同一张立绘的三种配色

打开 [莉莉的三种配色](https://itastudio.simonsmh.workers.dev/?palette=lily&colorway=theme)，或从左上角工程名菜单、整车方案库进入「角色配色册」。可以按作品和主题筛选，也可以输入中文名、英文名或装饰贴纸名。1,075 张立绘分别提供主题色、对比色和相近色，共 3,225 种配色组合。

- 三种预览共用一组图层位置。主题色来自 32 套角色主题与个别角色的专属调色。对比色从立绘中选一个有代表性的色相，用相反色相强调辅助图案。相近色采用邻近色相和浅色底漆。文字与描边依据各自的背景重新取样。
- 选「当前车」可在自己的车型上试排，保留当前取景、手动层、锁定层和漆面材质。选择「新建 Model 3」可对照三维霓虹街区的标准搭配。点色样只切换选择，确认套用或新建才会改变设计。两者都可撤销。
- 配色册显示的是左侧展开图，含底漆和出血。标题下方的信息对应原始主图像素、投影宽度和估算 PPI。上车后请在「分面校对」检查轮拱及门缝。锁定旧主图时请先确认是否要保留它。
- 「复制标准方案链接」只分享内置角色 ID 与配色。打开链接显示标准方案，不会替换浏览器中已有的工程。示例包括 [大黑塔 · 对比色](https://itastudio.simonsmh.workers.dev/?palette=hsr-the-herta&colorway=contrast) 和 [维什戴尔 · 相近色](https://itastudio.simonsmh.workers.dev/?palette=ak-1035&colorway=analogous)。
- 「下载色样工程」导出当前选中的可编辑方案，只保留该设计引用的本地素材。选择「当前车」时文件中可能含你自己的文字、贴纸或车模。需要备份整个本地资料库时请用工程名菜单中的「下载工程」。

### 选车和搭配

从顶部工程名或「素材库」标题栏的图册图标打开「整车方案库」。共有 20 套，包括首屏六套精选，以及下表中七款作品各两套。预览用编辑器中的实际模型与图层渲染。可以先按作品筛选，再选「套用到当前车」保留自己的车型、取景和手工图层，也可以选「以整车方案新建」连同车辆和环境一起打开。两种操作都支持撤销。打开后可逐层换图、改字、调整颜色或直接路试。

| 作品 | 方案一 | 方案二 |
| --- | --- | --- |
| 鸣潮 | [午夜铃兰 · Model 3](./public/presets/whisper.webp) | [海风来信 · P7](./public/presets/seafoam.webp) |
| 原神 | [潮汐蓝 · Taycan](./public/presets/tide.webp) | [朱砂 · RX-7](./public/presets/paper.webp) |
| 崩坏：星穹铁道 | [星轨折射 · SU7](./public/presets/supernova.webp) | [萤火 · NSX](./public/presets/afterglow.webp) |
| 绝区零 | [雪线 · Skyline GT-R](./public/presets/crystal.webp) | [暗潮 · Supra](./public/presets/abyss.webp) |
| 崩坏3 | [樱花电台 · MINI](./public/presets/sakura.webp) | [月冕 · 911 GT3](./public/presets/moon.webp) |
| 明日方舟 | [红线 · M3](./public/presets/redline.webp) | [远征 · Defender](./public/presets/pilot.webp) |
| 明日方舟：终末地 | [余烬 · GT-R](./public/presets/ember.webp) | [冰川薄荷 · RS 6](./public/presets/ice.webp) |

- 打开左上角车名，按品牌或车型名搜索。支持中文别名，例如「特斯拉」「思域」「小米 SU7」。品牌下的车辆可直接切换。导入面板中的 vPIC 仅辅助填写品牌和车型，未适配的车需自行导入 GLB。
- 在「素材 → 角色立绘」筛选作品或输入角色名。点击角色后，到「装饰贴纸 → 主图搭配」查看推荐的图案、点缀和徽记，也能单独选 Q 版表情。切换角色会保留手动添加和锁定的图层。
- 「智能布局设置」支持自动匹配、手选主题或经典套装。可选用套装配色，或按人物主色选择相近、对比色。需要两侧不同角色时先关闭镜像，在对应侧单独布局。门缝和焦点是基于车模的估算，使用「分面校对」复核。
- [逐项来源和授权说明](./public/credits.md)可核对原作者、原作和车型来源。立绘按不同版本分别计数。网页可访问或非营利使用不代表拥有印刷、公开分发或商业使用许可。低分辨率徽记应限制在小面积。大幅制作前请换用获准使用的高清原稿。

### 看清不同车漆的区别

先在主画面调整好机位和天气，然后打开「车漆 → 对比漆面」。编辑器固定当前镜头、曝光和图案，为亮面、缎面、磨砂各渲染一张 1920 × 1080 的图。左边是当前漆面，右边可以切换另外两种。左右拖动分界线或用方向键移动，点放大镜看局部。点击应用才会改变车漆，撤销一次即可恢复。放大镜放大对比图中央区域，需要更细的纹理时请先在主画面放大车门，再打开对比或导出 8K 照片。

「智能布局」会按标题覆盖的区域采样钣金底色与下方图层，选取深浅字色。明暗交叉时加强描边。手动修改过图案或车漆后，选中文字，打开「文字 → 根据背景调整字色」可重新取样。该估算使用平面图，实际金属反射、原车 UV 和天气会影响阅读效果。

### 常用操作

| 操作 | 方法 |
| --- | --- |
| 旋转、平移、缩放 | 拖空白处、右键或 Shift 拖动、滚轮或双指 |
| 快速选择机位 | 1–8 为各视角，0 重置，+ / − 缩放 |
| 选中和调整图层 | 点击、方向键微调，Shift 加大步长。图层列表可拖动排序 |
| 粘贴、复制与删除 | Ctrl+V 粘贴图片，Ctrl+D 复制选中层，Delete 删除 |
| 撤销与重做 | Ctrl+Z、Ctrl+Shift+Z 或 Ctrl+Y |
| 本机保存 | Ctrl+S。迁移设备请从工程菜单下载 .ita |
| 预览、全屏、帮助 | P、F、?。Esc 退出或取消当前选择 |

macOS 可用 Command 代替 Ctrl。

## 输入与输出

| 类型 | 规格与用途 |
| --- | --- |
| 图片素材 | PNG、JPEG、WebP、AVIF、TGA、DDS。支持透明通道。DDS 读取最高级 2D 贴图，覆盖 BC1、BC2、BC3 与支持的未压缩 RGB(A)。单张 ≤ 95 MiB，单边 ≤ 16384，像素总数 ≤ 72 × 1024²。大文件更适合桌面浏览器 |
| 分面贴图 | 从「导入 → 分面贴图」选择面。会按投影平面长宽比铺满，建议先准备对应尺寸 |
| 原车 UV | 从「导入 → 原车 UV」上传与该车模 UV 岛对应的底图，普通贴花位于其上。10 辆支持原车 UV，具体见车型库和素材清单标注，其余可使用六分面。自带车模取决于所选材质的 UV |
| 三维车辆 | 车型库的「导入」或直接拖入 GLB 2.0。Y 轴向上，内嵌图片，无压缩或 Meshopt，单个 ≤ 110 MiB。填写实车车长、车头朝向，勾选所有可绘制钣金材质。先在建模软件里移除地板，把玻璃、车牌和车轮等保护部件与漆面拆成不同材质 |
| 渲染照片 | PNG 或 JPEG，可选 16∶9、3∶2、1∶1、4∶5、9∶16，最长边从 1920 到 7680。底栏相机可直接下载 2560 × 1440 PNG。重新按导出比例取景，保留镜头旋转、缩放和平移 |
| 分面图 | 单面 PNG 最长边可选 2048、4096、8192、16384，左右侧还可选 32768。六面 ZIP 含六张图和 layout.json，最长边可选至 8192。可选透明底或含底漆、保留出血或裁切。原车 UV 底图单独管理 |
| Tesla 车衣 | 合成一张 PNG 或下载含 Wraps 文件夹的 USB 包。按 Tesla 官方模板选车型和年款，单图不超过 1,000,000 字节 |
| 工程 | .ita 是带版本和校验的 JSON。包括车型、主图、焦点、图层、相机、漆面、轮毂、环境、保护区及导入文件。内置素材按 ID 引用。旧的无相机字段的工程仍能打开 |

左侧和右侧使用 4∶1 平面，前盖 4∶3，前杠和车尾 2∶1，车顶 2∶3。8192 档侧面为 8192 × 2048。若输出最长边无法整除长宽比，将像素数取整。

### 给 Tesla 车机导出车衣

1. 打开「导出 → Tesla 车衣」，或[直接预览旧款 Model 3 车衣](https://itastudio.simonsmh.workers.dev/?wrap=model3)。链接仅打开导出预览，保留当前工程。可将 `model3` 换成[模板列表](./public/tesla/NOTICE.md)中任一目录名。
2. 核对车型与年款。旧款 Model 3 选「Model 3 · 2017–2023」。2024+ 的标准版和高级版使用同一套模板，高性能版另选。S 和 X 的模板从 2021 年款起，旧款车模在导出前要核对实际车辆。跨车型导出时留意门缝、轮拱和字样。
3. 工作室合成当前车漆底色、六面可见图层、文字与贴花，按车型分区裁切。可以添加同款 Tesla 车衣 PNG 作底图，其透明处透出车漆。这张底图仅用于本次导出。切到「左右侧」看最终文件中的实际像素，上为左、下为右。点图可放大到原始尺寸。
4. 下载单张 PNG，通过 Tesla App 4.59.0 或更高版本的 Creations → Wrap → Upload 上传。也可点「USB 包」并把 ZIP 解压到 U 盘根目录，图片应位于 `Wraps/` 中。「导入车辆与 USB 打包」可再加 9 张同款 PNG。每种导入方式限 10 张。
5. 在车机 Toybox → Paint Shop → Wraps 中应用。U 盘格式与其他要求见 [Tesla 官方说明](https://github.com/teslamotors/custom-wraps)。

优先保留 1024 × 1024 原尺寸，Cybertruck 使用官方 1024 × 768 横版。文件名只保留英文字母、数字、空格、短横线与下划线，含扩展名不超过 30 个字符。优先无损编码，超限时先减少颜色，必要时按比例缩小。以预览标注的尺寸、编码和体积为准。

车机展示使用独立的车身展开图。公开模板没有提供车机实际三维网格，跨面位置由官方示例和本地车型近似校准，仍需在对应车辆上核对。原车 GLB 的 UV 贴图、轮毂、灯光和反射不写入 PNG。实体施工请另行核对实车尺寸和裁膜模板。

### 大幅输出

在「导出 → 分面图」选择具体车面，切换到 16K 或 32K，再点「导出 PNG」。浏览器逐块绘制，按行合成一张带透明通道的 sRGB PNG，无需手工拼接。可点「取消导出」或按 Esc。大幅输出需要支持 `CompressionStream` 的新版浏览器，推荐使用桌面电脑。部分看图软件会对超过 16384 像素或 2.68 亿像素的图片设限。修改设计时请保留并打开 .ita 工程，分面稿用于查看、排版与校对。

以车长约 4694 mm 的旧款 Model 3 为例，整侧 8K、16K、32K 分面分别约为 44、89、177 PPI。图层要单独算。默认莉莉主图原宽 1774 像素，在车门上的投影宽约 2131 mm，有效精度约 21 PPI。导出大画布可以保留线条和文字的锐度，无法补回人物原图没有的细节。若打样要求主图达到 60 PPI，同一摆放宽度可准备至少 5035 像素宽的原图，再选 16K 或更高的侧面输出。在「分面校对」中选中图层可查看估值，实际尺寸与曲面留量以实车为准。其余五套的[尺寸和清晰度估算](./DESIGN.md#主图清晰度)可作比较。

### 保存与隐私

- 默认使用 IndexedDB 保存当前工程、收藏与最近颜色。没有账号、远程同步、第三方统计或自动上传。不同域名和不同浏览器有各自的存储。清理站点数据、结束隐私模式或失去临时预览地址前，请下载工程备份。
- 新建或打开工程会替换本机当前设计。新建保留导入的车辆与图片。可在「我的素材」和车型库中移除本地文件。撤销历史只保留在当前会话。
- 旧工程的内置摄影背景会迁移到同名三维场景。旧版自定义全景会切换至摄影棚，新保存的工程不再包含全景文件。若浏览器原记录包含个人场景，迁移会保留这条旧记录并另存三维版本。需要保留旧全景时，请另外保存原工程。
- 一个工程最多 240 个图层、240 个自定义保护区、500 张导入图片、50 个自定义车型。文件上限 280 MiB，编码后的素材预算为 268 MiB。实际可用内存和浏览器存储配额可能更小。
- 对外发送 .ita 前检查导入库，未用到的原文件也会随工程打包。需要展示效果时可只分享成图。Agent 能读图层文字、文件名等元数据，见 [WebMCP 使用说明](./WEBMCP.md)。

## 运行与构建

推荐使用与 Workers Builds 一致的 Node.js 24。在源码包根目录运行以下命令。

```bash
npm ci
npm run dev
```

全新克隆时，开发和本地预览服务按需从线上站点读取扩展原图与模型，校验 SHA-256 后使用。离线运行或制作独立静态包前，先执行 `npm run media:pull`。

访问 [本地工作室](http://localhost:3000/)。生产构建和预览使用以下命令。先关闭占用 3000 端口的开发进程，或给预览另传端口。

```bash
npm run build
npm run preview
```

仅使用静态站点包时，解压后在包含 `index.html` 的目录启动静态 HTTP 服务。以下命令不需要 Node.js 或 npm。

```bash
python3 -m http.server 3000 --bind 127.0.0.1
```

Windows 上可使用 `py -m http.server 3000 --bind 127.0.0.1`。模块、Web Worker、模型和环境贴图需要 HTTP 或 HTTPS，直接用 file:// 打开会触发浏览器的资源访问限制。所有运行时资源随包提供。首次获取后浏览器按缓存头决定何时复用。

### 自动发布到 Cloudflare

使用 Workers Builds 将现有 Worker `itastudio` 连接到 GitHub 的 `simonsmh/ItaStudio`。首次连接由仓库所有者在 Worker「设置 → 构建」里授权，只给此仓库访问权。仓库中不保存 Cloudflare 令牌。

| 设置 | 值 |
| --- | --- |
| 生产分支 | `main` |
| 根目录 | `/` |
| 构建命令 | `npm run build` |
| 部署命令 | `npx wrangler deploy` |
| Node.js | 24，由 `.node-version` 指定 |

连接成功后，推送到 `main` 会触发构建。构建会检查类型、更新素材来源与 WebMCP 清单、打包、检查入口和文件体积、运行单元测试。验证或部署失败时，线上继续使用之前的版本。用 [version.json](https://itastudio.simonsmh.workers.dev/version.json) 的 `revision` 和 Git 提交 SHA 核对生产版本，`sha256` 是入口脚本内容的摘要。在 Worker 的「部署」中可回滚到上个正常版本，再修复或还原仓库提交。非生产分支的预览可在构建设置中关闭。

本地预检用 `npm ci && npm run build && npm run deploy:check`。如需从独立环境手动发布，可先用 Wrangler 在官方页面授权，核对目标账号，再执行 `npm run deploy`。

### R2 与独立静态包

`wrangler.jsonc` 将 `MEDIA` 绑定到私有桶 `itastudio-media`。页面、初始车型、缩略图、地图几何与道路纹理走静态资源。扩展车模、立绘和表情原图通过同源 Worker 按 `cloudflare/media.json` 白名单读取。浏览器能读取清单内的公开素材，不能枚举桶或上传文件。用户素材、草稿和工程留在本地。

| 目的 | 操作 |
| --- | --- |
| 仅更新程序或 UI | 正常提交到 `main`，构建无需 R2 上传凭据 |
| 新增或修改扩展素材 | 更新目录和缩略图，在有 R2 权限的本机用 Cloudflare `cf` CLI 登录。执行 `npm run media:push` 和 `npm run media:check`，一并提交清单、目录和缩略图。CLI 路径可用 `ITA_CF_CLI` 指定 |
| 校验或回滚 | 上传按内容哈希写新对象，检验大小与 MD5 后更新清单。回滚到原部署或原提交可使用旧版本对象。不要删除仍被历史部署引用的对象 |
| 制作完整静态站 | `npm run build:standalone` 会先拉取缺失文件并校验 SHA-256，再生成可独立托管的 `dist/`。可用 `ITA_MEDIA_ORIGIN` 指定同结构的镜像。静态包发布时不要带上 Workers 的 `.assetsignore` |
| 复现生产配置 | 先用 `npm run deploy:check` 检查 Worker 及绑定。迁到另一账户时先创建同名桶或调整绑定、上传素材，再发布。仓库和交付包都不包含令牌 |

`public/_headers` 提供缓存与跨源隔离。在支持本地网络权限策略的浏览器中，站点还会关闭对内网和本机回环地址的访问，自托管时请保留同样的 `Permissions-Policy`。自建 HTTPS 服务可配置 `Cross-Origin-Opener-Policy: same-origin`、`Cross-Origin-Embedder-Policy: require-corp` 和正确的 WASM 类型 `application/wasm`。访问 localhost 或 HTTPS 才能使用浏览器的 WebMCP 能力。

- 公开发布前请先审核 [所有素材及授权](./public/credits.md)，尤其是角色图及含角色的示例、缩略图与冷启动预览。实际费用和资源限额取决于账户与服务方案。为避免不同版本间非哈希文件混用，发布改名或替换的车模/贴图时清理对应 CDN 缓存。
- 预留知识分享时，可另加 Worker 路由 `/api/posts`，用 D1 保存标题、署名、授权类型、标签和审核状态，用 R2 保存用户主动发布的预览图与可选的脱敏模板。发布从显式操作开始，先审素材许可、隐私、文件尺寸和可见范围。当前包没有开启上传或社区发布。

## 编辑与渲染架构

- `src/ui` 管理 React 浮窗、视角控件、贴花手柄、导入导出对话框、焦点和分面校对。`src/studio/store.ts` 统一手工编辑与 Agent 命令。按手势合并撤销，最多保留 75 次历史。`src/studio/files.ts` 处理本地文件和工程校验。
- `src/engine/stage.ts` 按网格顶点与浮窗占位拟合相机。Three.js WebGL 2 主渲染采用物理材质、环境贴图、透明玻璃、车灯、清漆与雨珠。湿地使用反射相机、微扰和接触阴影。高分辨率照片采用带边缘余量的分块渲染，保持同一投影、光照与反射。低配置设备仍可能受限于画布、显存和系统内存。
- `src/engine/roads/cpu` 用 SIMD WebAssembly 光栅化同一套三维几何。静止镜头会缓存可见表面的材质、UV 和光照数据，贴花移动和雨丝更新可复用这些数据。`?renderer=cpu` 强制软件路径，`?renderer=webgl` 在 WebGL 2 可用时强制 WebGL 路径。两个后端的色调、抗锯齿和高光会有差异。运行 `bash tools/road-cpu.sh` 可以重建随包的两份 WASM 文件。
- `src/engine/roads` 为编辑与驾驶共用的三维道路、摄影棚、地形、摄像机、光照和驾驶模拟。WebGL 使用分面更新的立方体反射和基于车辆运动的反射补偿。雨丝具备空间深度，湿地叠加涟漪，轮胎水雾跟随速度与轴位，漆面和玻璃水滴随时间、重力和风速变化。
- `src/engine/picking.ts` 在后台线程构建网格空间索引，保留玻璃、轮毂等遮挡物。鼠标与触屏拖动每帧只处理最后一个指针位置，松手时精确定位。移动已有图层时暂存它上下的静态图案，松手后按原图精度重新合成并保存。
- `src/engine/projection.ts`、`surfaces.ts` 与 `print.ts` 处理六分面投影和 UV。内置 85 辆实模和 510 张遮罩，本地车模交给 Worker 计算深度和可贴区域。`src/studio/zones.ts` 处理按车型分开的手绘保护区，作用于贴花和分面稿，保留原车底漆和整车 UV。
- `src/studio/layout.ts` 综合源图焦点、门缝深度、保护轮廓、手动图层占位和候选位置评分做排版。`colors.ts` 过滤透明像素和低信息背景，提取主色并给出对比与相近色。`inspection.ts` 估算裁切、门缝、投影长度和有效 PPI。`webmcp.ts` 按同一套操作及校验对外注册工具。
- `src/data`、`public/art`、`public/vehicles` 和 `public/roads` 保存本地目录与素材。车型导入的名称联想含 48 个品牌、2113 条车型名称，来自 vPIC。可直接预览 31 个品牌的 85 辆车。素材包含 1,075 张角色图、927 张装饰贴纸、102 种图案、32 套通用主题与 6 套首屏精选。默认莉莉是 AI 辅助特写，库内还可搜索「莉莉 · 立绘」与「莉莉 · 幻境」。

### 验证

```bash
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run test:webgl
```

测试默认在本机 3182 端口启动临时静态服务。可设 `CHROME` 指向已安装的 Chromium、`URL` 指向带末尾斜杠的本地站点、`CAPTURES` 指定测试产物目录。Chromium 原生 WebMCP 测试使用实验性平台特性，另有关闭原生功能的兼容路径测试。WebGL 自动测试使用 SwiftShader，耗时可能比真实显卡长得多。`UHD=1 npm run test:webgl -- quality` 额外验证 WebGL 8K。针对单项可执行 `npm run test:browser -- examples proof`。

`npm run test:matrix` 校验每款内置车、每张角色立绘、三种版式和两侧的自动排版。`npm run test:browser -- drive parked roadlink catalog presets colorways editions pivot` 检查路试、停车、直达链接和素材浏览。

在支持原生 WebMCP 调试域的 Chromium 上，还可运行 `npm run test:browser -- external`。这会启动隔离的客户端，通过浏览器协议在标签页外完成工具发现、执行和结果核对。详见 [WebMCP 实例](./WEBMCP.md)。

`npm run test:browser -- language editions pivot` 检查语言优先级、原图预览、图层堆叠和焦点操作。`npm run test:webgl -- benchmark` 用正在绘制的 WebGL 画面检查 Performance 条目、手选档与中断恢复。`npm run test:webgl -- benchauto` 在浏览器隐藏显卡型号时实测自动选档、刷新后复用测速结果和转动镜头中断。`node tools/edition-previews.mjs` 重新拍摄首屏六套方案的九组机位，使用 `VIEWS=studio,side` 可只更新棚拍和左侧。

`npm run test:webgl -- lens` 和 `npm run test:browser -- lens` 在同一个外滩夜景机位分别导出带景深与全景清晰的佩丽卡涂装，比较五段远景和车门文字的边缘细节。

`node tests/tesla-render.mjs` 验证全部车衣模板、分面方向、底图合成和保护区。`npm run test:browser -- tesla graphics rims` 从界面和 WebMCP 检查 PNG、ZIP、画质切换、轮毂、工程回读及路试往返。`npm run test:browser -- atlases` 从真实浏览器下载全部 12 款模板的合成文件，逐像素核对可填色区域，并用一张难压缩的 PNG 验证超限时的编码结果。`npx tsx tools/teslaMasks.ts` 可按[来源说明](./public/tesla/NOTICE.md)重新生成官方模板掩模。

本地备齐内置原图和车型并构建后，运行 `CAPTURES=scratch/model3 node tools/tesla-samples.mjs` 可生成首屏六套旧款 Model 3 的 PNG、左右侧校样、工程和 USB 包。加 `--classic` 可生成莉莉、佩丽卡、千咲三套配色样例。示例脚本会逐一核对 ZIP 内的文件与单独下载的 PNG。

运行 `npm run test:browser -- wide` 会检查大幅导出取消、16K 图像解码、车轮开孔和跨分块的椭圆保护区。在前面加上 `UHD=1` 可额外下载并完整解码一张 32768 × 8192 的透明侧面图。建议预留至少 500 MiB 临时空间。

### 更新资产

下列步骤均属于可选的离线制作流程。正常安装使用随包预计算的资产，不依赖原始车模、Python 环境或编译器。

- `npm run notices` 根据实际注册表和依赖锁文件更新素材出处、许可正文和 WebMCP 参考，构建时自动执行。
- 构建后可用 `node tools/samples.mjs` 复现交付样例。工具通过浏览器下载「蝶影鎏金」工程和六面出血图，通过 WebMCP 用莉莉官网立绘在同一辆车上重新排版，切换海岸环境，另存并回读「海岸晴光」工程，输出 4K JPEG。产物默认位于 `scratch/browser/`。可用 `SKIP_SHEETS=1` 跳过大尺寸分面导出。
- 运行 `CAPTURES=scratch/editions/full node tools/edition-previews.mjs`，以 WebGL 渲染重拍六套方案的九个机位。指定 `ed-si` 可只重拍祀，指定 `VIEWS=side,night` 可只拍正侧和雨夜。其余 14 套由 `tools/preset-previews.mjs` 生成。
- 调整默认上车方案后，先构建，再用 `node tools/openings.mjs` 从真实视口重拍冷启动占位图，完成后重新构建。该过程使用与浏览器测试相同的运行环境。
- `node tools/vehicles.mjs /path/to/originals model3` 根据已适配的原始 GLB 制作网格。目录中的原始文件名以来源资产 UID 开头，保留来源许可元数据。烘焙依赖 Python、NumPy、SciPy 和 embreex。增加新车要逐一配置单位、朝向和材质编号。`npx tsx tools/guides.ts model3` 重建六面深度与保护轮廓。
- `python3 tools/catalog.py` 可选联网刷新 vPIC 索引，需要 requests。`bash tools/wasm.sh` 可用 Zig 0.12 工具链重编译 `public/renderer.wasm`，可通过 `ZIG` 指定工具路径。
- `npx tsx tools/vehicle-check.ts` 校验车模、车轴和分面遮罩。`node tools/road-previews.mjs` 使用实际三维路试重新生成场景预览。`node tools/preset-previews.mjs` 使用编辑器重绘方案库。`bash tools/road-cpu.sh` 重编译软件道路渲染模块。插画归档转换参见 `tools/ark-assets.mjs` 和 `tools/series-assets.mjs`。
- 车模开发所用的原始下载件及调研缓存不属于构建输入。需要追溯原始模型、照片或插画时，请使用 [逐项来源清单](./public/credits.md) 和 [软件与字体许可证](./public/third-party-notices.txt)。

## 施工前校对

输出分辨率只决定文件像素数。源图本身的细节、模型的精度、尺寸归一化和展开算法都会限制最终精度。当前使用六面正投影和近似门缝判定，曲面拉伸、车门边缘、包边、车牌开孔及实际保护部件仍要按实车或车厂刀模检查。请在实际打印前进行尺寸、出血、颜色管理和材料打样。
