# ItaStudio 素材与许可

这里列出随安装包提供的网格、环境、插画、字体和代码来源。导入的文件由使用者自行管理。

## 车型

车模来自 Sketchfab，经 [Objaverse 1.0](https://objaverse.allenai.org/objaverse-1.0) 获取原始网格，各项按来源文件标注采用 [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) 授权。品牌、车标及外观相关权利归各自权利人，列出名称不表示获得品牌背书。

本项目对模型进行了朝向与比例校正、按材质分区、物理材质调整、环境遮蔽烘焙、Meshopt 压缩，并从网格计算缩略图、深度投影和保护轮廓。部分车型还做了独立修整，包括 Model 3 灯组与饰件细节、Taycan 玻璃分离与 R8 法线修正。车型年份为选型参考，模型未经过厂商工程认证。

| 文件 | 原作及原始页面 | 原作者 | 许可 | 原车 UV |
| --- | --- | --- | --- | --- |
| model3.glb | [Tesla Model 3](https://sketchfab.com/3d-models/tesla-model-3-bcecd9bf5ffe43d7bac744332fc12d82) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 可套用 |
| taycan.glb | [2019 porsche taycan](https://sketchfab.com/3d-models/2019-porsche-taycan-010308f940c342ae919abc776dac13e9) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 仅投影贴花 |
| supra.glb | [Toyota GR Supra Widebody](https://sketchfab.com/3d-models/toyota-gr-supra-widebody-e669453ec515472c99a2c9828c9324e2) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 可套用 |
| rx7.glb | [Mazda RX-7](https://sketchfab.com/3d-models/mazda-rx-7-45cb02e634ed477a9a04bb19813443f2) | [wallon](https://sketchfab.com/realwallon) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 可套用 |
| evo.glb | [Mitsubishi Lancer Evolution IX](https://sketchfab.com/3d-models/mitsubishi-lancer-evolution-ix-ee88ad9414884bdabaf0658943ac339b) | [Benit Kibabu](https://sketchfab.com/benitkibabu) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 可套用 |
| amg.glb | [Mercedes-Benz AMG GT-R (2017)](https://sketchfab.com/3d-models/mercedes-benz-amg-gt-r-2017-2c21b97ff3dc4fc3b1ef9e4bb0164318) | [SimonStrikesBack](https://sketchfab.com/SimonStrikesBack) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 仅投影贴花 |
| nsx.glb | [Honda NSX 1990](https://sketchfab.com/3d-models/honda-nsx-1990-1cc15628a00a4739a6b6c01128927c8d) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 仅投影贴花 |
| r8.glb | [Audi R8](https://sketchfab.com/3d-models/audi-r8-2dee503c05f940739ff6f9e2b3562337) | [lotus_overlord](https://sketchfab.com/lotus_overlord) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 仅投影贴花 |
| turbo.glb | [FREE 1975 Porsche 911 (930) Turbo](https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e) | [Karol Miklas](https://sketchfab.com/karolmiklas) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 可套用 |
| m4.glb | [BMW M4 CS G82 2021 (Sapphire Black Metallic)](https://sketchfab.com/3d-models/bmw-m4-cs-g82-2021-sapphire-black-metallic-a05107b16891426c98d0ab4b271acf03) | [eldaaar](https://sketchfab.com/eldaaar) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 可套用 |

本地车型名称索引由美国交通部 [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/) 的 GetModelsForMake 数据整理，共 48 个品牌、2113 条车型名称。该索引辅助车型输入，不提供车模或尺寸。

## 环境

霓虹街区使用 AI 生成的新宿风格静态街景，分辨率为 1536 × 1024。其反光、照明、阴影与车身合成由渲染器完成。开场占位图取自编辑器自身的渲染。

以下实拍全景来自 [Poly Haven](https://polyhaven.com/license)，素材按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供，经过重采样、色调映射、编码和预览裁切。

| 场景 | 原始全景 | 摄影与制作 |
| --- | --- | --- |
| 外滩夜景 | [Shanghai Bund](https://polyhaven.com/a/shanghai_bund) | Greg Zaal |
| 都市楼宇 | [Modern Evening Street](https://polyhaven.com/a/modern_evening_street) | Grzegorz Wronkowski |
| 海岸公路 | [Cloudy Cliffside Road](https://polyhaven.com/a/cloudy_cliffside_road) | Greg Zaal、Rico Cilliers |
| 山间公路 | [Goegap Road](https://polyhaven.com/a/goegap_road) | Greg Zaal、James Ray Cock |
| 晨光海滩 | [Umhlanga Sunrise](https://polyhaven.com/a/umhlanga_sunrise) | Greg Zaal |
| 琥珀街巷 | [Hansaplatz](https://polyhaven.com/a/hansaplatz) | Greg Zaal |
| 滨江广场 | [Shanghai Riverside](https://polyhaven.com/a/shanghai_riverside) | Alex Radosnov |
| 摄影棚 | [Studio Small 08](https://polyhaven.com/a/studio_small_08) | Sergej Majboroda |
| 林荫街道 | [Urban Street 01](https://polyhaven.com/a/urban_street_01) | Andreas Mischok |
| 汽车工坊 | [Autoshop 01](https://polyhaven.com/a/autoshop_01) | Oliksiy Yakovlyev |
| 阿尔卑斯 | [Alps Field](https://polyhaven.com/a/alps_field) | Andreas Mischok |

## 角色及装饰

以下角色、名称、商标、立绘及相关形象的权利由其原权利人保留。涉及《鸣潮》（库洛游戏）、《原神》《崩坏：星穹铁道》《崩坏3》《绝区零》（米哈游及相关权利人）、《明日方舟》《明日方舟：终末地》（鹰角网络及相关权利人）。此版本用于个人设计试排和功能测试。链接用于出处标识或形象参考，公开可访问不等于获得复制、散发、印刷或商用许可。公开部署和生产使用前，请核实授权或替换为拥有相应权利的图片、衍生预览和示例。

本版有 35 张公开来源图和 8 张 AI 辅助角色特写。来源包括官方站点、B 站游戏 Wiki 和 PRTS。公开图经裁切、透明区域整理、尺寸优化与 WebP 转码，缩略图另行取景。AI 特写是参考图辅助的再创作，可能与官方设定存在差别。没有从游戏安装包提取文件。

| 文件 | 作品 | 角色 | 图片来源或参考 | 尺寸 |
| --- | --- | --- | --- | --- |
| lily.webp | 鸣潮 | 莉莉 | [AI 特写 · 形象参考](https://wutheringwaves.kurogames.com/static4.0/assets/lily-68b9efef.webp) | 1774 × 887 |
| yae.webp | 原神 | 八重神子 | [AI 特写 · 形象参考](https://patchwiki.biligame.com/images/ys/3/3d/hy9x8mzx00o8oj5iysddzh36r460eo5.png) | 512 × 512 |
| acheron.webp | 崩坏：星穹铁道 | 黄泉 | [AI 特写 · 形象参考](https://patchwiki.biligame.com/images/sr/7/71/fud590c54lodhhcj2bji0zucih5dzm5.png) | 512 × 512 |
| ellen.webp | 绝区零 | 艾莲 | [AI 特写 · 形象参考](https://patchwiki.biligame.com/images/zzz/b/b1/0zf0pp4ougzv7n6rnvimn1bckp9ywdx.png) | 512 × 512 |
| firefly.webp | 崩坏：星穹铁道 | 流萤 | [AI 特写 · 形象参考](https://patchwiki.biligame.com/images/sr/d/d3/k7g0ja362py1shisgib2uxl5s5kzbfw.png) | 512 × 512 |
| yinlin.webp | 鸣潮 | 吟霖 | [AI 特写 · 形象参考](https://wutheringwaves.kurogames.com/static4.0/assets/yinlin-adece05c.png) | 512 × 512 |
| raiden.webp | 原神 | 雷电将军 | [AI 特写 · 形象参考](https://patchwiki.biligame.com/images/ys/4/40/p6nf0fmeur6uyzo9b2njc0eah85iqez.png) | 1774 × 887 |
| changli.webp | 鸣潮 | 长离 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/changli-0a88e386.png) | 869 × 1117 |
| perlica.webp | 明日方舟：终末地 | 佩丽卡 | [公开图片来源](https://patchwiki.biligame.com/images/zmd/8/88/5bh5tuwy2oloxisg1jg9ezzfe9foupm.png) | 929 × 921 |
| texas.webp | 明日方舟 | 德克萨斯 | [公开图片来源](https://media.prts.wiki/f/fc/立绘_德克萨斯_1.png) | 505 × 1317 |
| kafka.webp | 崩坏：星穹铁道 | 卡芙卡 | [AI 特写 · 形象参考](https://patchwiki.biligame.com/images/sr/4/40/ohzhieftz25z05ftzetqds1km8cph4x.png) | 512 × 512 |
| elysia.webp | 崩坏3 | 真我·人之律者 | [公开图片来源](https://patchwiki.biligame.com/images/bh3/2/27/pe2qmj8wfhayp8fc9frnntqcqfekwv9.png) | 1198 × 1056 |
| hutao.webp | 原神 | 胡桃 | [公开图片来源](https://patchwiki.biligame.com/images/ys/f/f8/81z6247pn39kw3iyhss34977vlkxgvd.png) | 1401 × 1021 |
| jinhsi.webp | 鸣潮 | 今汐 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jinxi-422f1400.png) | 777 × 1116 |
| anby.webp | 绝区零 | 安比 | [公开图片来源](https://patchwiki.biligame.com/images/zzz/2/2c/b2nsjfpzj7zunvpzhd6elagevtv5rw3.png) | 844 × 1143 |
| amiya.webp | 明日方舟 | 阿米娅 | [公开图片来源](https://media.prts.wiki/d/dd/立绘_阿米娅_1.png) | 490 × 992 |
| chen.webp | 明日方舟：终末地 | 陈千语 | [公开图片来源](https://patchwiki.biligame.com/images/zmd/0/0a/7oc2v8kqfgzaltfwm42og404l57kha4.png) | 922 × 891 |
| furina.webp | 原神 | 芙宁娜 | [公开图片来源](https://patchwiki.biligame.com/images/ys/a/ac/4elolwtt2g03t8qbql9uuh6vzexv1jo.png) | 1610 × 1022 |
| mei.webp | 崩坏3 | 雷之律者 | [公开图片来源](https://patchwiki.biligame.com/images/bh3/e/e7/tpi4cqwogx8418jbd17zpq3ajr3k6hp.png) | 960 × 654 |
| jiyan.webp | 鸣潮 | 忌炎 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jiyan-53f0b628.png) | 996 × 1009 |
| zhuyuan.webp | 绝区零 | 朱鸢 | [公开图片来源](https://patchwiki.biligame.com/images/zzz/4/42/gkirfsh1cg7uj2mvhzgqsftlgzpxv1q.png) | 516 × 1172 |
| kazuha.webp | 原神 | 枫原万叶 | [公开图片来源](https://patchwiki.biligame.com/images/ys/2/2e/8axspmt9skhra6q0k1jy5kv2atswoqu.png) | 1246 × 872 |
| sirin.webp | 崩坏3 | 空之律者 | [公开图片来源](https://patchwiki.biligame.com/images/bh3/3/35/o28bzup9wjtwg2gvghkzivid6346git.png) | 671 × 657 |
| exusiai.webp | 明日方舟 | 能天使 | [公开图片来源](https://media.prts.wiki/b/bd/立绘_能天使_1.png) | 472 × 996 |
| sparkle.webp | 崩坏：星穹铁道 | 花火 | [公开图片来源](https://patchwiki.biligame.com/images/sr/b/b5/7zgd5kv12cw5nkj37vb2wn9u6p7fbbb.png) | 1803 × 1994 |
| endmin.webp | 明日方舟：终末地 | 管理员 | [公开图片来源](https://patchwiki.biligame.com/images/zmd/c/ca/ofikhhgdqb65qfrhl42dm0fdd08fwpd.png) | 862 × 1000 |
| skadi.webp | 明日方舟 | 斯卡蒂 | [公开图片来源](https://media.prts.wiki/4/45/立绘_斯卡蒂_1.png) | 721 × 999 |
| kiana.webp | 崩坏3 | 薪炎之律者 | [公开图片来源](https://patchwiki.biligame.com/images/bh3/c/c2/1jy8sgwsgzxvlhcb8o8947yxiuoic29.png) | 1071 × 1119 |
| jingliu.webp | 崩坏：星穹铁道 | 镜流 | [公开图片来源](https://patchwiki.biligame.com/images/sr/7/75/shqgamdstfb3fqluonzq7alip7wbjm6.png) | 2017 × 1934 |
| march.webp | 崩坏：星穹铁道 | 三月七 | [公开图片来源](https://patchwiki.biligame.com/images/sr/e/ec/0nrtu7s6jqlq00wzcqqoyjl1doukder.png) | 1935 × 1988 |
| danheng.webp | 崩坏：星穹铁道 | 丹恒 | [公开图片来源](https://patchwiki.biligame.com/images/sr/2/24/mr59xxu5f8bf7ych9p761lw9w3clr48.png) | 2013 × 1938 |
| ardelia.webp | 明日方舟：终末地 | 艾尔黛拉 | [公开图片来源](https://patchwiki.biligame.com/images/zmd/4/44/eu4b8cro6olz1661ukgxo9hsyzi4vd9.png) | 1000 × 822 |
| kaltsit.webp | 明日方舟 | 凯尔希 | [公开图片来源](https://media.prts.wiki/7/72/立绘_凯尔希_1.png) | 542 × 1820 |
| black-swan.webp | 崩坏：星穹铁道 | 黑天鹅 | [公开图片来源](https://patchwiki.biligame.com/images/sr/a/af/payusvzxpo9mso33fml1trp9qtr39j5.png) | 2012 × 1617 |
| lily-full.webp | 鸣潮 | 莉莉 · 立绘 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/lily-68b9efef.webp) | 982 × 1141 |
| lily-splash.webp | 鸣潮 | 莉莉 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/lily-c8ae9c57.webp) | 1235 × 1069 |
| raiden-full.webp | 原神 | 雷电将军 · 立绘 | [公开图片来源](https://patchwiki.biligame.com/images/ys/4/40/p6nf0fmeur6uyzo9b2njc0eah85iqez.png) | 1123 × 1005 |
| yae-full.webp | 原神 | 八重神子 · 立绘 | [公开图片来源](https://patchwiki.biligame.com/images/ys/3/3d/hy9x8mzx00o8oj5iysddzh36r460eo5.png) | 1005 × 946 |
| acheron-full.webp | 崩坏：星穹铁道 | 黄泉 · 立绘 | [公开图片来源](https://patchwiki.biligame.com/images/sr/7/71/fud590c54lodhhcj2bji0zucih5dzm5.png) | 1793 × 2009 |
| ellen-full.webp | 绝区零 | 艾莲 · 立绘 | [公开图片来源](https://patchwiki.biligame.com/images/zzz/b/b1/0zf0pp4ougzv7n6rnvimn1bckp9ywdx.png) | 958 × 1128 |
| firefly-full.webp | 崩坏：星穹铁道 | 流萤 · 立绘 | [公开图片来源](https://patchwiki.biligame.com/images/sr/d/d3/k7g0ja362py1shisgib2uxl5s5kzbfw.png) | 1861 × 2028 |
| yinlin-full.webp | 鸣潮 | 吟霖 · 立绘 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/yinlin-adece05c.png) | 651 × 1130 |
| kafka-full.webp | 崩坏：星穹铁道 | 卡芙卡 · 立绘 | [公开图片来源](https://patchwiki.biligame.com/images/sr/4/40/ohzhieftz25z05ftzetqds1km8cph4x.png) | 2040 × 1921 |

Q 版图及装饰采用 AI 辅助创作，角色形象遵循上述权利提示。包括 莉莉 · 花语、白百合、八重神子 · 小狐、春樱、雷电将军 · 团子、蝶翼、星芒。

代码绘制的矢量图案包括 棱镜、极光、电弧、花冠、疾驰、六角网、星轨、方格旗。

## 软件与字体

[运行时依赖和字体的原文许可](./third-party-notices.txt) 随站点提供。
