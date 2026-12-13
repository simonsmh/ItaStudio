# 部署指南

[项目首页](../README.md) · [本地开发](./development.md) · [使用指南](./usage.md)

ItaStudio 在浏览器内渲染和编辑，工程保存在本地。选择部署方式时，主要看扩展车模和插画原图放在哪里。

| 使用场景 | 构建命令 | 运行时资源 |
| --- | --- | --- |
| 普通静态托管、内网、离线演示 | `npm run build:standalone` | 整个 `dist/` |
| Cloudflare Workers 静态资源与 R2 | `npm run build` | `dist/` 和已填充的私有 R2 桶 |

两种方式都在仓库根目录使用 Node.js 24，首次运行前执行 `npm ci`。公开发布前请核对[素材用途与许可](../public/credits.md)，尤其是角色插画和包含角色的预览图。

## 独立静态站点

```sh
npm run build:standalone
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

打开 [localhost:3000](http://localhost:3000/)。Windows 可用 `py -m http.server 3000 --bind 127.0.0.1 --directory dist`。直接双击 HTML 文件时，浏览器会限制模块、Worker 和模型的加载。

独立构建先执行 `npm run media:pull`，按[清单](../cloudflare/media.json)校验文件大小与 SHA-256，再构建前端。首次下载约 837 MiB，已有且校验通过的文件会复用。设置 `ITA_MEDIA_ORIGIN` 可指定保留相同路径结构的镜像，`ITA_MEDIA_JOBS` 可调整下载并发数。

将 `dist/` 的内容完整发布到静态主机。`.assetsignore` 专供 Wrangler 排除已由 R2 托管的文件，独立部署时请忽略这份规则。普通构建在干净仓库中只包含基础素材。开发和预览服务提供的按需下载功能不会随静态文件发布。

### 只读分享和精选展

`#gallery`、`#showcase=…` 和 `#ita=1.…` 都是同一入口页面的 URL 片段。无需新增分享 API、数据库或公开写入的存储桶。反向代理和跳转页应保留片段，前端日志和统计代码应忽略片段中的设计内容。分享页仍按正常路径加载内置车模与素材，受静态资源、Worker 和 R2 的缓存及用量规则约束。

### HTTP 配置

- 生产环境使用 HTTPS。原生 WebMCP 需要浏览器支持和安全上下文，开发时可使用 localhost。
- 确认 `.wasm` 返回 `application/wasm`，车模和图像链接返回对应的二进制文件。不要把这些请求重写到 `index.html`。
- 主机如果不读取 [public/_headers](../public/_headers)，请手动配置相应的缓存、`Permissions-Policy` 和跨源隔离头。`Cross-Origin-Opener-Policy: same-origin` 与 `Cross-Origin-Embedder-Policy: require-corp` 允许支持的浏览器启用多线程软件渲染。

## Cloudflare Workers 与 R2

[wrangler.jsonc](../wrangler.jsonc) 将 `dist/` 作为静态资源目录。已匹配的页面、初始车模、缩略图和道路资源由静态资源服务直接响应。[Worker](../cloudflare/worker.mjs) 通过 `MEDIA` 绑定读取清单中的扩展资源。桶可以保持私有，访客能读取已发布的条目，无法通过该 Worker 枚举桶或上传工程。

首次在自己的账户部署时，请先准备好素材和 R2 绑定。

1. 在 [wrangler.jsonc](../wrangler.jsonc) 设置自己的 Worker 名称，创建私有桶 `itastudio-media`。如果改桶名，同时更新 [tools/media.mjs](../tools/media.mjs) 中的 `bucket`。
2. 执行 `npm run media:pull` 备齐原图和扩展车模，按下节说明上传并核验。
3. 用 `npx wrangler login` 授权，运行 `npx wrangler whoami` 核对目标账户。构建并检查绑定后再发布。

```sh
npm run build
npm run deploy:check
npm run deploy
```

`deploy:check` 执行本地打包预检，不向线上发布，也不验证远程桶中每个对象的内容。资源存储、请求次数和构建额度按账户方案计算。

### 维护扩展素材

仅更新程序或界面时，无需重新上传原图。新增或替换托管素材时，在有 R2 读写权限的环境中使用 Cloudflare 的 `cf` CLI。此工具与 Wrangler 分开安装和登录，可用 `ITA_CF_CLI` 指定可执行文件路径。

```sh
cf auth login
npm run media:push
npm run media:check
```

上传脚本按文件内容生成对象键，核对大小和 ETag 后更新清单。请同时提交清单、素材目录和缩略图。保留旧部署引用的对象，便于回滚。请勿把登录令牌提交到仓库或写入前端环境变量。

### GitHub 自动发布

在 Worker 的「设置 → 构建」中连接 GitHub 仓库。仓库所有者首次授权 Cloudflare GitHub App 时，可以只选择要发布的项目。

| 设置 | 值 |
| --- | --- |
| 生产分支 | `main` |
| 根目录 | `/` |
| 构建命令 | `npm run build` |
| 部署命令 | `npx wrangler deploy` |
| Node.js | [24](../.node-version) |

推送到生产分支会触发 Workers Builds。构建时会检查类型、更新素材声明、打包，并在[发布检查](../tools/release.mjs)中验证文件和运行单元测试。

在刚发布的提交上运行 `node tools/verify-release.mjs`，自动核对线上提交、浏览器入口、WebMCP 工具清单、精选展封面、场景预览和两份 WASM。部署到其他域名时，可在命令末尾传入站点根地址。

也可以手工将 `/version.json` 中的 `revision` 与 `git rev-parse HEAD` 对照。`sha256` 是入口脚本的内容摘要，可参考[线上版本信息](https://itastudio.simonsmh.workers.dev/version.json)。如果需要回滚，在 Worker「部署」中选回正常版本，再修复对应提交。
