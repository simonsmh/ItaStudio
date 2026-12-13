# ItaStudio

ItaStudio 是一款在浏览器中运行的 3D 痛车涂装编辑器。把插画拖到车身上，调整图层和配色，再把车开到街上，观察涂装在不同光线下的效果。

[在线使用](https://itastudio.simonsmh.workers.dev/) · [精选展](https://itastudio.simonsmh.workers.dev/#gallery) · [使用指南](./docs/usage.md) · [涂装示例](./DESIGN.md) · [WebMCP](./WEBMCP.md)

[![ItaStudio 编辑器，在摄影棚中为 Tesla Model 3 设计涂装](./docs/images/editor.png)](https://itastudio.simonsmh.workers.dev/)

## 功能

- **车身编辑**　导入透明图片或 GLB 车模，直接在车身上移动、缩放和旋转图层。支持左右镜像、文字正读和自定义保护区。
- **车模导入**　检查 GLB 的材质投影，隔离玻璃、车牌和饰件。根据前后轮位置校准轮轴，随工程保存。
- **整车提案**　为同一张立绘生成三套可编辑方案，在车身和六面展开图上对比。检查眼睛、标题与门缝的位置，保留手动调整过的图层。
- **素材与配色**　内置 1,075 张立绘、959 张贴纸和 142 个图案。用双眼中点定位人物，从插画取色，比较相近色和对比色。
- **平面与三维联动**　打开六面画板，框选、编组和对齐图层，在车身上即时检查效果。支持贝塞尔曲线、压感画笔、蒙版、描边、渐变、自带字体和弧形文字。
- **分侧贴图**　下载 2K、4K 或 8K 车身展开图。左右半车可分别替换贴图、调整透明度。37 款车还可将原始 UV 图块重新排布，直接在一张图上独立排字。
- **三维预览**　从 37 个品牌、120 款内置车模中选车，查看尺寸和可绘范围，切换车漆和轮毂，在摄影棚布光，或沿 15 条三维路线观察反射、阴影、雨水和车身姿态。
- **灯光与材质**　从四种棚拍布光开始，调整灯位、光源宽度、补光和地面光泽。将金属颗粒、珠光、变色龙、碳纤维或橘皮质感与不同光泽的清漆组合。
- **摄影**　切换轮侧跟拍、路边定点等八个机位，调整焦距、光圈、快门和六种胶片风格。摄影调色仅用于预览和照片，贴图和车衣保持原色。
- **导出**　保存可编辑的 `.ita` 工程、长边最高 15360 像素的 PNG 照片（可选 4×、8× 采样）、六面贴图或匹配 [12 套 Tesla 车衣模板](./public/tesla/NOTICE.md)的 PNG。
- **作品与版本**　在[精选展](https://itastudio.simonsmh.workers.dev/#gallery)中拆解 10 套涂装的 30 个设计细节。生成三维只读链接，在本机保存、比较版本，或从任意版本继续设计。
- **WebMCP**　授权后，Agent 可以在当前标签页导入素材、编辑图层、检查布局和导出设计。读取车身预览图需要另行开启限时授权。

界面默认跟随浏览器语言，可手动切换简体中文、繁体中文、英语、日语和韩语。工程默认保存在当前浏览器的 IndexedDB 中。更换设备或清除站点数据前，请下载 `.ita` 备份。

## 本地开发

项目使用 React、TypeScript、Three.js 和 Vite。推荐使用 [Node.js 24](./.node-version) 和 npm。

```bash
git clone https://github.com/simonsmh/ItaStudio.git
cd ItaStudio
npm ci
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000/)。仓库包含初始车型、示例涂装和缩略图。开发和预览服务会按需从线上站点加载缺少的车模与原图，无需配置 Cloudflare 账号。

## 构建与部署

| 用途 | 命令 |
| --- | --- |
| 构建并在本地预览 | `npm run build`，然后 `npm run preview` |
| 生成包含全部素材的静态站点 | `npm run build:standalone` |
| 检查 Cloudflare Worker 配置 | 构建后运行 `npm run deploy:check` |

独立部署时，使用 `build:standalone` 生成的 `dist/`，通过 HTTP 或 HTTPS 提供访问。首次构建会额外下载约 837 MiB 素材。线上站点使用 Cloudflare Workers 静态资源和 R2，详见[部署指南](./docs/deployment.md)。

## 参与贡献

想把自己的涂装收录进精选展，可以按[作品贡献指南](./docs/contributing-designs.md)准备六面布局、三条图层讲解和预览图。

欢迎在 [Issues](https://github.com/simonsmh/ItaStudio/issues) 报告问题或提出建议。渲染问题请附上浏览器版本、显卡、画质设置和复现步骤。

提交 Pull Request 前，请运行 `npm test` 和 `npm run build`。涉及界面或渲染的改动，请附上对应的截图和测试结果。项目结构、浏览器测试和素材处理流程见[开发指南](./docs/development.md)。

## 许可

本仓库尚未为项目源码指定许可证。车模、插画、字体和第三方依赖各有使用条款，详见[素材来源与许可](./public/credits.md)和[第三方声明](./public/third-party-notices.txt)。
