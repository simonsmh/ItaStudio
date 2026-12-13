# 向精选展贡献作品

[查看精选展](https://itastudio.simonsmh.workers.dev/#gallery) · [使用指南](./usage.md) · [开发指南](./development.md)

精选展收录可以逐层编辑、拆解和复用的整车设计。它随静态网站发布。分享链接供熟人之间查看，生成链接不会自动投稿。

## 准备作品

先在工作室里做一台车。可以从 [72 号耐力赛车](https://itastudio.simonsmh.workers.dev/#showcase=apex72) 的车门号码、[晨露](https://itastudio.simonsmh.workers.dev/#showcase=dew) 的人物排布或 [纸鹤](https://itastudio.simonsmh.workers.dev/#showcase=crane) 的折面开始。

- 设定主色、辅助色、强调色和线条色。检查两个侧面、前盖、前后保险杠与车顶，玻璃、车灯和牌照按车型遮罩留出。到对侧检查文字正读以及轮拱旁的收边。
- 每件作品附两到四条短讲解。一条讲解只指向一个可以直接选中的图层。先说哪里值得看，再说明如何修改，例如「将腰线的末端抬高一点，让橙色窄带沿着后轮拱向上走」。
- 在「施工前校对」检查文字、眼位、门缝和有效 PPI。如果素材更适合在屏幕上展示，请说明印刷限制。
- 使用有权公开再分发的素材，注明作者、来源与许可。请勿附上别人的工程、私有图层、没有再分发权的图片、车型、字体或原始文件。

只想讨论构图，可以在 [Issues](https://github.com/simonsmh/ItaStudio/issues) 附上允许公开的预览图及技法说明。GitHub 上的内容对所有人公开。提交前检查图片及文件元数据。

## 提交可编辑的实现

1. 在 [showcase.ts](../src/studio/showcase.ts) 添加一个稳定、唯一的小写 ID、标题、车型、色板、描述、拍摄角度与讲解。角度依次是水平角和俯仰角，单位为度。保留已有 ID 和讲解顺序，外部链接按它们定位。
2. 参照 [graphic.ts](../src/studio/showcase/graphic.ts) 或 [character.ts](../src/studio/showcase/character.ts) 构建设计，在 [designs.ts](../src/studio/showcase/designs.ts) 注册。可以使用 [Drawing](../src/studio/showcase/drawing.ts) 的矢量路径、文字和内置立绘。讲解中的车面与图层键必须和实际图层一致。工作室会用 `show-作品ID-车面-图层键` 定位。
3. 在 [src/i18n](../src/i18n/) 补齐标题、描述、图层名和讲解的翻译。不要翻译实际印在车身上的文字。新增素材时一起更新来源及许可。
4. 运行下方命令渲染封面，先在 `scratch/showcase-covers/` 查看，再用 `--write` 将成品写入 `public/showcase/`。示例 ID 为 `apex72`，请替换为自己的 ID。省略 ID 将依次处理全部作品。

```sh
npm ci
npx playwright install chromium
node tools/showcase-covers.mjs apex72
node tools/showcase-covers.mjs --write apex72
```

脚本启动本机 Vite 服务，在独立的 Chromium 中用摄影棚、车型网格和 5120 像素贴图渲染 2560 × 1440 的画面，再缩为 1280 × 720 的 WebP。也可以用 `CHROME` 指定已有的 Chromium 可执行文件。

## 提交前检查

同步 README 的作品和讲解数量，更新 [展厅回归测试](../tests/gallery.mjs) 的预期。运行以下检查。

```sh
npm test
npm run build
npm run test:browser -- gallery publicviews publicworks sharing external
npm run test:webgl -- sharing
```

在 Pull Request 里附上封面、左右两侧截图，以及一张讲解图层隐藏前后的对照。说明测试使用的浏览器和渲染方式，列出新增素材来源与已知限制。合并后再由项目发布流程上线。
