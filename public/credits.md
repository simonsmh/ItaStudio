# ItaStudio 素材与许可

这里列出随安装包提供的网格、环境、插画、字体和代码来源。导入的文件由使用者自行管理。

## 车型

Tesla 车机导出采用 12 套官方模板识别的车身区域。详见[模板出处与投影校准](./tesla/NOTICE.md)。五款可更换轮毂由工作室在运行时生成，原厂轮组随各车型提供。

车模原作见下表，包含通过 [Objaverse 1.0](https://objaverse.allenai.org/objaverse-1.0) 获取的 Sketchfab 网格。各项按来源文件标注采用 [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) 授权。品牌、车标及外观相关权利归各自权利人，列出名称不表示获得品牌背书。

本项目对模型进行了朝向与比例校正、按材质分区、物理材质调整、环境遮蔽烘焙、Meshopt 压缩，并从网格计算缩略图、深度投影和保护轮廓。部分车型还做了独立修整，包括 Model 3 灯组与饰件细节、Taycan 玻璃分离与 R8 法线修正。车型年份为选型参考，模型未经过厂商工程认证。

所有车型均可在 ItaStudio 中生成独立展开图。标有“模型”的车型同时保留原作者的 UV 坐标。即使原图重用一片区域，仍可分别替换左右半车。标有“Tesla”的车型可导入对应的 Paint Shop 图片。三维映射用于预览。

标注“改型预览”的九个 Model 3、Y、Y L、S 和 X 版本为现有模型改造。它们沿用表内原作的车门、内饰和轮组，调整轴距、车身比例、前后杠和灯组，并重建部分格栅、尾标和饰件。Y L 加长轴距并抬高后部车顶。Cybertruck 以早期概念车为基础，调整轮胎、轮拱和面数。改型不代表厂商提供了新款车辆的网格。

Model 3 Highland 与 Model S Plaid 为独立作品。Highland 采用 tonielpro520 的 [2024 Tesla Model 3 + Interior](https://sketchfab.com/3d-models/61ddcbdbd3854c239e0c95bf60b00022)，由 [Solomon Alemu · CabinWise](https://solomonalemu.com/cabinwise/) 清理玻璃、移除轮罩并调整漆面，详见[上游许可和修改记录](https://github.com/Franky-01/ModelYMate/blob/b87b8ac4a439b523eb4ce1c52643c63ce66d0233/public/assets/vehicles/model3-2024/LICENSE.md)。SU7 Ultra 为原型车，已分离碳纤部件并移除比赛贴片。DB11 以左侧外板修复右门。P1 保留闭合姿态并移除演示骨架。720S、Huracán 和 180SX 按车轮接地点调平，ROUSH 保留一套轮圈，Legacy 修正镜像网格朝向。

“源 UV 重排”沿用模型中可用的原始 UV 图块，拆分重合的两侧并调整方向、大小和位置。它有单独的模板，未映射的部位保留底漆。

| 文件 | 原作及原始页面 | 原作者 | 许可 | 可用 UV |
| --- | --- | --- | --- | --- |
| model3.glb | [Tesla Model 3](https://sketchfab.com/3d-models/tesla-model-3-bcecd9bf5ffe43d7bac744332fc12d82) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla、模型、源 UV 重排 |
| taycan.glb | [2019 porsche taycan](https://sketchfab.com/3d-models/2019-porsche-taycan-010308f940c342ae919abc776dac13e9) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| supra.glb | [Toyota GR Supra Widebody](https://sketchfab.com/3d-models/toyota-gr-supra-widebody-e669453ec515472c99a2c9828c9324e2) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型 |
| rx7.glb | [Mazda RX-7](https://sketchfab.com/3d-models/mazda-rx-7-45cb02e634ed477a9a04bb19813443f2) | [wallon](https://sketchfab.com/realwallon) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型 |
| evo.glb | [Mitsubishi Lancer Evolution IX](https://sketchfab.com/3d-models/mitsubishi-lancer-evolution-ix-ee88ad9414884bdabaf0658943ac339b) | [Benit Kibabu](https://sketchfab.com/benitkibabu) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| amg.glb | [Mercedes-Benz AMG GT-R (2017)](https://sketchfab.com/3d-models/mercedes-benz-amg-gt-r-2017-2c21b97ff3dc4fc3b1ef9e4bb0164318) | [SimonStrikesBack](https://sketchfab.com/SimonStrikesBack) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| nsx.glb | [Honda NSX 1990](https://sketchfab.com/3d-models/honda-nsx-1990-1cc15628a00a4739a6b6c01128927c8d) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| r8.glb | [Audi R8](https://sketchfab.com/3d-models/audi-r8-2dee503c05f940739ff6f9e2b3562337) | [lotus_overlord](https://sketchfab.com/lotus_overlord) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| turbo.glb | [FREE 1975 Porsche 911 (930) Turbo](https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e) | [Karol Miklas](https://sketchfab.com/karolmiklas) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| m4.glb | [BMW M4 CS G82 2021 (Sapphire Black Metallic)](https://sketchfab.com/3d-models/bmw-m4-cs-g82-2021-sapphire-black-metallic-a05107b16891426c98d0ab4b271acf03) | [eldaaar](https://sketchfab.com/eldaaar) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型 |
| hongqi-h9.glb | [hongqi h9](https://sketchfab.com/3d-models/hongqi-h9-bbcbdc697a614c25a5b02ce2a4b2c6ca) | [Davidson](https://sketchfab.com/a0930582398) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| civic.glb | [Honda Civic Type-R](https://sketchfab.com/3d-models/honda-civic-type-r-770a5c9b025449f59769d8cd27d915bb) | [shindedhirendra780](https://sketchfab.com/shindedhirendra780) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| urus.glb | [Lamborghini Urus](https://sketchfab.com/3d-models/lamborghini-urus-20c94f353d944dabb168ba8ef89bcbd4) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| explorer.glb | [Ford Explorer ST](https://sketchfab.com/3d-models/ford-explorer-st-7245ab8eb82248dfb93493ed9a79e1b1) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| su7.glb | [Xiaomi SU7](https://sketchfab.com/3d-models/xiaomi-su7-ca2cda599f5341068c992c9f44551bf9) | Mona x Supercars (@Car2022) / [GT Cars: Hyperspeed](https://sketchfab.com/Car2022) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| models.glb | [Tesla Model S](https://sketchfab.com/3d-models/tesla-model-s-05fc567cc4e644d5bd3098cb521ab609) | [Sengchor](https://sketchfab.com/Sengchor) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| modely.glb | [Tesla Model Y 2021](https://sketchfab.com/3d-models/tesla-model-y-2021-c0a86cac582d4b33aba0fb1b1912d970) | [763468712](https://sketchfab.com/763468712) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla |
| k5.glb | [Kia Optima (K5)](https://sketchfab.com/3d-models/kia-optima-k5-a50e6423aa49488bb1e6936979884748) | [Savelliy 07](https://sketchfab.com/savelliy07) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| xpeng-p7.glb | [2022 XPeng P7](https://sketchfab.com/3d-models/2022-xpeng-p7-e787dac0c6f84be7b39362fca9dc93da) | [supercarmodels](https://sketchfab.com/supercarmodels) / [Hades-Heyds](https://github.com/Hades-Heyds/P7Show) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| a45.glb | [Mercedes-Benz A45 AMG 2018](https://sketchfab.com/3d-models/mercedes-benz-a45-amg-2018-9482f251f9c34a6e91d7777db5934cfc) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| ae86.glb | [Toyota AE86 Sprinter Trueno](https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-dbaf30d27ac949f99f1d4744d8cd5e7a) | [LePoint_BAT](https://sketchfab.com/LePointBAT) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| supra-a80.glb | [Toyota Supra 1997](https://sketchfab.com/3d-models/toyota-supra-1997-9d5567162cc44e70a3b6cb7279e09d1e) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| civic-ek9.glb | [Honda Civic Type R (EK9)](https://sketchfab.com/3d-models/honda-civic-type-r-ek9-9c16754471f64040af8661765549357f) | [LePoint_BAT](https://sketchfab.com/LePointBAT) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| camaro.glb | [Chevrolet Camaro SS 2016](https://sketchfab.com/3d-models/chevrolet-camaro-ss-2016-52a8e833445142eebd6e0cae8b72cfc6) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| mazda6.glb | [Mazda 6 Sport](https://sketchfab.com/3d-models/mazda-6-sport-c551bd5dbfa84d2eb5bc8ddd60536d2f) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| skyline-r32.glb | [Nissan Skyline R32 GT-R](https://sketchfab.com/3d-models/nissan-skyline-r32-gt-r-8810e677eca543a6b840cf67dd064aa4) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| 300zx.glb | [Nissan Fairlady 300ZX (Z32) 1989](https://sketchfab.com/3d-models/nissan-fairlady-300zx-z32-1989-8c04336a4ed84f6f836760db8256f9f0) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| sc300.glb | [Lexus SC300 1993](https://sketchfab.com/3d-models/lexus-sc300-1993-2070ca6185464d8f9dd44a59e674392b) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| s55.glb | [Mercedes S55](https://sketchfab.com/3d-models/mercedes-s55-5b7f78822e1e46089205ed8b1b0b2b01) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| mustang.glb | [Shelby Mustang GT500](https://sketchfab.com/3d-models/shelby-mustang-gt500-09140bad39e34cc686665f61294bf40e) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| mini.glb | [Austin Mini - Mini Cooper - 1968](https://sketchfab.com/3d-models/austin-mini-mini-cooper-1968-34651008e7074c03ab3aa7e1795dbd00) | [Márcio Meireles](https://sketchfab.com/marciomeireles) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| xingchen.glb | [五菱星辰](https://sketchfab.com/3d-models/5f36ab4d8a9545988d07f1419254d0cd) | [サンドイッチ](https://sketchfab.com/yimokumoku) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| fairlady-z.glb | [Nissan Z Proto](https://sketchfab.com/3d-models/nissan-z-proto-db9a5f7ae9d84a0fb01cac96afe3e69c) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| accord.glb | [2020 Honda Accord Hybrid LX](https://sketchfab.com/3d-models/2020-honda-accord-hybrid-lx-fea3914433e148508c857ac578a0f331) | [GT500Kicks!](https://sketchfab.com/890244234) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| impreza.glb | [Subaru Impreza WRX STI G8C V6](https://sketchfab.com/3d-models/subaru-impreza-wrx-sti-g8c-v6-90b65d126a4a4ed399b6d41031ce36fc) | [GT500Kicks!](https://sketchfab.com/890244234) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| m3-e30.glb | [BMW M3 Coupe (E30) 1986](https://sketchfab.com/3d-models/bmw-m3-coupe-e30-1986-8fa21fe97a6042a2a09e0b09fd546b91) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| m3-f80.glb | [BMW M3 Sedan 2013](https://sketchfab.com/3d-models/bmw-m3-sedan-2013-3be9ac82a47e4639b7d0698e1697feb9) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| i8.glb | [BMW I8](https://sketchfab.com/3d-models/bmw-i8-c884666736f049c296044992107e12a7) | [salza](https://sketchfab.com/salza) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| sylphy.glb | [Nissan Sylphy ev 2018](https://sketchfab.com/3d-models/nissan-sylphy-ev-2018-26b14a10024e4a3ca5f27af75b0d6d88) | [Davidson](https://sketchfab.com/a0930582398) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| sentra.glb | [Nissan Sentra B17](https://sketchfab.com/3d-models/nissan-sentra-b17-4e261bd2d93a438ebdabf8cc6b41cf58) | [Davidson](https://sketchfab.com/a0930582398) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| skyline-r34.glb | [Nissan skyline GTR r34](https://sketchfab.com/3d-models/nissan-skyline-gtr-r34-f621f91e2e4847b697cf7df4e30a42e4) | [CREATIVE INTELLIGENCE](https://sketchfab.com/fast-07) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| skyline-c110.glb | [Nissan Skyline GT-R C110 Kenmeri '73](https://sketchfab.com/3d-models/nissan-skyline-gt-r-c110-kenmeri-73-1a950b81ee274a0eb8014bd84ba047f5) | [Martin Trafas](https://sketchfab.com/Bexxie) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| 240z.glb | [Nissan Fairlady Z S30(240Z) 1978](https://sketchfab.com/3d-models/nissan-fairlady-z-s30240z-1978-0d9286ebb8cc426e993e1d398b874a34) | [Lexyc16](https://sketchfab.com/Lexyc16) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| tt.glb | [3D AUDI TT 2001](https://sketchfab.com/3d-models/3d-audi-tt-2001-dcc020506cc1410f8c9f55797fa85db8) | [tayagrebu](https://sketchfab.com/tayagrebu) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| swift.glb | [Suzuki Swift](https://sketchfab.com/3d-models/suzuki-swift-218c3c0c6afd4d0eb343bd50d8868fd0) | [Casacade Models](https://sketchfab.com/CasacadeOperations) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| f150.glb | [Ford F150 Raptor](https://sketchfab.com/3d-models/ford-f150-raptor-c640e4e7c68545e09a9348494c2c13a1) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| q3.glb | [AUDI Q3 SPORTBACK](https://sketchfab.com/3d-models/audi-q3-sportback-a0159b9bee094c2d8f9b9d5694c94f45) | [simonovstepann37](https://sketchfab.com/3dcarsforyou) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| cherokee.glb | [Jeep Grand Cherokee Trackhawk](https://sketchfab.com/3d-models/jeep-grand-cherokee-trackhawk-f8024595e11c48119877c9c7cc554abc) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| fortuner.glb | [2020 Toyota Fortuner Legender](https://sketchfab.com/3d-models/2020-toyota-fortuner-legender-3d9701bc2610466198f2cea996bd0fdc) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| xc90.glb | [Volvo XC90](https://sketchfab.com/3d-models/volvo-xc90-10f799e0228d4720837b10746fb7669b) | [Staks](https://sketchfab.com/staks.ru) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| lc500.glb | [Lexus LC-500](https://sketchfab.com/3d-models/lexus-lc-500-3f6118da005a457a9ce6d737e5d1e37d) | [Socksthecat](https://sketchfab.com/Socksthecat) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| crv.glb | [Modified Honda CRV](https://sketchfab.com/3d-models/modified-honda-crv-55b5133aa1974df9b132fe7d7aa37131) | [SpoonSports](https://sketchfab.com/boombasslord) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| q7.glb | [Audi Q7](https://sketchfab.com/3d-models/audi-q7-1bd807b75ca744c2b639740ecd7ff6fa) | [Savelliy 07](https://sketchfab.com/savelliy07) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| prius.glb | [Toyota Prius](https://sketchfab.com/3d-models/toyota-prius-aa599d492d3d4618a1bf5f3786e1bbd9) | [Airplane Chef](https://sketchfab.com/AirplaneChef) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| focus.glb | [Ford Focus ST (MK3)](https://sketchfab.com/3d-models/ford-focus-st-mk3-9a4b0859a3484e2ebfbc9eb54537b5eb) | [Savelliy 07](https://sketchfab.com/savelliy07) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| yinyang.glb | [BYD - YinYang Concept](https://sketchfab.com/3d-models/byd-yinyang-concept-351f62737e154ec0ab89c10dc912a73e) | [ming_he](https://sketchfab.com/ming_he) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| crown.glb | [toyota crown 90s](https://sketchfab.com/3d-models/toyota-crown-90s-a0feb719f9c34f42ac79932331277a07) | [fauziskecthfab](https://sketchfab.com/fauziskecthfab) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| cx5.glb | [Mazda CX-5](https://sketchfab.com/3d-models/mazda-cx-5-0ca0354c7b2a41bbb84c835ff046e8e5) | [tnnv](https://sketchfab.com/tnnv) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| corolla.glb | [Toyota Corolla (KE80)](https://sketchfab.com/3d-models/toyota-corolla-ke80-2b30faa611e64177a94a69098d27d1fb) | [remtromol](https://sketchfab.com/remtromol) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| abarth500.glb | [Fiat 500 Abarth](https://sketchfab.com/3d-models/fiat-500-abarth-c14dac5368f94dc886dbdd78e0cd9644) | [attix84work](https://sketchfab.com/attix84work) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| 318d.glb | [2012 BMW 318D](https://sketchfab.com/3d-models/2012-bmw-318d-79469a197bee4a43889f5c70889580ce) | [GT500Kicks!](https://sketchfab.com/890244234) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| gtr.glb | [Nissan GTR Nismo](https://sketchfab.com/3d-models/nissan-gtr-nismo-3b9783a52c754dbba6f7e08bb27c89a3) | [JandroS](https://sketchfab.com/JandroS) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| brz.glb | [Subaru brz](https://sketchfab.com/3d-models/subaru-brz-d63ec738b71d4435898dcdef55a2f483) | [Ashkan.Khelghati](https://sketchfab.com/Ashkan.Khelghati) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| etron.glb | [2020 Audi E-Tron](https://sketchfab.com/3d-models/2020-audi-e-tron-4602d4d118b24577881e21c63eaa5340) | [lplp32](https://sketchfab.com/lplp32) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| 190e.glb | [Mercedes 190E EVO 1982 3D Model Free](https://sketchfab.com/3d-models/mercedes-190e-evo-1982-3d-model-free-15e5576f4b724f2db357165caed3492b) | [Betier Models](https://sketchfab.com/betier) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| silvia.glb | [Nissan Silvia S15 Custom](https://sketchfab.com/3d-models/nissan-silvia-s15-custom-2c3481e502c24d818d23a5eb2be8dac9) | [Socksthecat](https://sketchfab.com/Socksthecat) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| evoque.glb | [Range Rover Evoque](https://sketchfab.com/3d-models/range-rover-evoque-6fa6ea819b6144bfa3fe03c7dccf1e54) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| passat.glb | [Volkswagen Passat Variant R- Line2016](https://sketchfab.com/3d-models/volkswagen-passat-variant-r-line2016-f946c79a2e534137a5ffd30aa0173566) | [ANDREO12](https://sketchfab.com/ANDREO12) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| roadster.glb | [Tesla Roadster 2020](https://sketchfab.com/3d-models/tesla-roadster-2020-1fbf29e297bd4a17ac39a00a378441d8) | [metarex.4d](https://sketchfab.com/metarex.4d) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| a4.glb | [Audi-a4-2006.blend](https://sketchfab.com/3d-models/audi-a4-2006blend-1WgEBLE3EjfqIN6ovHLkZuwAQKN) | [kimmokissa](https://sketchfab.com/kimmokissa) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| x5m.glb | [2020 BMW X5 M Competition](https://sketchfab.com/3d-models/2020-bmw-x5-m-competition-9b211d525797457e988c903f67d0b753) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| modelx.glb | [Tesla Model X](https://sketchfab.com/3d-models/tesla-model-x-f7058c61cfb04f2c8ab2ead42401b29a) | [The Exceptionist](https://sketchfab.com/rajj91783) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| defender.glb | [2021 Land Rover Defender 110](https://sketchfab.com/3d-models/2021-land-rover-defender-110-26f042fcf1594890a529bfb41f0fae0d) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| gt3.glb | [Porsche 911 GT3](https://sketchfab.com/3d-models/porsche-911-gt3-78d5c47ab2554c2592b7e499179a0792) | [ChevroletSS](https://sketchfab.com/ChevroletSS) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| gls580.glb | [Mercedes Benz GLS 580](https://sketchfab.com/3d-models/mercedes-benz-gls-580-b5af1a627724412aafca863feab06095) | [Joses2009](https://sketchfab.com/Joses2009) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| m3-e46.glb | [BMW M3 E46](https://sketchfab.com/3d-models/bmw-m3-e46-f1b00ff37d504629b10031da32bc7497) | [Márcio Meireles](https://sketchfab.com/marciomeireles) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| aventador.glb | [Lamborghini Aventador SVJ SDC ( FREE )](https://sketchfab.com/3d-models/lamborghini-aventador-svj-sdc-free-784e4656aca649cca55d6b18740a19b2) | [SDC PERFORMANCE™️](https://sketchfab.com/3Duae) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| rs6.glb | [Audi RS 6 Avant](https://sketchfab.com/3d-models/audi-rs-6-avant-0081e422cf7a469984d9c1d01c3677c0) | [195970](https://sketchfab.com/195970) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| challenger.glb | [Dodge Challenger SRT DEMON SDC](https://sketchfab.com/3d-models/dodge-challenger-srt-demon-sdc-54d229c2c0ff4eac8bc872f50b25e36c) | [SDC PERFORMANCE™️](https://sketchfab.com/3Duae) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| rx450h.glb | [Lexus RX450h](https://sketchfab.com/3d-models/lexus-rx450h-40a8a1c9f57f48059db8c6e3c0c3e65b) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| sf90.glb | [ferrari sf90](https://sketchfab.com/3d-models/ferrari-sf90-af940e71d82b4887a8281fd78f3ec627) | [theo9728](https://sketchfab.com/theo9728) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| sportage.glb | [Kia Sportage (SL 2011-2014)](https://sketchfab.com/3d-models/kia-sportage-sl-2011-2014-f15205a444fb42f7a2ebf6765a36026a) | [farhad.Guli](https://sketchfab.com/farhad.Guli) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| golf.glb | [Volkswagen+ Golf+(2017)(3ds)(1)](https://sketchfab.com/3d-models/volkswagen-golf20173ds1-0fcad8513cc248008fbd6c19d12ebb1f) | [ArnaudGaidon](https://sketchfab.com/ArnaudGaidon) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| peugeot2008.glb | [2020 Peugeot 2008](https://sketchfab.com/3d-models/2020-peugeot-2008-93efd164d3374295a8ac04c36e329429) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| lc200.glb | [Toyota Land Cruiser J200 2017](https://sketchfab.com/3d-models/toyota-land-cruiser-j200-2017-374e85a6e18743429f6d9c0e7bbffb3c) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| cybertruck.glb | [Tesla Cybertruck.](https://sketchfab.com/3d-models/tesla-cybertruck-2c784eb8384649588704d01cebb6e6b7) | [Takeit Slow](https://sketchfab.com/verygoodman) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla |
| model3-2024-base.glb | [Tesla Model 3](https://sketchfab.com/3d-models/tesla-model-3-bcecd9bf5ffe43d7bac744332fc12d82) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla、模型、源 UV 重排 |
| model3-2024-performance.glb | [Tesla Model 3](https://sketchfab.com/3d-models/tesla-model-3-bcecd9bf5ffe43d7bac744332fc12d82) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla、模型、源 UV 重排 |
| modely-2025-premium.glb | [Tesla Model Y 2021](https://sketchfab.com/3d-models/tesla-model-y-2021-c0a86cac582d4b33aba0fb1b1912d970) | [763468712](https://sketchfab.com/763468712) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla |
| modely-l.glb | [Tesla Model Y 2021](https://sketchfab.com/3d-models/tesla-model-y-2021-c0a86cac582d4b33aba0fb1b1912d970) | [763468712](https://sketchfab.com/763468712) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla |
| modely-2025-performance.glb | [Tesla Model Y 2021](https://sketchfab.com/3d-models/tesla-model-y-2021-c0a86cac582d4b33aba0fb1b1912d970) | [763468712](https://sketchfab.com/763468712) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla |
| modely-2025-base.glb | [Tesla Model Y 2021](https://sketchfab.com/3d-models/tesla-model-y-2021-c0a86cac582d4b33aba0fb1b1912d970) | [763468712](https://sketchfab.com/763468712) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla |
| models-2021.glb | [Tesla Model S](https://sketchfab.com/3d-models/tesla-model-s-05fc567cc4e644d5bd3098cb521ab609) | [Sengchor](https://sketchfab.com/Sengchor) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla |
| models-2025-plaid.glb | [Tesla Model S](https://sketchfab.com/3d-models/tesla-model-s-05fc567cc4e644d5bd3098cb521ab609) | [Sengchor](https://sketchfab.com/Sengchor) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla |
| modelx-2021.glb | [Tesla Model X](https://sketchfab.com/3d-models/tesla-model-x-f7058c61cfb04f2c8ab2ead42401b29a) | [The Exceptionist](https://sketchfab.com/rajj91783) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla、模型、源 UV 重排 |
| model3-highland.glb | [2024 Tesla Model 3 + Interior](https://sketchfab.com/3d-models/2024-tesla-model-3-interior-61ddcbdbd3854c239e0c95bf60b00022) | [tonielpro520](https://sketchfab.com/tonielpro520) / [Solomon Alemu, CabinWise](https://solomonalemu.com/cabinwise/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla、源 UV 重排 |
| models-plaid.glb | [Tesla Model S Plaid](https://sketchfab.com/3d-models/tesla-model-s-plaid-9de8855fae324e6cbbb83c9b5288c961) | [ValentunW](https://sketchfab.com/Lals) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、Tesla、源 UV 重排 |
| zeekr-7x.glb | [Zeekr 7X 2025](https://sketchfab.com/3d-models/zeekr-7x-2025-665a30d4c74048e4aec4749411844062) | [ItsDiyor](https://sketchfab.com/ItsDiyor) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| zeekr-x.glb | [Zeekr X 2025](https://sketchfab.com/3d-models/zeekr-x-2025-3be1c6c3848e4148995b9b7cc22cd480) | [ItsDiyor](https://sketchfab.com/ItsDiyor) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| haval-dog.glb | [Haval II Big Dog 2024](https://sketchfab.com/3d-models/haval-ii-big-dog-2024-e147e86ccad6405dbb3b1a6ed67889cf) | [ItsDiyor](https://sketchfab.com/ItsDiyor) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| su7-ultra.glb | [Xiaomi Su7 Ultra Nurburgring](https://sketchfab.com/3d-models/xiaomi-su7-ultra-nurburgring-df6d8c7af9764d31a4ecef61925c13bb) | [MattDoesBlender](https://sketchfab.com/MattDoesBlender) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| celica.glb | [Toyota Celica ST205 GT4](https://sketchfab.com/3d-models/toyota-celica-st205-gt4-af4fec1626f047339857d98b4f0f7273) | [Rtag63](https://sketchfab.com/Rtag63) / [3dmodels.cars](https://sketchfab.com/3dcarsmodels) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| e63-wagon.glb | [2018 Mercedes Benz E63 AMG S Wagon](https://sketchfab.com/3d-models/2018-mercedes-benz-e63-amg-s-wagon-da7dc289aeee4c8590762a1218b1bc6d) | [SINNIK](https://sketchfab.com/sinnik) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| eqe.glb | [Mercedes Benz EQE AMG](https://sketchfab.com/3d-models/mercedes-benz-eqe-amg-1f1dfa0adfc943039d3870a5b958f069) | [Casacade Models](https://sketchfab.com/CasacadeOperations) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| e-w212.glb | [Mercedes E Class W212](https://sketchfab.com/3d-models/mercedes-e-class-w212-119c5e10733142b197aa53b86f6aeb04) | [Peter_D](https://sketchfab.com/better_peter) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| cayman.glb | [Porsche Cayman S](https://sketchfab.com/3d-models/porsche-cayman-s-37406df07eba477e898806606ccfeb5e) | [David_Holiday](https://sketchfab.com/David_Holiday) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| s90.glb | [Volvo S90 Recharge](https://sketchfab.com/3d-models/volvo-s90-recharge-free-9462b07c10244fd4a28d86846dc9e3a9) | [lazercar](https://sketchfab.com/lazercar) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| range-sport.glb | [2023 Land Rover Range Rover Sport](https://sketchfab.com/3d-models/2023-land-rover-range-rover-sport-7d8bd24688b54c31a05d7b1a1f850145) | [tonielpro520](https://sketchfab.com/tonielpro520) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| kona-ev.glb | [2019 Hyundai Kona](https://sketchfab.com/3d-models/2019-hyundai-kona-20896e8928d943dabcaaf67dbb53c9da) | [RADMATTER12](https://sketchfab.com/RADMATTER12) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| g70.glb | [Genesis G70](https://sketchfab.com/3d-models/genesis-g70-ded2c8428fb9499ebd2bfc69c5592b02) | [Lucas.Karlsmoen](https://sketchfab.com/Lucas.Karlsmoen) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| a7.glb | [Audi A7 Sportback 2018 55 TFSI](https://sketchfab.com/3d-models/audi-a7-sportback-2018-55-tfsi-8a045bc6d5744992828026d7ff78c735) | [daelus](https://sketchfab.com/chrisaelus) / [Chrisaelus](https://sketchfab.com/chrisaelus) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| db11.glb | [2017 Aston Martin DB11 [5.2L Twin-Turbo V12]](https://sketchfab.com/3d-models/2017-aston-martin-db11-52l-twin-turbo-v12-936854ba7dde46f09a47d355d433808c) | [Hari](https://sketchfab.com/Hari31) / [Hari Prasath R](https://sketchfab.com/Haris3D) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| mclaren-p1.glb | [McLaren P1](https://sketchfab.com/3d-models/mclaren-p1-e791b5aee5c6497c83994f4e5f1db84b) | [hartwelkisaka](https://sketchfab.com/hartwelkisaka) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| mclaren-720s.glb | [Mclaren 720s](https://sketchfab.com/3d-models/mclaren-720s-ac20678eb5fc451a98de7ae6b42e66c7) | [Andrew Deltoro](https://sketchfab.com/AndrewDeltoro) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| 180sx.glb | [Nissan 180sx v1](https://sketchfab.com/3d-models/nissan-180sx-v1-b37cea6e8a864a2aa602934ddb0e6ff0) | [autoNgraphic](https://sketchfab.com/autoNgraphic) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、源 UV 重排 |
| legacy-bl.glb | [Subaru legacy 2.5 GT](https://sketchfab.com/3d-models/subaru-legacy-25-gt-af6ca49f8e244b78a1c26781d4e82a5d) | [caydomonster2](https://sketchfab.com/caydomonster2) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| huracan.glb | [Lamborghini Huracan 3D Model](https://sketchfab.com/3d-models/lamborghini-huracan-3d-model-01d282a83a864974b8798b833e6fedc1) | [AshotHovsepyan](https://sketchfab.com/20arch05) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio、模型、源 UV 重排 |
| roush.glb | [Ford Mustang ROUSH 2019 - Stage 3](https://sketchfab.com/3d-models/ford-mustang-roush-2019-stage-3-c3be292e50774be98bac9de749579d80) | [monsefzz](https://sketchfab.com/monsefzz) / [_the.render.box_](https://sketchfab.com/_the.render.box_) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| m3-g80.glb | [2021 BMW M3 Competition (G80)](https://sketchfab.com/3d-models/2021-bmw-m3-competition-g80-a9027a26b7ee4da4b564d939b6c27559) | [DisneyCars](https://sketchfab.com/supercarmodels) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |
| porsche-918.glb | [Porsche 918 Spyder 2015 | www.vecarz.com](https://sketchfab.com/3d-models/porsche-918-spyder-2015-wwwvecarzcom-9fb9a088d0704a06ba69a8a6de100f10) | [vecarz](https://sketchfab.com/heynic) / [DisneyCars](https://sketchfab.com/3d-models/2015-porsche-918-spyder-e98b813802aa4658a54953ca8fa0d604) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ItaStudio |

本地车型名称索引由美国交通部 [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/) 的 GetModelsForMake 数据整理，共 48 个品牌、2113 条车型名称。该索引辅助车型输入，不提供车模或尺寸。

## 环境

三维路试的道路与建筑为原创场景，地图与地标经过艺术化处理，不适用于导航。远山网格采样自公开的数字高程。车辆另行分离车轮和转向轴，用于运动演示。

- [楼宇和街区的表面与室内素材](./roads/city/credits.txt)
- [高程、岩层、植被和海面的来源](./roads/scenery/credits.md)
- [对向车辆的模型与加工说明](./roads/traffic/credits.txt)
- 路面使用 [Clean Asphalt](https://polyhaven.com/a/clean_asphalt)，Dimitrios Savva 制作，Poly Haven CC0 许可，2K 漫反射、法线和粗糙度贴图。

摄影棚、街景、山路和海岸由三维网格构成。场景选择和冷启动时的预览图来自工作室自身的三维渲染。

## 精选展

封面由 ItaStudio 在三维摄影棚以可编辑图层渲染。下列车辆及角色的出处与许可分别见车模和插画条目。公开链接和本地复制功能不改变原始素材的授权范围。

- [弯心 72](./showcase/apex72.webp) · Porsche 911 GT3 · 矢量与文字
- [莉莉 · 晨露](./showcase/dew.webp) · Tesla Model 3 · 鸣潮 / 莉莉 (lily)
- [纸鹤](./showcase/crane.webp) · Nissan Fairlady Z · 矢量与文字
- [缄默德克萨斯 · 狼迹](./showcase/wolf.webp) · Subaru Impreza WRX STI · 明日方舟 / 缄默德克萨斯 (ak-1028)
- [日落电台](./showcase/fm86.webp) · Toyota Sprinter Trueno · 矢量与文字
- [流萤 · 星航](./showcase/orbit.webp) · Aston Martin DB11 · 崩坏：星穹铁道 / 流萤 (firefly)
- [等高线](./showcase/ridge.webp) · Land Rover Defender 110 · 矢量与文字
- [艾莲 · 鲨鱼汽水](./showcase/soda.webp) · MINI Mini Cooper · 绝区零 / 艾莲 (ellen)
- [潮汐](./showcase/tide.webp) · Xiaomi SU7 · 矢量与文字
- [八重神子 · 朱扇](./showcase/fan.webp) · Mazda RX-7 · 原神 / 八重神子 (yae)

## 角色及装饰

以下角色、名称、商标、立绘及相关形象的权利由其原权利人保留。涉及《鸣潮》（库洛游戏）、《原神》《崩坏：星穹铁道》《崩坏3》《绝区零》（米哈游及相关权利人）、《明日方舟》《明日方舟：终末地》（鹰角网络及相关权利人）。此版本用于个人设计试排和功能测试。链接用于出处标识或形象参考，公开可访问不等于获得复制、散发、印刷或商用许可。公开部署和生产使用前，请核实授权或替换为拥有相应权利的图片、衍生预览和示例。

本版有 1061 张公开来源图和 14 张 AI 辅助角色特写。来源包括官方站点、B 站游戏 Wiki 和 PRTS。公开图经裁切、透明区域整理、尺寸优化与 WebP 转码，缩略图另行取景。六张精选插画分别依据游戏模型、图鉴或独立角色设定进行 AI 辅助创作，未以原立绘或旧稿作为构图参考。它们是二次创作，细节可能与官方设定有差别。初版图保留给旧工程。没有从游戏安装包提取文件。

《明日方舟》条目参考 [ArknightsGameResource 干员数据](https://github.com/yuanyan3060/ArknightsGameResource/tree/37fea2c1be8dc6a6d0fbcccd2bc955e8f2871fa4)。PRTS 游戏图片归上海鹰角网络科技有限公司及关联公司，站点其他内容的许可不授予游戏图片的再许可。本项目为非官方、非商业展示。

人物译名参考[库洛多语言站](https://hw-media-cdn-mingchao.kurogame.com/akiwebsite/website2.0/json/G152/en/MainMenu.json)、[原神 Enka 资料](https://github.com/EnkaNetwork/API-docs/blob/master/store/gi/locs.json)、[星穹铁道 StarRailRes](https://github.com/Mar-7th/StarRailRes/tree/master/index_new)、[绝区零 GachaBase](https://zzz.gachabase.net/)、[崩坏 3](https://honkaiimpact3.hoyoverse.com/)、[明日方舟工具箱](https://github.com/arkntools/arknights-toolbox-data)、[海外版干员资料](https://github.com/Kengxxiao/ArknightsGameData_YoStar)、[终末地官网](https://endfield.hypergryph.com/)及玩家社区资料。部分新角色暂用英文代号，版本名与贴纸名包含项目自译。

| 文件 | 作品 | 角色 | 图片来源或参考 | 尺寸 |
| --- | --- | --- | --- | --- |
| portraits/lily.webp | 鸣潮 | 莉莉 | [独立创作 · 人设资料](https://github.com/simonsmh/ItaStudio/blob/main/DESIGN.md) | 1774 × 887 |
| portraits/yae.webp | 原神 | 八重神子 | [独立创作 · 人设资料](https://github.com/simonsmh/ItaStudio/blob/main/DESIGN.md) | 1254 × 1254 |
| portraits/acheron.webp | 崩坏：星穹铁道 | 黄泉 | [独立创作 · 人设资料](https://github.com/simonsmh/ItaStudio/blob/main/DESIGN.md) | 1672 × 941 |
| portraits/ellen.webp | 绝区零 | 艾莲 | [独立创作 · 人设资料](https://github.com/simonsmh/ItaStudio/blob/main/DESIGN.md) | 1254 × 1254 |
| portraits/firefly.webp | 崩坏：星穹铁道 | 流萤 | [独立创作 · 人设资料](https://github.com/simonsmh/ItaStudio/blob/main/DESIGN.md) | 1536 × 1024 |
| portraits/si.webp | 明日方舟：终末地 | 祀 | [独立创作 · 人设资料](https://github.com/simonsmh/ItaStudio/blob/main/DESIGN.md) | 1536 × 1024 |
| yinlin.webp | 鸣潮 | 吟霖 | [AI 辅助 · 形象参考](https://wutheringwaves.kurogames.com/static4.0/assets/yinlin-adece05c.png) | 512 × 512 |
| raiden.webp | 原神 | 雷电将军 | [AI 辅助 · 形象参考](https://patchwiki.biligame.com/images/ys/4/40/p6nf0fmeur6uyzo9b2njc0eah85iqez.png) | 1774 × 887 |
| changli.webp | 鸣潮 | 长离 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/changli-0a88e386.png) | 869 × 1117 |
| perlica.webp | 明日方舟：终末地 | 佩丽卡 | [公开图片来源](https://patchwiki.biligame.com/images/zmd/8/88/5bh5tuwy2oloxisg1jg9ezzfe9foupm.png) | 929 × 921 |
| texas.webp | 明日方舟 | 德克萨斯 | [公开图片来源](https://media.prts.wiki/f/fc/立绘_德克萨斯_1.png) | 505 × 1317 |
| kafka.webp | 崩坏：星穹铁道 | 卡芙卡 | [AI 辅助 · 形象参考](https://patchwiki.biligame.com/images/sr/4/40/ohzhieftz25z05ftzetqds1km8cph4x.png) | 512 × 512 |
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
| wu-shorekeeper.webp | 鸣潮 | 守岸人 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/shorekeeper-c37a3742.png) | 885 × 1199 |
| gi-nahida.webp | 原神 | 纳西妲 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Nahida.png) | 1285 × 1023 |
| hsr-castorice.webp | 崩坏：星穹铁道 | 遐蝶 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1407.png) | 2024 × 1902 |
| zzz-hoshimi-miyabi.webp | 绝区零 | 星见雅 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/103307/a0b6a3fedf5b19a224dad6332f5c9404_8946648090616247411.png) | 808 × 1275 |
| hi3-kiana-kaslana-121991.webp | 崩坏3 | 琪亚娜 · 终焉之律者 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2023/01/18/4c4c03e6c3e928fc69442f569e349cfd_7143909417493564774.png) | 1159 × 1151 |
| wu-camellya.webp | 鸣潮 | 椿 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/camellya-813429aa.png) | 920 × 1140 |
| gi-keqing.webp | 原神 | 刻晴 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Keqing.png) | 1164 × 1020 |
| hsr-silver-wolf.webp | 崩坏：星穹铁道 | 银狼 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1006.png) | 1956 × 1999 |
| zzz-soldier-0-anby.webp | 绝区零 | 零号·安比 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/129598/7cbb1cf6e5925d997777653c68b35981_3934058629977398822.png) | 640 × 1149 |
| hi3-raiden-mei-121990.webp | 崩坏3 | 雷电芽衣 · 始源之律者 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2023/01/18/eb52c16d904fcca15ffe8acd736fd632_4700911457813674243.png) | 1198 × 1074 |
| wu-katixiya.webp | 鸣潮 | 卡提希娅 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/katixiya-08475889.webp) | 1104 × 1102 |
| gi-zhongli.webp | 原神 | 钟离 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Zhongli.png) | 940 × 1020 |
| hsr-silver-wolf-lv-999.webp | 崩坏：星穹铁道 | 银狼LV.999 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1506.png) | 2047 × 1849 |
| zzz-jane-doe.webp | 绝区零 | 简·杜 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/124678/be75dc37b5f356bdebc358fa21b7086a_7046593838591548872.png) | 620 × 1164 |
| hi3-elysia-121974.webp | 崩坏3 | 爱莉希雅 · 粉色妖精小姐♪ | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20210816/2021081614235750929.png) | 1008 × 1041 |
| wu-aimisi.webp | 鸣潮 | 爱弥斯 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/aimisi-8ad56dae.webp) | 1040 × 1151 |
| gi-kamisato-ayaka.webp | 原神 | 神里绫华 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Ayaka.png) | 1501 × 1021 |
| hsr-robin.webp | 崩坏：星穹铁道 | 知更鸟 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1309.png) | 2039 × 2003 |
| zzz-tsukishiro-yanagi.webp | 绝区零 | 月城柳 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/126033/540d824077a048f0b73e22a068ef5276_6405082917025757882.png) | 825 × 1175 |
| hi3-sirin-121997.webp | 崩坏3 | 西琳 · 奇迹☆魔法少女 | [公开图片来源](https://act-webstatic.mihoyo.com/upload/contentweb/bh3/cfb75e9cc709330524a0519b1bc7fe34_697151070061063079.png) | 1198 × 1080 |
| wu-kelaita.webp | 鸣潮 | 珂莱塔 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/kelaita-83f15d78.png) | 1081 × 1115 |
| gi-ganyu.webp | 原神 | 甘雨 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Ganyu.png) | 1126 × 946 |
| hsr-robin-summeretto.webp | 崩坏：星穹铁道 | 知更鸟•晴歌 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1512.png) | 2033 × 1851 |
| zzz-nicole.webp | 绝区零 | 妮可·德玛拉 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/102169/346659f4fb213f3075aee813997b9b31_2577201775534149313.png) | 643 × 1140 |
| hi3-bronya-zaychik-121925.webp | 崩坏3 | 布洛妮娅 · 理之律者 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110617294672250.png) | 855 × 1091 |
| wu-feibi.webp | 鸣潮 | 菲比 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/feibi-c031192f.png) | 958 × 1154 |
| gi-yelan.webp | 原神 | 夜兰 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Yelan.png) | 1076 × 1021 |
| hsr-cyrene.webp | 崩坏：星穹铁道 | 昔涟 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1415.png) | 2045 × 1840 |
| zzz-astra-yao.webp | 绝区零 | 耀嘉音 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/127386/6ab6842b1aa84556f176d87e0f41f8f3_7276124268140228205.png) | 703 × 1218 |
| hi3-fu-hua-121969.webp | 崩坏3 | 符华 · 识之律者 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20210201/2021020111335847206.png) | 1130 × 1103 |
| wu-fuluoluo.webp | 鸣潮 | 弗洛洛 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/fuluoluo-a9e3af69.webp) | 1150 × 1111 |
| gi-yoimiya.webp | 原神 | 宵宫 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Yoimiya.png) | 1124 × 924 |
| hsr-the-herta.webp | 崩坏：星穹铁道 | 大黑塔 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1401.png) | 2025 × 1967 |
| zzz-yixuan.webp | 绝区零 | 仪玄 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/155445/527a49361dc4d54a77126e39b45aa8f2_6992986018686199004.png) | 1005 × 1175 |
| hi3-seele-vollerei-121996.webp | 崩坏3 | 希儿 · 死生之律者 | [公开图片来源](https://act-webstatic.mihoyo.com/upload/contentweb/bh3/a9960f28d69aa69e11241499fd8833f4_204398680981559658.png) | 1198 × 1080 |
| wu-cantarella.webp | 鸣潮 | 坎特蕾拉 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/cantarella-a20c1883.png) | 1179 × 1189 |
| gi-arlecchino.webp | 原神 | 阿蕾奇诺 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Arlecchino.png) | 1449 × 1021 |
| hsr-blade.webp | 崩坏：星穹铁道 | 刃 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1205.png) | 1944 × 2007 |
| zzz-qingyi.webp | 绝区零 | 青衣 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/124640/a4a287ed2641a9ebdc8a139cf14c98a9_4268071978722594290.png) | 669 × 1167 |
| hi3-bronya-zaychik-121989.webp | 崩坏3 | 布洛妮娅 · 真理之律者 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2022/12/14/7fafd3e3dd83dd1c2a320516aeb4ab91_6221592515734021901.png) | 980 × 1083 |
| wu-yangyang.webp | 鸣潮 | 秧秧 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/yangyang-2302b3d0.png) | 617 × 987 |
| gi-shenhe.webp | 原神 | 申鹤 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Shenhe.png) | 1170 × 986 |
| hsr-dan-heng-imbibitor-lunae.webp | 崩坏：星穹铁道 | 丹恒•饮月 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1213.png) | 1859 × 2008 |
| zzz-evelyn.webp | 绝区零 | 伊芙琳·舒瓦利耶 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/127388/e90f841040d1b7f1d703dffebe2edf64_6550366850326401744.png) | 828 × 1190 |
| hi3-bronya-zaychik-121978.webp | 崩坏3 | 布洛妮娅 · 次生银翼 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20211214/2021121420542089911.png) | 1015 × 1005 |
| wu-sanhua.webp | 鸣潮 | 散华 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/sanhua-c3052d31.png) | 650 × 991 |
| gi-nilou.webp | 原神 | 妮露 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Nilou.png) | 1137 × 1014 |
| hsr-ruan-mei.webp | 崩坏：星穹铁道 | 阮•梅 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1303.png) | 1937 × 1907 |
| zzz-ye-shunguang.webp | 绝区零 | 叶瞬光 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/160752/10c5f2434b01d386a6195dfc115b6542_4810715060870401522.png) | 858 × 1223 |
| hi3-dreamseeker-166422.webp | 崩坏3 | 寻梦者 · 时序之律者 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/166422/838d46668d758a465ef87c8397ca012d_459678348750255516.png) | 1112 × 1387 |
| wu-lupa.webp | 鸣潮 | 露帕 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/lupa-367a7afb.webp) | 1189 × 1200 |
| gi-xiao.webp | 原神 | 魈 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Xiao.png) | 1263 × 1015 |
| hsr-aventurine.webp | 崩坏：星穹铁道 | 砂金 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1304.png) | 1995 × 1793 |
| zzz-asaba-harumasa.webp | 绝区零 | 浅羽悠真 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/126690/e3b951480021844f724594411b317f10_8842636547656242397.png) | 774 × 1221 |
| hi3-theresa-apocalypse-121998.webp | 崩坏3 | 德丽莎 · 月下誓约·予爱以心 | [公开图片来源](https://act-webstatic.mihoyo.com/upload/contentweb/bh3/6c724ac0f8cac81b7673d69e7562bd7e_2677303979013548991.png) | 1054 × 1006 |
| wu-zhezhi.webp | 鸣潮 | 折枝 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/zhezhi-24e20d1e.png) | 1083 × 1200 |
| gi-wanderer.webp | 原神 | 流浪者 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Wanderer.png) | 1069 × 953 |
| hsr-aventurine-waveflair.webp | 崩坏：星穹铁道 | 砂金•戏浪 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1513.png) | 1985 × 1956 |
| zzz-ukinami-yuzuha.webp | 绝区零 | 浮波柚叶 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/155983/becee89b80a25a3d89d3dda4e1994bcd_4293493480040818255.png) | 664 × 1283 |
| hi3-fu-hua-121960.webp | 崩坏3 | 符华 · 云墨丹心 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20200116/2020011614001866874.png) | 980 × 1097 |
| wu-jianxin.webp | 鸣潮 | 鉴心 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jianxin-ebb37fae.png) | 557 × 1046 |
| gi-neuvillette.webp | 原神 | 那维莱特 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Neuvillette.png) | 1642 × 1024 |
| hsr-march-7th-hunt.webp | 崩坏：星穹铁道 | 三月七 · 巡猎 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1224.png) | 2018 × 1752 |
| zzz-corin.webp | 绝区零 | 可琳·威克斯 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/102384/b2fb8efc534c5eaa2206ccfee19971f9_6074057859260908747.png) | 825 × 1075 |
| hi3-li-sushang-121987.webp | 崩坏3 | 李素裳 · 玉骑士·月痕 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2022/09/28/6e45dce42cbbe9250817e6cde90d11dd_2997221879066499324.png) | 1064 × 971 |
| wu-qiuyuan.webp | 鸣潮 | 仇远 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/qiuyuan-25c2769d.webp) | 1107 × 1185 |
| gi-klee.webp | 原神 | 可莉 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Klee.png) | 866 × 854 |
| hsr-seele.webp | 崩坏：星穹铁道 | 希儿 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1102.png) | 2018 × 1766 |
| zzz-burnice.webp | 绝区零 | 柏妮思 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/125189/9ccd4f5c1997318ec545a1f37bd23726_6811825385714324082.png) | 780 × 1204 |
| hi3-pardofelis-121981.webp | 崩坏3 | 帕朵菲莉丝 · 空梦·掠集之兽 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2022/03/08/6648d3c1754054c5915773b291547b4d_3320235855373881941.png) | 1059 × 1100 |
| wu-feixue.webp | 鸣潮 | 绯雪 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/feixue-fa5895e3.webp) | 1200 × 1150 |
| gi-venti.webp | 原神 | 温迪 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Venti.png) | 1062 × 1007 |
| hsr-phainon.webp | 崩坏：星穹铁道 | 白厄 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1408.png) | 2048 × 1974 |
| zzz-soukaku.webp | 绝区零 | 苍角 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/103295/3216cf9232d277ceec1a8d0774496178_3552222678670728442.png) | 823 × 1095 |
| hi3-mobius-121975.webp | 崩坏3 | 梅比乌斯 · 无限·噬界之蛇 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20210920/2021092017015795658.png) | 934 × 1078 |
| wu-anke.webp | 鸣潮 | 安可 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/anke-3af0f375.png) | 475 × 855 |
| gi-mavuika.webp | 原神 | 玛薇卡 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Mavuika.png) | 1952 × 1021 |
| hsr-sunday.webp | 崩坏：星穹铁道 | 星期日 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1313.png) | 1955 × 2026 |
| zzz-vivian.webp | 绝区零 | 薇薇安 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/154534/307b213b69532b3626dbb8a61623529b_7598113429987819535.png) | 710 × 1296 |
| hi3-seele-vollerei-121953.webp | 崩坏3 | 希儿 · 彼岸双生 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110720324532095.png) | 1196 × 1115 |
| wu-augusta.webp | 鸣潮 | 奥古斯塔 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/augusta-87a7dace.webp) | 1197 × 1198 |
| gi-skirk.webp | 原神 | 丝柯克 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_SkirkNew.png) | 1724 × 1022 |
| hsr-bronya.webp | 崩坏：星穹铁道 | 布洛妮娅 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1101.png) | 1938 × 1975 |
| zzz-caesar.webp | 绝区零 | 凯撒·金 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/125188/17762e78d1316369f91bf2b94741ab9b_7772689963138977051.png) | 871 × 1174 |
| hi3-seele-vollerei-164369.webp | 崩坏3 | 希儿 · 愈生佑翎 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/164369/6ce44c098faf450a1a90c9e5385f33b6_3575145984392072417.png) | 1110 × 1235 |
| wu-baizhi.webp | 鸣潮 | 白芷 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/baizhi-2b41f0fc.png) | 862 × 1168 |
| gi-sangonomiya-kokomi.webp | 原神 | 珊瑚宫心海 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Kokomi.png) | 1178 × 955 |
| hsr-jing-yuan.webp | 崩坏：星穹铁道 | 景元 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1204.png) | 2000 × 1779 |
| zzz-starlight-billy.webp | 绝区零 | 星徽·比利 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/163303/b67bce67675e8a8f96c76cadb4024deb_4719264521874028358.png) | 661 × 1296 |
| hi3-raiden-mei-162545.webp | 崩坏3 | 雷电芽衣 · 镇×偃月叩晓 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/162545/e4dddfa06947d74ecfce512e1426773a_2324099629195121235.png) | 1061 × 1400 |
| wu-bulante.webp | 鸣潮 | 布兰特 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/bulante-8e6be2f1.png) | 1092 × 1184 |
| gi-jean.webp | 原神 | 琴 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Qin.png) | 1157 × 1021 |
| hsr-yunli.webp | 崩坏：星穹铁道 | 云璃 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1221.png) | 2047 × 1945 |
| zzz-billy.webp | 绝区零 | 比利·奇德 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/102184/96e7d507f3aa3a6ccd9de17b97b1c062_6037497242185281511.png) | 750 × 1201 |
| hi3-rita-rossweisse-161269.webp | 崩坏3 | 丽塔 · 窈窕谍影 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/161269/7836aa5144ff4acbaa3c959d6ab2d302_6369645432287342113.png) | 1030 × 1215 |
| wu-buling.webp | 鸣潮 | 卜灵 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/buling-e6918eb2.webp) | 829 × 1122 |
| gi-mona.webp | 原神 | 莫娜 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Mona.png) | 1236 × 1021 |
| hsr-fu-xuan.webp | 崩坏：星穹铁道 | 符玄 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1208.png) | 2038 × 1921 |
| zzz-lycaon.webp | 绝区零 | 冯·莱卡恩 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/102520/abe371aa7c6c63bfbeaff9317bf0e92d_1538080361611033784.png) | 842 × 1140 |
| hi3-elysia-159544.webp | 崩坏3 | 爱莉希雅 · 嗨♪爱愿妖精♥ | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/159544/752d5dcca264210b45460e03b84d0c3f_6925195191551947415.png) | 1001 × 1096 |
| wu-chixia.webp | 鸣潮 | 炽霞 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/chixia-28168c84.png) | 485 × 954 |
| gi-fischl.webp | 原神 | 菲谢尔 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Fischl.png) | 943 × 968 |
| hsr-feixiao.webp | 崩坏：星穹铁道 | 飞霄 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1220.png) | 2004 × 1932 |
| zzz-soldier-11.webp | 绝区零 | 「11号」 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/102292/62ce86e1b3fd01dec5f855f68a59e34c_2287457318617214984.png) | 550 × 1199 |
| hi3-coralie-6626-planck-157808.webp | 崩坏3 | 科拉莉 · 逆命魔龙·降临！ | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/157808/03c2ba91f1621676bf496c34f74f74fb_5644302318217112115.png) | 1276 × 1233 |
| wu-daniya.webp | 鸣潮 | 达妮娅 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/daniya-75aaa333.webp) | 1061 × 1152 |
| gi-noelle.webp | 原神 | 诺艾尔 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Noel.png) | 924 × 826 |
| hsr-himeko.webp | 崩坏：星穹铁道 | 姬子 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1003.png) | 1769 × 1991 |
| zzz-grace-howard.webp | 绝区零 | 格莉丝·霍华德 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/113451/e30489408ee43cd0f2c089a9d0859143_5326911525680799868.png) | 433 × 1122 |
| hi3-erdo-s-helia-156246.webp | 崩坏3 | 赫丽娅 · 「位面武器·失序时空」 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/156246/d6de49fe8d1ed0346b958b02ec9628c6_5644358992117514250.png) | 1191 × 1378 |
| wu-danjin.webp | 鸣潮 | 丹瑾 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/danjin-14ee159e.png) | 532 × 976 |
| gi-eula.webp | 原神 | 优菈 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Eula.png) | 1443 × 1021 |
| hsr-himeko-nova.webp | 崩坏：星穹铁道 | 姬子•启行 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1510.png) | 2035 × 1817 |
| zzz-nekomata.webp | 绝区零 | 猫宫又奈 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/102427/2aaff92fc1ef7183af44bfaf83c436af_4830154317591375669.png) | 701 × 1113 |
| hi3-li-sushang-155179.webp | 崩坏3 | 李素裳 · 一客逍游 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/155179/45f877beb78097f1c250fbc32ebe708e_4035923657821199560.png) | 961 × 1332 |
| wu-dengdeng.webp | 鸣潮 | 灯灯 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/dengdeng-f1f523e0.png) | 786 × 1157 |
| gi-columbina.webp | 原神 | 哥伦比娅 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Columbina.png) | 2048 × 1022 |
| hsr-evernight.webp | 崩坏：星穹铁道 | 长夜月 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1413.png) | 2028 × 1999 |
| zzz-lucy.webp | 绝区零 | 露西 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/124268/dfc4ba20f7d676267870771b3a075b86_1240270000375654122.png) | 860 × 991 |
| hi3-kiana-kaslana-129530.webp | 崩坏3 | 琪亚娜 · 咚！炽愿吉星 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/129530/3214b6688c8d37e46c1a89bdedb41bc5_5378038709336678605.png) | 1099 × 1326 |
| wu-jiabeilina.webp | 鸣潮 | 嘉贝莉娜 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jiabeilina-a24019f6.webp) | 1061 × 1200 |
| gi-diluc.webp | 原神 | 迪卢克 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Diluc.png) | 1591 × 1022 |
| hsr-lingsha.webp | 崩坏：星穹铁道 | 灵砂 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1222.png) | 1886 × 1858 |
| zzz-hugie-hermond.webp | 绝区零 | 休琪 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/167500/3884568c04f3ce580ac341ca2f331db1_6611036811386450701.png) | 897 × 1194 |
| hi3-durandal-127323.webp | 崩坏3 | 幽兰黛尔 · 天光驰彻 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/127323/eb0c65ccaa098ff943011188fcbb300e_7173043221749998522.png) | 1113 × 1252 |
| wu-jingran.webp | 鸣潮 | 景燃 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jingran-d2d2acd8.webp) | 1169 × 1200 |
| gi-tartaglia.webp | 原神 | 达达利亚 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Tartaglia.png) | 1475 × 1022 |
| hsr-welt.webp | 崩坏：星穹铁道 | 瓦尔特 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1004.png) | 1863 × 2041 |
| zzz-cecilia-lorei.webp | 绝区零 | 塞西莉亚 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/167498/f79b19a5adbe6eabd236d345c0a10567_4398288703421714442.png) | 899 × 1342 |
| hi3-sparkle-126613.webp | 崩坏3 | 花火 · 诡戏千役「友情出演！」 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/126613/44f621cde5cf20f707dab87ff0e6023b_3848048741593460677.png) | 919 × 1233 |
| wu-kakaluo.webp | 鸣潮 | 卡卡罗 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/kakaluo-421cdd92.png) | 808 × 1057 |
| gi-qiqi.webp | 原神 | 七七 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Qiqi.png) | 1104 × 1024 |
| hsr-arlan.webp | 崩坏：星穹铁道 | 阿兰 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1008.png) | 1989 × 1966 |
| zzz-kafka.webp | 绝区零 | 卡芙卡 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/166519/92a4a70a4dae0c48090ef8f1043a1d81_4964999188503494047.png) | 1085 × 1329 |
| hi3-vita-125952.webp | 崩坏3 | 薇塔 · 孑遗千星 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/bh3/126475/b4e9d1d6aa4c26cd9995656b3f23dd60_522460948873693150.png) | 1129 × 1400 |
| wu-libeika.webp | 鸣潮 | 丽贝卡 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/libeika-516f7b31.webp) | 996 × 1187 |
| gi-albedo.webp | 原神 | 阿贝多 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Albedo.png) | 1378 × 1021 |
| hsr-asta.webp | 崩坏：星穹铁道 | 艾丝妲 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1009.png) | 1926 × 2014 |
| zzz-robin.webp | 绝区零 | 知更鸟 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/166521/f3a0663fd80b94c568c47969288f582f_572855537936271466.png) | 864 × 1280 |
| hi3-theresa-apocalypse-125989.webp | 崩坏3 | 德丽莎 · 天命难逃 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/125138/004823ff0ee7788a73e6a8b23b82a579_2543467643764148720.png) | 712 × 1126 |
| wu-lingyang.webp | 鸣潮 | 凌阳 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/lingyang-a4805032.png) | 657 × 877 |
| gi-arataki-itto.webp | 原神 | 荒泷一斗 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Itto.png) | 1218 × 990 |
| hsr-herta.webp | 崩坏：星穹铁道 | 黑塔 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1013.png) | 1980 × 1998 |
| zzz-sunbringer.webp | 绝区零 | 挽昼 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/167019/2610c60c1a72180954cd120384f2e65a_6094319729180406790.png) | 1291 × 1247 |
| hi3-songque-125988.webp | 崩坏3 | 松雀 · 瞒天乐游·曙影 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/124270/d0b7485b95327327914ab3cc87702815_2231427934551046711.png) | 1224 × 1400 |
| wu-linnai.webp | 鸣潮 | 琳奈 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/linnai-4c2ff73b.webp) | 989 × 1118 |
| gi-aloy.webp | 原神 | 埃洛伊 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Aloy.png) | 908 × 931 |
| hsr-saber.webp | 崩坏：星穹铁道 | Saber | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1014.png) | 2043 × 1506 |
| zzz-severian-lowell.webp | 绝区零 | 赛维里安·洛威尔 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/166039/3dfbe6a8d90dcd6934197d09b6ea2561_2045266010086700981.png) | 1063 × 1310 |
| hi3-lantern-125987.webp | 崩坏3 | 「灯」 · 破弃孤光·逐影 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/bh3/123889/e848524120cc1901733b4f1718803121_2626275005725555183.png) | 953 × 1257 |
| wu-luhesi.webp | 鸣潮 | 陆·赫斯 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/luhesi-74e96552.webp) | 1104 × 1139 |
| gi-kamisato-ayato.webp | 原神 | 神里绫人 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Ayato.png) | 1115 × 946 |
| hsr-archer.webp | 崩坏：星穹铁道 | Archer | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1015.png) | 2005 × 1668 |
| zzz-pheonix-reffaella.webp | 绝区零 | 菲欧妮·蕾法爱菈 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/166038/23435e847e5f215fc55135e1524550bb_584790302263727235.png) | 1079 × 1323 |
| hi3-thelema-nutriscu-125986.webp | 崩坏3 | 瑟莉姆 · 享乐狂宴·邀影 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/123024/0dc8841d25353547f47692d3f798eda1_5632409520458857597.png) | 998 × 1242 |
| wu-luokeke.webp | 鸣潮 | 洛可可 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/luokeke-1f77c64c.png) | 856 × 1176 |
| gi-tighnari.webp | 原神 | 提纳里 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Tighnari.png) | 986 × 962 |
| hsr-serval.webp | 崩坏：星穹铁道 | 希露瓦 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1103.png) | 2024 × 1605 |
| zzz-roxy-ifrita-pryce.webp | 绝区零 | 洛克茜·伊芙莉塔·普莱斯 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/165550/6843e72ba99ddfba626a69c6f4d3de43_6740355126540572379.png) | 638 × 1142 |
| hi3-senadina-122051.webp | 崩坏3 | 希娜狄雅 · 深空定锚·曙光 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/bh3/122051/46610457299150f087aeeaaac2da0143_3214894203194660641.png) | 746 × 1118 |
| wu-luosela.webp | 鸣潮 | 洛瑟菈 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/luosela-444b7e5d.webp) | 1095 × 1161 |
| gi-cyno.webp | 原神 | 赛诺 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Cyno.png) | 960 × 1000 |
| hsr-gepard.webp | 崩坏：星穹铁道 | 杰帕德 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1104.png) | 1947 × 2034 |
| zzz-claret-flint.webp | 绝区零 | 克拉蕾·弗林特 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/165587/cb362c936fca76f960df65c36e32771c_6168493696109617894.png) | 950 × 1355 |
| hi3-coralie-6626-planck-122052.webp | 崩坏3 | 科拉莉 · 女武神·重机 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/bh3/122540/f86ace66ab8fb2682a11ec935b51ef78_8190135685520615439.png) | 986 × 991 |
| wu-luxi.webp | 鸣潮 | 露西 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/luxi-71632400.webp) | 1200 × 1200 |
| gi-alhaitham.webp | 原神 | 艾尔海森 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Alhatham.png) | 1135 × 935 |
| hsr-natasha.webp | 崩坏：星穹铁道 | 娜塔莎 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1105.png) | 1489 × 2022 |
| zzz-sigrid-de-l-azur.webp | 绝区零 | 希格莉德·德拉叙尔 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/164868/386e0178e6a3b409238e8fbf3bd254bb_8771770448787674257.png) | 853 × 1189 |
| hi3-erdo-s-helia-122049.webp | 崩坏3 | 赫丽娅 · 女武神·巡矢 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/bh3/122539/3ae56ba163f94c4be4839ad7f05a9c83_4831044700843753755.png) | 973 × 1394 |
| wu-moning.webp | 鸣潮 | 莫宁 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/moning-b4fbd1f2.webp) | 1126 × 1199 |
| gi-dehya.webp | 原神 | 迪希雅 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Dehya.png) | 1456 × 1021 |
| hsr-pela.webp | 崩坏：星穹铁道 | 佩拉 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1106.png) | 2000 × 1847 |
| zzz-remielle-dan.webp | 绝区零 | 蕾米埃尔·丹 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/164847/1a2dfe704086cc87b9c9d508a1d44d17_4110615329073768030.png) | 1590 × 1130 |
| hi3-fu-hua-122000.webp | 崩坏3 | 符华 · 浮生·渡尘之羽 | [公开图片来源](https://act-webstatic.mihoyo.com/upload/contentweb/bh3/e95809413bc855cab05284e19a89008b_9079657728866957820.png) | 1129 × 1133 |
| wu-motefei.webp | 鸣潮 | 莫特斐 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/motefei-3c6d71a9.png) | 586 × 1037 |
| gi-baizhu.webp | 原神 | 白术 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Baizhuer.png) | 1342 × 1021 |
| hsr-clara.webp | 崩坏：星穹铁道 | 克拉拉 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1107.png) | 2018 × 1811 |
| zzz-norma-hollowell.webp | 绝区零 | 诺姆 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/163770/8c7b0b1be10ebbc0d52f24168ee15099_5629122643408550857.png) | 887 × 1288 |
| hi3-griseo-121999.webp | 崩坏3 | 格蕾修 · 天行·绘星之卷 | [公开图片来源](https://act-webstatic.mihoyo.com/upload/contentweb/bh3/5442092dd6d12b707321e40ac44a7d7a_6920800728374959636.png) | 995 × 1042 |
| wu-qianxiao.webp | 鸣潮 | 千咲 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/qianxiao-2d1286a8.webp) | 1194 × 1122 |
| gi-lyney.webp | 原神 | 林尼 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Liney.png) | 1538 × 969 |
| hsr-sampo.webp | 崩坏：星穹铁道 | 桑博 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1108.png) | 1914 × 2012 |
| zzz-velina-airgid.webp | 绝区零 | 维琳娜 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/163769/21331da124407dde2e08619f0d807709_8304900176529367903.png) | 1033 × 1290 |
| hi3-shigure-kira-121995.webp | 崩坏3 | 时雨绮罗 · 糖露星霜 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2023/05/29/ac3eac653887ce7e79eec791c1c83266_7686206706140142835.png) | 1198 × 1006 |
| wu-qingxiao.webp | 鸣潮 | 清宵 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/qingxiao-b3872f8b.webp) | 1200 × 1200 |
| gi-wriothesley.webp | 原神 | 莱欧斯利 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Wriothesley.png) | 1818 × 1021 |
| hsr-hook.webp | 崩坏：星穹铁道 | 虎克 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1109.png) | 2010 × 1528 |
| zzz-pyrois.webp | 绝区零 | 佩洛伊斯 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/163761/009b1f0dc3eb9eb39c7f9b5f735221c5_6036968651838802747.png) | 1218 × 1151 |
| hi3-misteln-schariac-121993.webp | 崩坏3 | 米丝忒琳 · 织羽梦旌 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2023/04/17/342f067c2500b8524dbcc6129f9eb655_4990728043775338732.png) | 1040 × 1151 |
| wu-qiushui.webp | 鸣潮 | 秋水 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/qiushui-4e5c0557.png) | 572 × 1049 |
| gi-navia.webp | 原神 | 娜维娅 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Navia.png) | 1275 × 1021 |
| hsr-lynx.webp | 崩坏：星穹铁道 | 玲可 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1110.png) | 2048 × 1804 |
| zzz-promeia.webp | 绝区零 | 普罗米娅 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/163311/c710047cf200730fa8450fdaa9bbaca4_6359513703477384361.png) | 741 × 1219 |
| hi3-prometheus-121994.webp | 崩坏3 | 普罗米修斯 · 终末协理0017 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2023/04/18/23f1ba619ae7b25c1a8689d7c733d205_3465708019512344628.png) | 737 × 964 |
| wu-rover1.webp | 鸣潮 | 漂泊者 · 男 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/rover1-262ecd38.png) | 500 × 1023 |
| gi-xianyun.webp | 原神 | 闲云 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Liuyun.png) | 1309 × 1021 |
| hsr-luka.webp | 崩坏：星穹铁道 | 卢卡 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1111.png) | 2032 × 1916 |
| zzz-cissia.webp | 绝区零 | 希希芙 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/162663/678e8474f9a3a07da9a5afe49424aa75_4616538931536744946.png) | 882 × 1214 |
| hi3-susannah-121992.webp | 崩坏3 | 苏莎娜 · 女武神·热砂 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2023/03/08/0ee890ca4d3632fce857211971b397d9_8521912283143850056.png) | 1198 × 985 |
| wu-rover2.webp | 鸣潮 | 漂泊者 · 女 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/rover2-70f2c27c.png) | 522 × 970 |
| gi-chiori.webp | 原神 | 千织 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Chiori.png) | 1314 × 1021 |
| hsr-topaz-numby.webp | 崩坏：星穹铁道 | 托帕&账账 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1112.png) | 2018 × 1887 |
| zzz-nangong-yu.webp | 绝区零 | 南宫羽 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/162652/af24710d9e7d31f33c7a12589bd14ba2_604255830637894303.png) | 777 × 1152 |
| hi3-ai-hyperion-121988.webp | 崩坏3 | 爱衣·休伯利安Λ · 时帆旅人 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2022/11/09/203a8b005841acc6aa37efa0f29af46c_3346198512960133525.png) | 858 × 1067 |
| wu-suisui.webp | 鸣潮 | 穗穗 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/suisui-6586a2d5.webp) | 1019 × 1166 |
| gi-sigewinne.webp | 原神 | 希格雯 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Sigewinne.png) | 1114 × 933 |
| hsr-qingque.webp | 崩坏：星穹铁道 | 青雀 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1201.png) | 1889 × 2015 |
| zzz-aria.webp | 绝区零 | 爱芮 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/161825/84a86590947aaaad6f0a0fe8c2dc7dfb_3952229246219934847.png) | 873 × 1201 |
| hi3-vill-v-121985.webp | 崩坏3 | 维尔薇 · 螺旋·愚戏之匣 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2022/07/12/d83c66e853175c2c3e6d58e5349810d3_9137394941569998592.png) | 811 × 1072 |
| wu-suoming.webp | 鸣潮 | 锁瞑 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/suoming-d109487f.webp) | 1180 × 1200 |
| gi-clorinde.webp | 原神 | 克洛琳德 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Clorinde.png) | 1469 × 1021 |
| hsr-tingyun.webp | 崩坏：星穹铁道 | 停云 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1202.png) | 1986 × 2009 |
| zzz-sunna.webp | 绝区零 | 千夏 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/161826/87b5d96f31dcf3ecbcacda5a01e15992_1007247042233979160.png) | 541 × 1211 |
| hi3-griseo-121984.webp | 崩坏3 | 格蕾修 · 繁星·绘世之卷 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2022/06/01/eae3b86db5d6e41bfaee153ccfdafbb6_5570669567200251151.png) | 754 × 1066 |
| wu-taoqi.webp | 鸣潮 | 桃祈 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/taoqi-43e9d5f9.png) | 787 × 979 |
| gi-emilie.webp | 原神 | 艾梅莉埃 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Emilie.png) | 1174 × 1002 |
| hsr-luocha.webp | 崩坏：星穹铁道 | 罗刹 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1203.png) | 2022 × 1632 |
| zzz-zhao.webp | 绝区零 | 照 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/160758/8b90f4ec335bba4b9322cc56acb0dd53_6349089187938925913.png) | 919 × 966 |
| hi3-aponia-121983.webp | 崩坏3 | 阿波尼亚 · 戒律·深罪之槛 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2022/04/20/6786af57f9ada26a0632c2c8781db381_6969158981347417018.png) | 1163 × 1011 |
| wu-weilinai.webp | 鸣潮 | 维里奈 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/weilinai-d356c53c.png) | 699 × 853 |
| gi-kinich.webp | 原神 | 基尼奇 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Kinich.png) | 1188 × 962 |
| hsr-sushang.webp | 崩坏：星穹铁道 | 素裳 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1206.png) | 2035 × 1973 |
| zzz-banyue.webp | 绝区零 | 般岳 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/160148/d591cee2dc3e0f55ceeb125a1eba9197_2465376805451815100.png) | 599 × 1185 |
| hi3-eden-121982.webp | 崩坏3 | 伊甸 · 黄金·璀耀之歌 | [公开图片来源](https://webstatic.mihoyo.com/upload/contentweb/2022/04/20/5e22c2ab33bf2bc9f4ba9de713c7b051_2316594872052500305.png) | 773 × 1021 |
| wu-xiakong.webp | 鸣潮 | 夏空 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/xiakong-a4fc0d07.webp) | 1183 × 1200 |
| gi-mualani.webp | 原神 | 玛拉妮 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Mualani.png) | 1355 × 1022 |
| hsr-yukong.webp | 崩坏：星穹铁道 | 驭空 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1207.png) | 2004 × 1925 |
| zzz-dialyn.webp | 绝区零 | 琉音 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/160147/db55d17d2579691f6869324d936c36cd_1253286722554701853.png) | 644 × 1158 |
| hi3-durandal-121979.webp | 崩坏3 | 幽兰黛尔 · 天元骑英 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20220126/2022012620543512858.png) | 1197 × 1049 |
| wu-xiangliyao.webp | 鸣潮 | 相里要 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/xiangliyao-046f2574.png) | 969 × 1146 |
| gi-xilonen.webp | 原神 | 希诺宁 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Xilonen.png) | 1424 × 989 |
| hsr-yanqing.webp | 崩坏：星穹铁道 | 彦卿 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1209.png) | 1985 × 2033 |
| zzz-yidhari.webp | 绝区零 | 伊德海莉 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/158997/312790c0e8e46c57b1017cb2dc1f4256_7313603203238124964.png) | 641 × 1159 |
| hi3-rita-rossweisse-121980.webp | 崩坏3 | 丽塔 · 缭乱星棘 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20220126/2022012620590151178.png) | 1195 × 1043 |
| wu-xigelika.webp | 鸣潮 | 西格莉卡 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/xigelika-b2752f6e.webp) | 1155 × 1130 |
| gi-chasca.webp | 原神 | 恰斯卡 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Chasca.png) | 1764 × 1020 |
| hsr-guinaifen.webp | 崩坏：星穹铁道 | 桂乃芬 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1210.png) | 2010 × 1871 |
| zzz-komano-manato.webp | 绝区零 | 狛野真斗 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/158996/2679e3fcafde73e483927972cf7d2ae1_8136552018718167046.png) | 757 × 1221 |
| hi3-carole-pepper-121977.webp | 崩坏3 | 卡萝尔 · 甜辣女孩 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20211103/2021110313045090808.png) | 636 × 1082 |
| wu-xin.webp | 鸣潮 | 心 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/xin-e43e31a9.webp) | 1011 × 1200 |
| gi-citlali.webp | 原神 | 茜特菈莉 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Citlali.png) | 1425 × 1021 |
| hsr-bailu.webp | 崩坏：星穹铁道 | 白露 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1211.png) | 2010 × 1575 |
| zzz-lucia.webp | 绝区零 | 卢西娅 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/158875/e90ee65a51825d15b050771b11266ed2_615253853939464282.png) | 654 × 1206 |
| hi3-natasha-cioara-121976.webp | 崩坏3 | 渡鸦 · 午夜苦艾 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20210920/2021092017174899418.png) | 1039 × 1045 |
| wu-yangyang-xuanling.webp | 鸣潮 | 秧秧·玄翎 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/yangyang_xuanling-5e3139cb.webp) | 1200 × 1200 |
| gi-yumemizuki-mizuki.webp | 原神 | 梦见月瑞希 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Mizuki.png) | 1068 × 831 |
| hsr-xueyi.webp | 崩坏：星穹铁道 | 雪衣 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1214.png) | 1998 × 1968 |
| zzz-orphie-magnusson-magus.webp | 绝区零 | 奥菲丝&「鬼火」 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/157719/96b8690cbc3c06a1787dbbc024235e92_8446765490480423264.png) | 695 × 1185 |
| hi3-fischl-121972.webp | 崩坏3 | 菲谢尔 · 断罪皇女！！ | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20210609/2021060912020779231.png) | 1198 × 1151 |
| wu-youhu.webp | 鸣潮 | 釉瑚 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/youhu-461bb244.png) | 687 × 1146 |
| gi-varesa.webp | 原神 | 瓦雷莎 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Varesa.png) | 1388 × 996 |
| hsr-hanya.webp | 崩坏：星穹铁道 | 寒鸦 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1215.png) | 2014 × 1630 |
| zzz-seed.webp | 绝区零 | 「席德」 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/157829/786878e538b5fd6b6f9ef7243b8a6723_3026433832217459302.png) | 1365 × 1300 |
| hi3-seele-vollerei-121971.webp | 崩坏3 | 希儿 · 魇夜星渊 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20210427/2021042712371951514.png) | 1149 × 1036 |
| wu-younuo.webp | 鸣潮 | 尤诺 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/younuo-e2816fcf.webp) | 1197 × 1146 |
| gi-escoffier.webp | 原神 | 爱可菲 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Escoffier.png) | 1317 × 1002 |
| hsr-huohuo.webp | 崩坏：星穹铁道 | 藿藿 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1217.png) | 2024 × 1790 |
| zzz-alice-thymefield.webp | 绝区零 | 爱丽丝·泰姆菲尔德 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/155981/a8237a45141a924a7fba8d74a91ac261_836331136693462261.png) | 639 × 1155 |
| hi3-bronya-zaychik-121970.webp | 崩坏3 | 布洛妮娅 · 迷城骇兔 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20210318/2021031819010959656.png) | 573 × 1133 |
| wu-yuanwu.webp | 鸣潮 | 渊武 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/yuanwu-c9460997.png) | 502 × 1062 |
| gi-ineffa.webp | 原神 | 伊涅芙 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Ineffa.png) | 1173 × 950 |
| hsr-jiaoqiu.webp | 崩坏：星穹铁道 | 椒丘 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1218.png) | 2040 × 1514 |
| zzz-ju-fufu.webp | 绝区零 | 橘福福 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/155659/c47d1280baedc3e06d648835355697da_5057013715001391411.png) | 737 × 1187 |
| hi3-durandal-121968.webp | 崩坏3 | 幽兰黛尔 · 不灭星锚 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20201113/2020111319441350814.png) | 1174 × 1126 |
| wu-zanni.webp | 鸣潮 | 赞妮 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/zanni-015cb01b.webp) | 1188 × 1194 |
| gi-lauma.webp | 原神 | 菈乌玛 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Lauma.png) | 1292 × 1020 |
| hsr-moze.webp | 崩坏：星穹铁道 | 貊泽 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1223.png) | 1536 × 1960 |
| zzz-pan-yinhu.webp | 绝区零 | 潘引壶 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/155425/a85c9e2d346f14b2d6467217c6e5a5c8_4573077921531238974.png) | 791 × 1122 |
| hi3-rozaliya-olenyeva-121967.webp | 崩坏3 | 萝莎莉娅 · 狂热蓝调Δ | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20200923/2020092316464066882.png) | 1159 × 1044 |
| wu-aimisi-splash.webp | 鸣潮 | 爱弥斯 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/aimisi-eb60fae0.webp) | 1276 × 1056 |
| gi-flins.webp | 原神 | 菲林斯 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Flins.png) | 1502 × 962 |
| hsr-fugue.webp | 崩坏：星穹铁道 | 忘归人 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1225.png) | 1917 × 2016 |
| zzz-hugo.webp | 绝区零 | 雨果 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/154609/615e0e4747ebb6850da580197afd808d_1117746455351627130.png) | 709 × 1205 |
| hi3-rita-rossweisse-121966.webp | 崩坏3 | 丽塔 · 失落迷迭 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20200825/2020082515115678783.png) | 1118 × 1028 |
| wu-anke-splash.webp | 鸣潮 | 安可 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/anke-c336246d.png) | 1182 × 962 |
| gi-nefer.webp | 原神 | 奈芙尔 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Nefer.png) | 1232 × 1018 |
| hsr-gallagher.webp | 崩坏：星穹铁道 | 加拉赫 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1301.png) | 2004 × 1900 |
| zzz-trigger.webp | 绝区零 | 「扳机」 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/129638/eb4fa741f6a0f0326fe38ae4e9251e2d_8201139830252731082.png) | 697 × 1187 |
| hi3-raiden-mei-121965.webp | 崩坏3 | 雷电芽衣 · 断罪影舞 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20200814/2020081416594170333.png) | 866 × 986 |
| wu-augusta-splash.webp | 鸣潮 | 奥古斯塔 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/augusta-08ddb40d.webp) | 1288 × 1057 |
| gi-durin.webp | 原神 | 杜林 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Durin.png) | 1557 × 934 |
| hsr-argenti.webp | 崩坏：星穹铁道 | 银枝 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1302.png) | 2021 × 1881 |
| zzz-pulchra.webp | 绝区零 | 波可娜·费雷尼 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/129600/b4c279b96ee9da7cd8d8cc1d4c953a23_2992369734889835697.png) | 722 × 1230 |
| hi3-theresa-apocalypse-121963.webp | 崩坏3 | 德丽莎 · 朔夜观星 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20200522/2020052215482977156.png) | 762 × 989 |
| wu-bulante-splash.webp | 鸣潮 | 布兰特 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/bulante-c31ca81d.png) | 1287 × 1079 |
| gi-zibai.webp | 原神 | 兹白 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Zibai.png) | 1923 × 1020 |
| hsr-dr-ratio.webp | 崩坏：星穹铁道 | 真理医生 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1305.png) | 1830 × 2043 |
| zzz-lighter.webp | 绝区零 | 莱特 | [公开图片来源](https://fastcdn.hoyoverse.com/content-v2/nap/126060/f47c1b283f33d8613af27ac949718128_6585648807276197340.png) | 788 × 1202 |
| hi3-durandal-121962.webp | 崩坏3 | 幽兰黛尔 · 辉骑士·月魄 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20200413/2020041314225263411.png) | 999 × 1084 |
| wu-camellya-splash.webp | 鸣潮 | 椿 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/camellya-ef2698c7.png) | 1300 × 1014 |
| gi-varka.webp | 原神 | 法尔伽 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Varka.png) | 1706 × 1019 |
| hsr-misha.webp | 崩坏：星穹铁道 | 米沙 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1312.png) | 1985 × 1801 |
| zzz-seth-lowell.webp | 绝区零 | 赛斯·洛威尔 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/124648/7e53d9ab9b00cc4a90be3e09b2385b1e_3818761755659347572.png) | 791 × 1229 |
| hi3-durandal-121961.webp | 崩坏3 | 幽兰黛尔 · 女武神·荣光 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20200304/2020030418573058495.png) | 946 × 1073 |
| wu-cantarella-splash.webp | 鸣潮 | 坎特蕾拉 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/cantarella-01b25be7.png) | 1275 × 1037 |
| gi-lohen.webp | 原神 | 洛恩 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Lohen.png) | 1470 × 1018 |
| hsr-jade.webp | 崩坏：星穹铁道 | 翡翠 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1314.png) | 1660 × 2026 |
| zzz-piper-wheel.webp | 绝区零 | 派派·韦尔 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/124186/a74a0121ab4ef5f83fe73abe72726593_1912542801582483386.png) | 549 × 1144 |
| hi3-yae-sakura-121932.webp | 崩坏3 | 八重樱 · 逆神巫女 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110710192986925.png) | 870 × 1115 |
| wu-changli-splash.webp | 鸣潮 | 长离 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/changli-72d264b6.png) | 1300 × 1015 |
| gi-linnea.webp | 原神 | 莉奈娅 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Linnea.png) | 1413 × 1019 |
| hsr-boothill.webp | 崩坏：星穹铁道 | 波提欧 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1315.png) | 2031 × 2043 |
| zzz-alexandrina-sebastiane.webp | 绝区零 | 亚历山德丽娜 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/113455/24f2740a52110a0491ae5bc49ecb23ba_8087994714063412551.png) | 876 × 1140 |
| hi3-yae-sakura-121933.webp | 崩坏3 | 八重樱 · 御神装·勿忘 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110710455953026.png) | 698 × 1115 |
| wu-daniya-splash.webp | 鸣潮 | 达妮娅 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/daniya-8c62b92b.webp) | 1290 × 1054 |
| gi-nicole.webp | 原神 | 尼可 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Nicole.png) | 1258 × 991 |
| hsr-rappa.webp | 崩坏：星穹铁道 | 乱破 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1317.png) | 1733 × 2021 |
| zzz-ben.webp | 绝区零 | 本·比格 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/102744/e81f1c2978debb5b7f6a33187572cc26_2980296654191626310.png) | 849 × 1123 |
| hi3-yae-sakura-121934.webp | 崩坏3 | 八重樱 · 真炎幸魂 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110711002179921.png) | 753 × 1115 |
| wu-feibi-splash.webp | 鸣潮 | 菲比 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/feibi-36352884.png) | 1234 × 1078 |
| gi-sandrone.webp | 原神 | 桑多涅 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_MarionetteNew.png) | 1193 × 885 |
| hsr-the-dahlia.webp | 崩坏：星穹铁道 | 大丽花 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1321.png) | 1996 × 1892 |
| zzz-anton.webp | 绝区零 | 安东·伊万诺夫 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/102743/ccc445fe52e84610e3e9343d34276899_850573608119805622.png) | 665 × 1137 |
| hi3-yae-sakura-121959.webp | 崩坏3 | 八重樱 · 夜隐重霞 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191129/2019112916165887996.png) | 886 × 1130 |
| wu-feixue-splash.webp | 鸣潮 | 绯雪 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/feixue-5efa315b.webp) | 1245 × 1063 |
| gi-mitya.webp | 原神 | 米提亚 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Mitya.png) | 1303 × 979 |
| hsr-aglaea.webp | 崩坏：星穹铁道 | 阿格莱雅 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1402.png) | 2046 × 1858 |
| zzz-koleda.webp | 绝区零 | 珂蕾妲·贝洛伯格 | [公开图片来源](https://fastcdn.mihoyo.com/content-v2/nap/102672/6e4c67af60cd634ce18433ba42527422_8401449692429522831.png) | 912 × 1059 |
| hi3-liliya-olenyeva-121951.webp | 崩坏3 | 莉莉娅 · 蓝莓特攻 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110720253181498.png) | 807 × 1151 |
| wu-fuluoluo-splash.webp | 鸣潮 | 弗洛洛 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/fuluoluo-232aa3a3.webp) | 1292 × 1053 |
| gi-vodyanitsa.webp | 原神 | 沃雅妮莎 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Vodyanitsa.png) | 1350 × 1018 |
| hsr-tribbie.webp | 崩坏：星穹铁道 | 缇宝 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1403.png) | 2038 × 1795 |
| hi3-seele-vollerei-121952.webp | 崩坏3 | 希儿 · 幻海梦蝶 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110720282034659.png) | 1198 × 1065 |
| wu-jiabeilina-splash.webp | 鸣潮 | 嘉贝莉娜 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jiabeilina-e1b21469.webp) | 1298 × 1038 |
| gi-vesna.webp | 原神 | 薇斯纳 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Vesna.png) | 1281 × 965 |
| hsr-mydei.webp | 崩坏：星穹铁道 | 万敌 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1404.png) | 2025 × 1659 |
| hi3-bronya-zaychik-121919.webp | 崩坏3 | 布洛妮娅 · 女武神·战车 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110611592963526.png) | 591 × 1047 |
| wu-jianxin-splash.webp | 鸣潮 | 鉴心 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jianxin-a9135a9f.png) | 1249 × 985 |
| gi-odette.webp | 原神 | 奥黛塔 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Odette.png) | 1234 × 1022 |
| hsr-anaxa.webp | 崩坏：星穹铁道 | 那刻夏 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1405.png) | 1932 × 2018 |
| hi3-bronya-zaychik-121920.webp | 崩坏3 | 布洛妮娅 · 驱动装·山吹 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110615202879042.png) | 592 × 1056 |
| wu-jingran-splash.webp | 鸣潮 | 景燃 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jingran-722a11a1.webp) | 1278 × 1080 |
| gi-aether.webp | 原神 | 旅行者 · 空 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_PlayerBoy.png) | 755 × 973 |
| hsr-cipher.webp | 崩坏：星穹铁道 | 赛飞儿 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1406.png) | 2040 × 1788 |
| hi3-bronya-zaychik-121921.webp | 崩坏3 | 布洛妮娅 · 雪地狙击 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110616424087641.png) | 594 × 1053 |
| wu-jinxi-splash.webp | 鸣潮 | 今汐 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jinxi-0e048c86.png) | 1300 × 1018 |
| gi-lumine.webp | 原神 | 旅行者 · 荧 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_PlayerGirl.png) | 898 × 977 |
| hsr-hyacine.webp | 崩坏：星穹铁道 | 风堇 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1409.png) | 2011 × 1758 |
| hi3-bronya-zaychik-121922.webp | 崩坏3 | 布洛妮娅 · 次元边界突破 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110617005079739.png) | 596 × 1050 |
| wu-jiyan-splash.webp | 鸣潮 | 忌炎 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/jiyan-89f00d83.png) | 1300 × 1018 |
| gi-lisa.webp | 原神 | 丽莎 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Lisa.png) | 847 × 896 |
| hsr-hysilens.webp | 崩坏：星穹铁道 | 海瑟音 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1410.png) | 2023 × 2027 |
| hi3-bronya-zaychik-121923.webp | 崩坏3 | 布洛妮娅 · 银狼的黎明 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110617082983155.png) | 594 × 1057 |
| wu-kakaluo-splash.webp | 鸣潮 | 卡卡罗 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/kakaluo-67231f79.png) | 1195 × 1018 |
| gi-barbara.webp | 原神 | 芭芭拉 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Barbara.png) | 917 × 885 |
| hsr-cerydra.webp | 崩坏：星穹铁道 | 刻律德菈 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1412.png) | 2000 × 2026 |
| hi3-bronya-zaychik-121924.webp | 崩坏3 | 布洛妮娅 · 异度黑核侵蚀 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110617141939459.png) | 911 × 1023 |
| wu-katixiya-splash.webp | 鸣潮 | 卡提希娅 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/katixiya-fa64ee5a.webp) | 1149 × 1050 |
| gi-kaeya.webp | 原神 | 凯亚 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Kaeya.png) | 1109 × 878 |
| hsr-dan-heng-permansor-terrae.webp | 崩坏：星穹铁道 | 丹恒•腾荒 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1414.png) | 2020 × 1722 |
| hi3-rozaliya-olenyeva-121950.webp | 崩坏3 | 萝莎莉娅 · 樱桃炸弹 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110720144014316.png) | 1168 × 1102 |
| wu-kelaita-splash.webp | 鸣潮 | 珂莱塔 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/kelaita-5e9e2c53.png) | 1300 × 1066 |
| gi-razor.webp | 原神 | 雷泽 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Razor.png) | 1033 × 899 |
| hsr-sparxie.webp | 崩坏：星穹铁道 | 火花 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1501.png) | 1750 × 2015 |
| hi3-rita-rossweisse-121947.webp | 崩坏3 | 丽塔 · 黯蔷薇 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110719441044377.png) | 1088 × 1024 |
| wu-libeika-splash.webp | 鸣潮 | 丽贝卡 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/libeika-fb7ac5ff.webp) | 1266 × 1009 |
| gi-amber.webp | 原神 | 安柏 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Ambor.png) | 1108 × 924 |
| hsr-yao-guang.webp | 崩坏：星穹铁道 | 爻光 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1502.png) | 2027 × 1768 |
| hi3-rita-rossweisse-121948.webp | 崩坏3 | 丽塔 · 苍骑士·月魂 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110719490699449.png) | 1092 × 1046 |
| wu-lingyang-splash.webp | 鸣潮 | 凌阳 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/lingyang-18e9cafb.png) | 1234 × 1000 |
| gi-xiangling.webp | 原神 | 香菱 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Xiangling.png) | 1204 × 728 |
| hsr-pearl.webp | 崩坏：星穹铁道 | 真珠 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1503.png) | 2022 × 1640 |
| hi3-rita-rossweisse-121949.webp | 崩坏3 | 丽塔 · 猎袭装·影铁 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110719534475417.png) | 1041 × 1026 |
| wu-linnai-splash.webp | 鸣潮 | 琳奈 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/linnai-468d7ecc.webp) | 1158 × 1068 |
| gi-beidou.webp | 原神 | 北斗 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Beidou.png) | 1186 × 1012 |
| hsr-ashveil.webp | 崩坏：星穹铁道 | 不死途 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1504.png) | 1975 × 2030 |
| hi3-fu-hua-121943.webp | 崩坏3 | 符华 · 女武神·迅羽 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110718433769437.png) | 732 × 1041 |
| wu-luhesi-splash.webp | 鸣潮 | 陆·赫斯 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/luhesi-a431aacb.webp) | 1249 × 1056 |
| gi-xingqiu.webp | 原神 | 行秋 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Xingqiu.png) | 786 × 923 |
| hsr-evanescia.webp | 崩坏：星穹铁道 | 绯英 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1505.png) | 1985 × 2032 |
| hi3-fu-hua-121944.webp | 崩坏3 | 符华 · 影骑士·月轮 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110718513831606.png) | 736 × 1041 |
| wu-luokeke-splash.webp | 鸣潮 | 洛可可 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/luokeke-1387eb0d.png) | 1300 × 1066 |
| gi-ningguang.webp | 原神 | 凝光 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Ningguang.png) | 1339 × 903 |
| hsr-mortenax-blade.webp | 崩坏：星穹铁道 | 千冶•刃 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1507.png) | 1703 × 2048 |
| hi3-fu-hua-121945.webp | 崩坏3 | 符华 · 炽翎 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110719081079376.png) | 899 × 1142 |
| wu-luosela-splash.webp | 鸣潮 | 洛瑟菈 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/luosela-a0360d78.webp) | 1266 × 1058 |
| gi-bennett.webp | 原神 | 班尼特 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Bennett.png) | 1200 × 964 |
| hsr-rin-tohsaka.webp | 崩坏：星穹铁道 | 远坂凛 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1508.png) | 2017 × 1993 |
| hi3-fu-hua-121946.webp | 崩坏3 | 符华 · 白夜执事 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110719170258061.png) | 733 × 1041 |
| wu-lupa-splash.webp | 鸣潮 | 露帕 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/lupa-1e612111.webp) | 1277 × 1060 |
| gi-chongyun.webp | 原神 | 重云 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Chongyun.png) | 1067 × 1005 |
| hsr-gilgamesh.webp | 崩坏：星穹铁道 | 吉尔伽美什 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1509.png) | 2040 × 1682 |
| hi3-kallen-kaslana-121940.webp | 崩坏3 | 卡莲 · 圣仪装·今样 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110718002160329.png) | 728 × 1022 |
| wu-luxi-splash.webp | 鸣潮 | 露西 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/luxi-46047f15.webp) | 1253 × 1058 |
| gi-diona.webp | 原神 | 迪奥娜 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Diona.png) | 1021 × 869 |
| hsr-aeon-aha.webp | 崩坏：星穹铁道 | 星神★阿哈 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/1511.png) | 2043 × 1728 |
| hi3-kallen-kaslana-121941.webp | 崩坏3 | 卡莲 · 第六夜想曲 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110718070566815.png) | 931 × 1094 |
| wu-moning-splash.webp | 鸣潮 | 莫宁 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/moning-dbe1c28d.webp) | 1266 × 1060 |
| gi-sucrose.webp | 原神 | 砂糖 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Sucrose.png) | 1154 × 972 |
| hsr-caelus-destruction.webp | 崩坏：星穹铁道 | 穹 · 毁灭 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8001.png) | 1863 × 1992 |
| hi3-kallen-kaslana-121942.webp | 崩坏3 | 卡莲 · 原罪猎人 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110718121375536.png) | 822 × 1026 |
| wu-qianxiao-splash.webp | 鸣潮 | 千咲 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/qianxiao-63525a92.webp) | 1161 × 1050 |
| gi-xinyan.webp | 原神 | 辛焱 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Xinyan.png) | 1354 × 1020 |
| hsr-stelle-destruction.webp | 崩坏：星穹铁道 | 星 · 毁灭 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8002.png) | 1863 × 1992 |
| hi3-theresa-apocalypse-121935.webp | 崩坏3 | 德丽莎 · 女武神·誓约 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110711560725909.png) | 1026 × 1139 |
| wu-qingxiao-splash.webp | 鸣潮 | 清宵 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/qingxiao-a6e4a1e7.webp) | 1292 × 1080 |
| gi-rosaria.webp | 原神 | 罗莎莉亚 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Rosaria.png) | 1001 × 903 |
| hsr-caelus-preservation.webp | 崩坏：星穹铁道 | 穹 · 存护 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8003.png) | 2011 × 1566 |
| hi3-theresa-apocalypse-121936.webp | 崩坏3 | 德丽莎 · 处刑装·紫苑 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110717340522592.png) | 1175 × 1139 |
| wu-qiuyuan-splash.webp | 鸣潮 | 仇远 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/qiuyuan-b66c827b.webp) | 1186 × 1042 |
| gi-yanfei.webp | 原神 | 烟绯 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Feiyan.png) | 1079 × 771 |
| hsr-stelle-preservation.webp | 崩坏：星穹铁道 | 星 · 存护 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8004.png) | 1871 × 1606 |
| hi3-theresa-apocalypse-121937.webp | 崩坏3 | 德丽莎 · 樱火轮舞 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110717420088649.png) | 1082 × 1139 |
| wu-shorekeeper-splash.webp | 鸣潮 | 守岸人 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/shorekeeper-36913543.png) | 1300 × 1018 |
| gi-thoma.webp | 原神 | 托马 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Tohma.png) | 1114 × 892 |
| hsr-caelus-harmony.webp | 崩坏：星穹铁道 | 穹 · 同谐 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8005.png) | 2015 × 1855 |
| hi3-theresa-apocalypse-121938.webp | 崩坏3 | 德丽莎 · 神恩颂歌 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110717494416288.png) | 1160 × 1140 |
| wu-suisui-splash.webp | 鸣潮 | 穗穗 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/suisui-1726abe8.webp) | 1264 × 1051 |
| gi-sayu.webp | 原神 | 早柚 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Sayu.png) | 1272 × 842 |
| hsr-stelle-harmony.webp | 崩坏：星穹铁道 | 星 · 同谐 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8006.png) | 2014 × 1851 |
| hi3-theresa-apocalypse-121939.webp | 崩坏3 | 德丽莎 · 月下初拥 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110717553176482.png) | 1174 × 1140 |
| wu-suoming-splash.webp | 鸣潮 | 锁瞑 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/suoming-f59d828d.webp) | 1216 × 1065 |
| gi-gorou.webp | 原神 | 五郎 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Gorou.png) | 953 × 900 |
| hsr-caelus-remembrance.webp | 崩坏：星穹铁道 | 穹 · 记忆 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8007.png) | 2017 × 1947 |
| hi3-murata-himeko-121926.webp | 崩坏3 | 姬子 · 战场疾风 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110619333278518.png) | 1155 × 1147 |
| wu-weilinai-splash.webp | 鸣潮 | 维里奈 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/weilinai-4a35ce55.png) | 1234 × 994 |
| gi-kujou-sara.webp | 原神 | 九条裟罗 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Sara.png) | 1019 × 862 |
| hsr-stelle-remembrance.webp | 崩坏：星穹铁道 | 星 · 记忆 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8008.png) | 2017 × 1946 |
| hi3-murata-himeko-121927.webp | 崩坏3 | 姬子 · 融核装·深红 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110619403319098.png) | 1156 × 1146 |
| wu-xiakong-splash.webp | 鸣潮 | 夏空 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/xiakong-dbbda672.webp) | 1250 × 1067 |
| gi-shikanoin-heizou.webp | 原神 | 鹿野院平藏 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Heizo.png) | 919 × 962 |
| hsr-caelus-elation.webp | 崩坏：星穹铁道 | 穹 · 欢愉 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8009.png) | 1987 × 2004 |
| hi3-murata-himeko-121928.webp | 崩坏3 | 姬子 · 女武神·凯旋 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110619463669498.png) | 1166 × 1147 |
| wu-xiangliyao-splash.webp | 鸣潮 | 相里要 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/xiangliyao-4985c5e0.png) | 1241 × 1018 |
| gi-kirara.webp | 原神 | 绮良良 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Momoka.png) | 1242 × 915 |
| hsr-stelle-elation.webp | 崩坏：星穹铁道 | 星 · 欢愉 | [公开图片来源](https://sr.yatta.moe/hsr/assets/UI/avatar/large/8010.png) | 1987 × 2005 |
| hi3-murata-himeko-121929.webp | 崩坏3 | 姬子 · 血色玫瑰 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110619515465629.png) | 1172 × 1147 |
| wu-xigelika-splash.webp | 鸣潮 | 西格莉卡 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/xigelika-22d477b2.webp) | 1271 × 1071 |
| gi-yun-jin.webp | 原神 | 云堇 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Yunjin.png) | 702 × 818 |
| hi3-murata-himeko-121930.webp | 崩坏3 | 姬子 · 极地战刃 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110619593181433.png) | 1198 × 1137 |
| wu-xin-splash.webp | 鸣潮 | 心 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/xin-3df11519.webp) | 1253 × 1067 |
| gi-kuki-shinobu.webp | 原神 | 久岐忍 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Shinobu.png) | 1084 × 967 |
| hi3-murata-himeko-121931.webp | 崩坏3 | 姬子 · 真红骑士·月蚀 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191106/2019110620134834216.png) | 1048 × 1100 |
| wu-yangyang-xuanling-splash.webp | 鸣潮 | 秧秧·玄翎 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/yangyang_xuanling-23ae3abe.webp) | 1264 × 1051 |
| gi-collei.webp | 原神 | 柯莱 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Collei.png) | 1011 × 941 |
| hi3-raiden-mei-121915.webp | 崩坏3 | 雷电芽衣 · 脉冲装·绯红 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191105/2019110519555696061.png) | 893 × 1029 |
| wu-yinlin-splash.webp | 鸣潮 | 吟霖 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/yinlin-b9baa4b4.png) | 1300 × 1018 |
| gi-dori.webp | 原神 | 多莉 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Dori.png) | 819 × 956 |
| hi3-raiden-mei-121916.webp | 崩坏3 | 雷电芽衣 · 影舞冲击 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191105/2019110520022316494.png) | 1198 × 1006 |
| wu-younuo-splash.webp | 鸣潮 | 尤诺 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/younuo-691764b5.webp) | 1292 × 1035 |
| gi-candace.webp | 原神 | 坎蒂丝 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Candace.png) | 1036 × 971 |
| hi3-raiden-mei-121917.webp | 崩坏3 | 雷电芽衣 · 女武神·强袭 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191105/2019110520132666311.png) | 999 × 1001 |
| wu-zanni-splash.webp | 鸣潮 | 赞妮 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/zanni-41ce156d.webp) | 1291 × 1047 |
| gi-layla.webp | 原神 | 莱依拉 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Layla.png) | 884 × 862 |
| hi3-raiden-mei-121918.webp | 崩坏3 | 雷电芽衣 · 雷电女王的鬼铠 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191105/2019110520342341679.png) | 952 × 1064 |
| wu-zhezhi-splash.webp | 鸣潮 | 折枝 · 幻境 | [公开图片来源](https://wutheringwaves.kurogames.com/static4.0/assets/zhezhi-179891f8.png) | 1255 × 1017 |
| gi-faruzan.webp | 原神 | 珐露珊 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Faruzan.png) | 930 × 874 |
| hi3-kiana-kaslana-121910.webp | 崩坏3 | 琪亚娜 · 领域装·白练 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191105/2019110516264715439.png) | 806 × 1045 |
| gi-yaoyao.webp | 原神 | 瑶瑶 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Yaoyao.png) | 661 × 765 |
| hi3-kiana-kaslana-121911.webp | 崩坏3 | 琪亚娜 · 女武神·游侠 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191105/2019110516392962046.png) | 804 × 1044 |
| gi-mika.webp | 原神 | 米卡 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Mika.png) | 777 × 909 |
| hi3-kiana-kaslana-121912.webp | 崩坏3 | 琪亚娜 · 圣女祈祷 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191105/2019110516544155323.png) | 1030 × 1045 |
| gi-kaveh.webp | 原神 | 卡维 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Kaveh.png) | 1012 × 1024 |
| hi3-kiana-kaslana-121913.webp | 崩坏3 | 琪亚娜 · 白骑士·月光 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191105/2019110517054540325.png) | 1167 × 1094 |
| gi-lynette.webp | 原神 | 琳妮特 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Linette.png) | 990 × 920 |
| hi3-fu-hua-121958.webp | 崩坏3 | 符华 · 雾都迅羽 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191111/2019111119135566744.png) | 754 × 1087 |
| gi-freminet.webp | 原神 | 菲米尼 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Freminet.png) | 1130 × 974 |
| hi3-theresa-apocalypse-121957.webp | 崩坏3 | 德丽莎 · 暮光骑士·月煌 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191111/2019111119054032524.png) | 1154 × 1120 |
| gi-charlotte.webp | 原神 | 夏洛蒂 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Charlotte.png) | 970 × 973 |
| hi3-bronya-zaychik-121956.webp | 崩坏3 | 布洛妮娅 · 彗星驱动 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191111/2019111118573437384.png) | 682 × 1047 |
| gi-chevreuse.webp | 原神 | 夏沃蕾 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Chevreuse.png) | 896 × 900 |
| hi3-raiden-mei-121955.webp | 崩坏3 | 雷电芽衣 · 破晓强袭 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191111/2019111118523073891.png) | 703 × 990 |
| gi-gaming.webp | 原神 | 嘉明 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Gaming.png) | 925 × 973 |
| hi3-kiana-kaslana-121954.webp | 崩坏3 | 琪亚娜 · 天穹游侠 | [公开图片来源](https://uploadstatic.mihoyo.com/contentweb/20191111/2019111118453043537.png) | 899 × 1139 |
| gi-sethos.webp | 原神 | 赛索斯 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Sethos.png) | 1194 × 973 |
| gi-kachina.webp | 原神 | 卡齐娜 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Kachina.png) | 1023 × 897 |
| gi-ororon.webp | 原神 | 欧洛伦 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Olorun.png) | 1197 × 966 |
| gi-lan-yan.webp | 原神 | 蓝砚 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Lanyan.png) | 1016 × 830 |
| gi-iansan.webp | 原神 | 伊安珊 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Iansan.png) | 1108 × 906 |
| gi-ifa.webp | 原神 | 伊法 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Ifa.png) | 1158 × 1022 |
| gi-dahlia.webp | 原神 | 塔利雅 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Dahlia.png) | 915 × 840 |
| gi-aino.webp | 原神 | 爱诺 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Aino.png) | 892 × 956 |
| gi-jahoda.webp | 原神 | 雅珂达 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Jahoda.png) | 1009 × 835 |
| gi-illuga.webp | 原神 | 叶洛亚 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Illuga.png) | 955 × 774 |
| gi-prune.webp | 原神 | 布伦妮 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Prune.png) | 913 × 828 |
| gi-valeriy.webp | 原神 | 瓦列里 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Valeriy.png) | 1135 × 963 |
| gi-alyosha.webp | 原神 | 阿罗夏 | [公开图片来源](https://gi.yatta.moe/assets/UI/UI_Gacha_AvatarImg_Alyosha.png) | 1046 × 951 |
| ak-1035.webp | 明日方舟 | 维什戴尔 | [公开图片来源](https://media.prts.wiki/7/70/立绘_维什戴尔_1.png) | 1111 × 1599 |
| ef-908e20.webp | 明日方舟：终末地 | 莱万汀 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/laevatain.d0ca2837.png) | 1800 × 1828 |
| ak-350.webp | 明日方舟 | 史尔特尔 | [公开图片来源](https://media.prts.wiki/0/0c/立绘_史尔特尔_1.png) | 1985 × 1656 |
| ef-81d2a4.webp | 明日方舟：终末地 | 洛茜 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/rossi.b7ae95b5.png) | 1728 × 1681 |
| ak-2023.webp | 明日方舟 | 令 | [公开图片来源](https://media.prts.wiki/d/df/立绘_令_1.png) | 1865 × 1778 |
| ef-1347f4.webp | 明日方舟：终末地 | 伊冯 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/yvonne.a74396e6.png) | 1444 × 1667 |
| ak-1028.webp | 明日方舟 | 缄默德克萨斯 | [公开图片来源](https://media.prts.wiki/6/65/立绘_缄默德克萨斯_1.png) | 1486 × 1998 |
| ef-sweetpie.webp | 明日方舟：终末地 | 小刻 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/sweetpie.0995df19.png) | 1652 × 1512 |
| ak-2015.webp | 明日方舟 | 夕 | [公开图片来源](https://media.prts.wiki/6/6a/立绘_夕_1.png) | 1819 × 1751 |
| ef-d611cc.webp | 明日方舟：终末地 | 汤汤 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/tangtang.2602b587.png) | 1603 × 1521 |
| ak-2025.webp | 明日方舟 | 黍 | [公开图片来源](https://media.prts.wiki/7/7e/立绘_黍_1.png) | 1134 × 1447 |
| ef-eb8bc3.webp | 明日方舟：终末地 | 庄方宜 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/zhuangfy.c6750f9c.png) | 1818 × 1774 |
| ak-1038.webp | 明日方舟 | 荒芜拉普兰德 | [公开图片来源](https://media.prts.wiki/9/99/立绘_荒芜拉普兰德_1.png) | 1661 × 1431 |
| ef-minghe.webp | 明日方舟：终末地 | 明河 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/minghe.117b2c1b.png) | 1810 × 1877 |
| ak-391.webp | 明日方舟 | 迷迭香 | [公开图片来源](https://media.prts.wiki/5/59/立绘_迷迭香_1.png) | 1790 × 1646 |
| ef-404e00.webp | 明日方舟：终末地 | 别礼 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/lastrite.4a02d8bb.png) | 1874 × 1802 |
| ak-113.webp | 明日方舟 | W | [公开图片来源](https://media.prts.wiki/4/44/立绘_W_1.png) | 769 × 1229 |
| ef-liino.webp | 明日方舟：终末地 | 梨诺 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/liino.f5676406.png) | 1751 × 1686 |
| ak-10.webp | 明日方舟 | 陈 | [公开图片来源](https://media.prts.wiki/b/bc/立绘_陈_1.png) | 539 × 998 |
| ef-f7853c.webp | 明日方舟：终末地 | 洁尔佩塔 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/gilberta.92aa17d4.png) | 1675 × 1612 |
| ak-172.webp | 明日方舟 | 银灰 | [公开图片来源](https://media.prts.wiki/0/03/立绘_银灰_1.png) | 983 × 1431 |
| ef-14d01d.webp | 明日方舟：终末地 | 骏卫 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/pogranichnik.6983f122.png) | 2051 × 1513 |
| ak-140.webp | 明日方舟 | 拉普兰德 | [公开图片来源](https://media.prts.wiki/7/75/立绘_拉普兰德_1.png) | 718 × 985 |
| ef-5ef91c.webp | 明日方舟：终末地 | 余烬 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/ember.9364370e.png) | 2190 × 1604 |
| ak-1012.webp | 明日方舟 | 浊心斯卡蒂 | [公开图片来源](https://media.prts.wiki/2/26/立绘_浊心斯卡蒂_1.png) | 1835 × 1936 |
| ef-jsspsi.webp | 明日方舟：终末地 | 祀 · 立绘 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/jsspsi.fea4b0c4.png) | 2143 × 2187 |
| ak-4087.webp | 明日方舟 | 伊内丝 | [公开图片来源](https://media.prts.wiki/0/07/立绘_伊内丝_1.png) | 1290 × 1962 |
| ef-camille.webp | 明日方舟：终末地 | 卡缪 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/camille.1e2e3447.png) | 2042 × 1829 |
| ak-1041.webp | 明日方舟 | 新约能天使 | [公开图片来源](https://media.prts.wiki/5/56/立绘_新约能天使_1.png) | 1186 × 1332 |
| ef-36a6e0.webp | 明日方舟：终末地 | 诀 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/lizhiyan.5e6e07c8.png) | 1760 × 1526 |
| ak-2014.webp | 明日方舟 | 年 | [公开图片来源](https://media.prts.wiki/c/c9/立绘_年_1.png) | 1939 × 1739 |
| ef-04449f.webp | 明日方舟：终末地 | 弭弗 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/mifu.d7f1f1f6.png) | 1431 × 1543 |
| ak-245.webp | 明日方舟 | 塑心 | [公开图片来源](https://media.prts.wiki/2/28/立绘_塑心_1.png) | 1088 × 1334 |
| ef-3dceb6.webp | 明日方舟：终末地 | 黎风 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/lifeng.7253579c.png) | 1802 × 1759 |
| ak-4133.webp | 明日方舟 | 逻各斯 | [公开图片来源](https://media.prts.wiki/b/b9/立绘_逻各斯_1.png) | 1139 × 1512 |
| ef-c95bff.webp | 明日方舟：终末地 | 艾维文娜 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/avywenna.3346feee.png) | 1504 × 1538 |
| ak-1023.webp | 明日方舟 | 归溟幽灵鲨 | [公开图片来源](https://media.prts.wiki/f/fc/立绘_归溟幽灵鲨_1.png) | 1627 × 1632 |
| ef-2850b4.webp | 明日方舟：终末地 | 弧光 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/arclight.e46ed671.png) | 1782 × 1405 |
| ak-1020.webp | 明日方舟 | 焰影苇草 | [公开图片来源](https://media.prts.wiki/7/7c/立绘_焰影苇草_1.png) | 1652 × 2014 |
| ef-6571c3.webp | 明日方舟：终末地 | 昼雪 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/snowshine.1f6d3a0e.png) | 1402 × 1454 |
| ak-437.webp | 明日方舟 | 水月 | [公开图片来源](https://media.prts.wiki/c/c9/立绘_水月_1.png) | 872 × 1794 |
| ef-typhoea.webp | 明日方舟：终末地 | 提弗洛斯 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/typhoea.eaa4641f.png) | 1836 × 1766 |
| ak-4055.webp | 明日方舟 | 鸿雪 | [公开图片来源](https://media.prts.wiki/5/54/立绘_鸿雪_1.png) | 1633 × 2020 |
| ef-mimino.webp | 明日方舟：终末地 | 米米诺 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/mimino.e1a1685e.png) | 1852 × 1589 |
| ak-377.webp | 明日方舟 | 澄闪 | [公开图片来源](https://media.prts.wiki/4/46/立绘_澄闪_1.png) | 831 × 1804 |
| ef-purrche.webp | 明日方舟：终末地 | 噗切娜 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/purrche.067adfec.png) | 1700 × 1629 |
| ak-180.webp | 明日方舟 | 艾雅法拉 | [公开图片来源](https://media.prts.wiki/c/c0/立绘_艾雅法拉_1.png) | 531 × 969 |
| ef-8b32fa.webp | 明日方舟：终末地 | 阿列什 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/alesh.bfe6a583.png) | 1724 × 1525 |
| ak-4064.webp | 明日方舟 | 玛恩纳 | [公开图片来源](https://media.prts.wiki/6/66/立绘_玛恩纳_1.png) | 823 × 2030 |
| ef-043f60.webp | 明日方舟：终末地 | 大潘 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/dapan.8a1d195a.png) | 1568 × 1951 |
| ak-479.webp | 明日方舟 | 琴柳 | [公开图片来源](https://media.prts.wiki/3/3c/立绘_琴柳_1.png) | 1546 × 1611 |
| ef-6719e9.webp | 明日方舟：终末地 | 狼卫 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/wulfgard.53a6686b.png) | 1815 × 1663 |
| ak-1014.webp | 明日方舟 | 耀骑士临光 | [公开图片来源](https://media.prts.wiki/9/91/立绘_耀骑士临光_1.png) | 1982 × 1869 |
| ef-9ebfc3.webp | 明日方舟：终末地 | 赛希 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/xaihi.43d608d9.png) | 1758 × 1661 |
| ak-1013.webp | 明日方舟 | 假日威龙陈 | [公开图片来源](https://media.prts.wiki/b/b9/立绘_假日威龙陈_1.png) | 1167 × 1758 |
| ef-d8b852.webp | 明日方舟：终末地 | 秋栗 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/akekuri.751608ae.png) | 1259 × 1359 |
| ak-1052.webp | 明日方舟 | 凯尔希·思衡托 | [公开图片来源](https://media.prts.wiki/d/d9/立绘_凯尔希·思衡托_1.png) | 2167 × 2239 |
| ef-c2b650.webp | 明日方舟：终末地 | 安塔尔 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/antal.5a3548af.png) | 1010 × 1357 |
| ak-249.webp | 明日方舟 | 缪尔赛思 | [公开图片来源](https://media.prts.wiki/2/24/立绘_缪尔赛思_1.png) | 1068 × 2010 |
| ef-66d9cc.webp | 明日方舟：终末地 | 卡契尔 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/catcher.d4e72ab0.png) | 853 × 1437 |
| ak-134.webp | 明日方舟 | 伊芙利特 | [公开图片来源](https://media.prts.wiki/5/53/立绘_伊芙利特_1.png) | 762 × 1005 |
| ef-9d75af.webp | 明日方舟：终末地 | 埃特拉 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/estella.0c009bcd.png) | 1100 × 1496 |
| ak-222.webp | 明日方舟 | 风笛 | [公开图片来源](https://media.prts.wiki/5/5e/立绘_风笛_1.png) | 942 × 2038 |
| ef-39c851.webp | 明日方舟：终末地 | 萤石 | [公开图片来源](https://web.hycdn.cn/endfield/official-v4/_next/static/media/fluorite.cf452cf1.png) | 1155 × 1263 |
| ak-311.webp | 明日方舟 | 泥岩 | [公开图片来源](https://media.prts.wiki/8/80/立绘_泥岩_1.png) | 458 × 903 |
| ak-136.webp | 明日方舟 | 星熊 | [公开图片来源](https://media.prts.wiki/d/d4/立绘_星熊_1.png) | 874 × 1305 |
| ak-4193.webp | 明日方舟 | 蕾缪安 | [公开图片来源](https://media.prts.wiki/7/76/立绘_蕾缪安_1.png) | 779 × 1187 |
| ak-4088.webp | 明日方舟 | 赫德雷 | [公开图片来源](https://media.prts.wiki/5/51/立绘_赫德雷_1.png) | 1896 × 1960 |
| ak-264.webp | 明日方舟 | 山 | [公开图片来源](https://media.prts.wiki/7/74/立绘_山_1.png) | 591 × 969 |
| ak-17.webp | 明日方舟 | 煌 | [公开图片来源](https://media.prts.wiki/3/38/立绘_煌_1.png) | 1114 × 1440 |
| ak-1024.webp | 明日方舟 | 濯尘芙蓉 | [公开图片来源](https://media.prts.wiki/d/dc/立绘_濯尘芙蓉_1.png) | 1253 × 1540 |
| ak-300.webp | 明日方舟 | 菲亚梅塔 | [公开图片来源](https://media.prts.wiki/9/9c/立绘_菲亚梅塔_1.png) | 1345 × 1853 |
| ak-1016.webp | 明日方舟 | 纯烬艾雅法拉 | [公开图片来源](https://media.prts.wiki/5/50/立绘_纯烬艾雅法拉_1.png) | 1569 × 1991 |
| ak-1026.webp | 明日方舟 | 百炼嘉维尔 | [公开图片来源](https://media.prts.wiki/d/d8/立绘_百炼嘉维尔_1.png) | 1218 × 1986 |
| ak-4098.webp | 明日方舟 | 薇薇安娜 | [公开图片来源](https://media.prts.wiki/6/60/立绘_薇薇安娜_1.png) | 1377 × 1715 |
| ak-143.webp | 明日方舟 | 幽灵鲨 | [公开图片来源](https://media.prts.wiki/5/50/立绘_幽灵鲨_1.png) | 799 × 962 |
| ak-129.webp | 明日方舟 | 蓝毒 | [公开图片来源](https://media.prts.wiki/6/66/立绘_蓝毒_1.png) | 439 × 958 |
| ak-400.webp | 明日方舟 | 温蒂 | [公开图片来源](https://media.prts.wiki/2/26/立绘_温蒂_1.png) | 912 × 890 |
| ak-378.webp | 明日方舟 | 石棉 | [公开图片来源](https://media.prts.wiki/4/43/立绘_石棉_1.png) | 704 × 949 |
| ak-101.webp | 明日方舟 | 空 | [公开图片来源](https://media.prts.wiki/f/f0/立绘_空_1.png) | 749 × 1014 |
| ak-4228.webp | 明日方舟 | 可露希尔 | [公开图片来源](https://media.prts.wiki/7/7e/立绘_可露希尔_1.png) | 907 × 1428 |
| ak-225.webp | 明日方舟 | 阿 | [公开图片来源](https://media.prts.wiki/6/67/立绘_阿_1.png) | 367 × 980 |
| ak-291.webp | 明日方舟 | 安洁莉娜 | [公开图片来源](https://media.prts.wiki/f/fe/立绘_安洁莉娜_1.png) | 616 × 1007 |
| ak-1015.webp | 明日方舟 | 予愿安洁莉娜 | [公开图片来源](https://media.prts.wiki/d/db/立绘_予愿安洁莉娜_1.png) | 1119 × 1410 |
| ak-4229.webp | 明日方舟 | 谬因 | [公开图片来源](https://media.prts.wiki/c/c7/立绘_谬因_1.png) | 812 × 1293 |
| ak-332.webp | 明日方舟 | 空弦 | [公开图片来源](https://media.prts.wiki/d/da/立绘_空弦_1.png) | 768 × 970 |
| ak-4132.webp | 明日方舟 | 阿斯卡纶 | [公开图片来源](https://media.prts.wiki/c/cc/立绘_阿斯卡纶_1.png) | 1395 × 1362 |
| ak-456.webp | 明日方舟 | 灰烬 | [公开图片来源](https://media.prts.wiki/3/37/立绘_灰烬_1.png) | 688 × 1778 |
| ak-1047.webp | 明日方舟 | 溯光星源 | [公开图片来源](https://media.prts.wiki/a/a0/立绘_溯光星源_1.png) | 1134 × 1356 |
| ak-4037.webp | 明日方舟 | 贝洛内 | [公开图片来源](https://media.prts.wiki/5/52/立绘_贝洛内_1.png) | 881 × 1578 |
| ak-1040.webp | 明日方舟 | 烛煌 | [公开图片来源](https://media.prts.wiki/9/96/立绘_烛煌_1.png) | 1167 × 1482 |
| ak-423.webp | 明日方舟 | 瑕光 | [公开图片来源](https://media.prts.wiki/c/ce/立绘_瑕光_1.png) | 1217 × 1203 |
| ak-426.webp | 明日方舟 | 卡涅利安 | [公开图片来源](https://media.prts.wiki/d/d0/立绘_卡涅利安_1.png) | 587 × 1940 |
| ak-2013.webp | 明日方舟 | 刻俄柏 | [公开图片来源](https://media.prts.wiki/3/3d/立绘_刻俄柏_1.png) | 877 × 1006 |
| ak-1050.webp | 明日方舟 | 赤刃明霄陈 | [公开图片来源](https://media.prts.wiki/9/96/立绘_赤刃明霄陈_1.png) | 976 × 1343 |
| ak-2024.webp | 明日方舟 | 重岳 | [公开图片来源](https://media.prts.wiki/0/04/立绘_重岳_1.png) | 1195 × 2019 |
| ak-4134.webp | 明日方舟 | 魔王 | [公开图片来源](https://media.prts.wiki/a/a8/立绘_魔王_1.png) | 749 × 1487 |
| ak-4231.webp | 明日方舟 | 克莱门莎 | [公开图片来源](https://media.prts.wiki/7/7b/立绘_克莱门莎_1.png) | 894 × 1473 |
| ak-1502.webp | 明日方舟 | 弑君者 | [公开图片来源](https://media.prts.wiki/6/69/立绘_弑君者_1.png) | 877 × 1296 |
| ak-4116.webp | 明日方舟 | 锏 | [公开图片来源](https://media.prts.wiki/5/58/立绘_锏_1.png) | 697 × 1499 |
| ak-4048.webp | 明日方舟 | 多萝西 | [公开图片来源](https://media.prts.wiki/7/7b/立绘_多萝西_1.png) | 1393 × 2008 |
| ak-4046.webp | 明日方舟 | 黑键 | [公开图片来源](https://media.prts.wiki/8/88/立绘_黑键_1.png) | 1607 × 2025 |
| ak-4123.webp | 明日方舟 | 艾拉 | [公开图片来源](https://media.prts.wiki/6/61/立绘_艾拉_1.png) | 622 × 1315 |
| ak-4010.webp | 明日方舟 | 隐德来希 | [公开图片来源](https://media.prts.wiki/2/2d/立绘_隐德来希_1.png) | 1366 × 1725 |
| ak-416.webp | 明日方舟 | 森蚺 | [公开图片来源](https://media.prts.wiki/f/f8/立绘_森蚺_1.png) | 1529 × 1940 |
| ak-1032.webp | 明日方舟 | 圣约送葬人 | [公开图片来源](https://media.prts.wiki/7/71/立绘_圣约送葬人_1.png) | 787 × 999 |
| ak-430.webp | 明日方舟 | 远牙 | [公开图片来源](https://media.prts.wiki/d/d6/立绘_远牙_1.png) | 1044 × 1579 |
| ak-420.webp | 明日方舟 | 焰尾 | [公开图片来源](https://media.prts.wiki/3/3b/立绘_焰尾_1.png) | 610 × 888 |
| ak-474.webp | 明日方舟 | 歌蕾蒂娅 | [公开图片来源](https://media.prts.wiki/8/84/立绘_歌蕾蒂娅_1.png) | 1465 × 1981 |
| ak-206.webp | 明日方舟 | 灵知 | [公开图片来源](https://media.prts.wiki/4/4b/立绘_灵知_1.png) | 1154 × 1955 |
| ak-4202.webp | 明日方舟 | 遥 | [公开图片来源](https://media.prts.wiki/a/a0/立绘_遥_1.png) | 932 × 1335 |
| ak-188.webp | 明日方舟 | 赫拉格 | [公开图片来源](https://media.prts.wiki/4/48/立绘_赫拉格_1.png) | 856 × 1490 |
| ak-4027.webp | 明日方舟 | 霍尔海雅 | [公开图片来源](https://media.prts.wiki/4/4f/立绘_霍尔海雅_1.png) | 1364 × 2030 |
| ak-4039.webp | 明日方舟 | 号角 | [公开图片来源](https://media.prts.wiki/4/49/立绘_号角_1.png) | 1222 × 1718 |
| ak-1044.webp | 明日方舟 | 斩业星熊 | [公开图片来源](https://media.prts.wiki/c/c4/立绘_斩业星熊_1.png) | 1319 × 1582 |
| ak-4009.webp | 明日方舟 | 艾丽妮 | [公开图片来源](https://media.prts.wiki/5/55/立绘_艾丽妮_1.png) | 1136 × 1912 |
| ak-1034.webp | 明日方舟 | 涤火杰西卡 | [公开图片来源](https://media.prts.wiki/3/3b/立绘_涤火杰西卡_1.png) | 982 × 1986 |
| ak-1029.webp | 明日方舟 | 麒麟R夜刀 | [公开图片来源](https://media.prts.wiki/f/f4/立绘_麒麟R夜刀_1.png) | 1315 × 2008 |
| ak-322.webp | 明日方舟 | 老鲤 | [公开图片来源](https://media.prts.wiki/5/57/立绘_老鲤_1.png) | 1206 × 1794 |
| ak-1043.webp | 明日方舟 | 司霆惊蛰 | [公开图片来源](https://media.prts.wiki/9/9c/立绘_司霆惊蛰_1.png) | 828 × 1346 |
| ak-4011.webp | 明日方舟 | 止颂 | [公开图片来源](https://media.prts.wiki/a/ad/立绘_止颂_1.png) | 734 × 1402 |
| ak-4080.webp | 明日方舟 | 林 | [公开图片来源](https://media.prts.wiki/c/c9/立绘_林_1.png) | 1527 × 1953 |
| ak-4042.webp | 明日方舟 | 流明 | [公开图片来源](https://media.prts.wiki/9/96/立绘_流明_1.png) | 1058 × 1921 |
| ak-248.webp | 明日方舟 | 麦哲伦 | [公开图片来源](https://media.prts.wiki/9/93/立绘_麦哲伦_1.png) | 464 × 1009 |
| ak-4217.webp | 明日方舟 | 结城理 | [公开图片来源](https://media.prts.wiki/b/bd/立绘_结城理_1.png) | 455 × 1485 |
| ak-4204.webp | 明日方舟 | 真言 | [公开图片来源](https://media.prts.wiki/e/ef/立绘_真言_1.png) | 1002 × 1487 |
| ak-4141.webp | 明日方舟 | 玛露西尔 | [公开图片来源](https://media.prts.wiki/c/c0/立绘_玛露西尔_1.png) | 756 × 1254 |
| ak-4230.webp | 明日方舟 | 机械师 | [公开图片来源](https://media.prts.wiki/e/e3/立绘_机械师_1.png) | 891 × 1240 |
| ak-4179.webp | 明日方舟 | Mon3tr | [公开图片来源](https://media.prts.wiki/d/d7/立绘_Mon3tr_1.png) | 1125 × 1273 |
| ak-4152.webp | 明日方舟 | 莫菲丝 | [公开图片来源](https://media.prts.wiki/0/0b/立绘_莫菲丝_1.png) | 1023 × 1039 |
| ak-213.webp | 明日方舟 | 莫斯提马 | [公开图片来源](https://media.prts.wiki/c/cd/立绘_莫斯提马_1.png) | 654 × 955 |
| ak-4138.webp | 明日方舟 | 娜仁图亚 | [公开图片来源](https://media.prts.wiki/9/95/立绘_娜仁图亚_1.png) | 1103 × 1416 |
| ak-4212.webp | 明日方舟 | 娜斯提 | [公开图片来源](https://media.prts.wiki/8/8e/立绘_娜斯提_1.png) | 854 × 1453 |
| ak-450.webp | 明日方舟 | 死芒 | [公开图片来源](https://media.prts.wiki/8/8e/立绘_死芒_1.png) | 1746 × 1860 |
| ak-179.webp | 明日方舟 | 夜莺 | [公开图片来源](https://media.prts.wiki/6/6f/立绘_夜莺_1.png) | 733 × 1017 |
| ak-4146.webp | 明日方舟 | 妮芙 | [公开图片来源](https://media.prts.wiki/d/de/立绘_妮芙_1.png) | 1299 × 1311 |
| ak-485.webp | 明日方舟 | 帕拉斯 | [公开图片来源](https://media.prts.wiki/e/ef/立绘_帕拉斯_1.png) | 1712 × 1818 |
| ak-472.webp | 明日方舟 | 异客 | [公开图片来源](https://media.prts.wiki/1/16/立绘_异客_1.png) | 1480 × 1978 |
| ak-4065.webp | 明日方舟 | 斥罪 | [公开图片来源](https://media.prts.wiki/7/79/立绘_斥罪_1.png) | 1269 × 1967 |
| ak-4058.webp | 明日方舟 | 佩佩 | [公开图片来源](https://media.prts.wiki/7/72/立绘_佩佩_1.png) | 1015 × 1345 |
| ak-250.webp | 明日方舟 | 傀影 | [公开图片来源](https://media.prts.wiki/3/32/立绘_傀影_1.png) | 1503 × 1977 |
| ak-1046.webp | 明日方舟 | 圣聆初雪 | [公开图片来源](https://media.prts.wiki/2/20/立绘_圣聆初雪_1.png) | 1272 × 1379 |
| ak-4082.webp | 明日方舟 | 仇白 | [公开图片来源](https://media.prts.wiki/6/60/立绘_仇白_1.png) | 1393 × 2020 |
| ak-4195.webp | 明日方舟 | 电弧 | [公开图片来源](https://media.prts.wiki/5/5c/立绘_电弧_1.png) | 658 × 1114 |
| ak-4117.webp | 明日方舟 | 莱伊 | [公开图片来源](https://media.prts.wiki/6/6c/立绘_莱伊_1.png) | 771 × 1462 |
| ak-362.webp | 明日方舟 | 嵯峨 | [公开图片来源](https://media.prts.wiki/4/40/立绘_嵯峨_1.png) | 1790 × 1573 |
| ak-4194.webp | 明日方舟 | 信仰搅拌机 | [公开图片来源](https://media.prts.wiki/0/06/立绘_信仰搅拌机_1.png) | 1664 × 1671 |
| ak-202.webp | 明日方舟 | 塞雷娅 | [公开图片来源](https://media.prts.wiki/4/4e/立绘_塞雷娅_1.png) | 603 × 1009 |
| ak-340.webp | 明日方舟 | 黑 | [公开图片来源](https://media.prts.wiki/7/7b/立绘_黑_1.png) | 545 × 999 |
| ak-147.webp | 明日方舟 | 闪灵 | [公开图片来源](https://media.prts.wiki/e/e9/立绘_闪灵_1.png) | 420 × 966 |
| ak-112.webp | 明日方舟 | 推进之王 | [公开图片来源](https://media.prts.wiki/6/6f/立绘_推进之王_1.png) | 499 × 974 |
| ak-1031.webp | 明日方舟 | 淬羽赫默 | [公开图片来源](https://media.prts.wiki/b/b4/立绘_淬羽赫默_1.png) | 1625 × 2018 |
| ak-1045.webp | 明日方舟 | 凛御银灰 | [公开图片来源](https://media.prts.wiki/b/bb/立绘_凛御银灰_1.png) | 1414 × 1532 |
| ak-4072.webp | 明日方舟 | 白铁 | [公开图片来源](https://media.prts.wiki/2/28/立绘_白铁_1.png) | 1348 × 2026 |
| ak-358.webp | 明日方舟 | 铃兰 | [公开图片来源](https://media.prts.wiki/f/f5/立绘_铃兰_1.png) | 787 × 880 |
| ak-1033.webp | 明日方舟 | 琳琅诗怀雅 | [公开图片来源](https://media.prts.wiki/a/a1/立绘_琳琅诗怀雅_1.png) | 1655 × 1964 |
| ak-4247.webp | 明日方舟 | 塔露拉 | [公开图片来源](https://media.prts.wiki/b/b6/立绘_塔露拉_1.png) | 1392 × 1388 |
| ak-293.webp | 明日方舟 | 棘刺 | [公开图片来源](https://media.prts.wiki/e/e2/立绘_棘刺_1.png) | 1285 × 1936 |
| ak-1039.webp | 明日方舟 | 引星棘刺 | [公开图片来源](https://media.prts.wiki/c/c1/立绘_引星棘刺_1.png) | 789 × 1304 |
| ak-4235.webp | 明日方舟 | 珊比 | [公开图片来源](https://media.prts.wiki/4/46/立绘_珊比_1.png) | 976 × 1111 |
| ak-4056.webp | 明日方舟 | 缇缇 | [公开图片来源](https://media.prts.wiki/c/ca/立绘_缇缇_1.png) | 986 × 1460 |
| ak-4182.webp | 明日方舟 | 丰川祥子 | [公开图片来源](https://media.prts.wiki/a/aa/立绘_丰川祥子_1.png) | 511 × 1140 |
| ak-1042.webp | 明日方舟 | 酒神 | [公开图片来源](https://media.prts.wiki/2/23/立绘_酒神_1.png) | 1206 × 1567 |
| ak-2012.webp | 明日方舟 | 提丰 | [公开图片来源](https://media.prts.wiki/8/8e/立绘_提丰_1.png) | 2048 × 2048 |
| ak-4145.webp | 明日方舟 | 乌尔比安 | [公开图片来源](https://media.prts.wiki/1/11/立绘_乌尔比安_1.png) | 1292 × 1547 |
| ak-427.webp | 明日方舟 | 伺夜 | [公开图片来源](https://media.prts.wiki/f/f1/立绘_伺夜_1.png) | 1471 × 2000 |
| ak-1019.webp | 明日方舟 | 维娜·维多利亚 | [公开图片来源](https://media.prts.wiki/4/4c/立绘_维娜·维多利亚_1.png) | 1225 × 1485 |
| ak-1048.webp | 明日方舟 | 焰狐龙梓兰 | [公开图片来源](https://media.prts.wiki/0/09/立绘_焰狐龙梓兰_1.png) | 1741 × 1571 |
| ak-4026.webp | 明日方舟 | 忍冬 | [公开图片来源](https://media.prts.wiki/c/ca/立绘_忍冬_1.png) | 787 × 1339 |
| ak-2027.webp | 明日方舟 | 望 | [公开图片来源](https://media.prts.wiki/7/7c/立绘_望_1.png) | 1142 × 1460 |
| ak-2026.webp | 明日方舟 | 余 | [公开图片来源](https://media.prts.wiki/5/50/立绘_余_1.png) | 1066 × 1342 |
| ak-1051.webp | 明日方舟 | 怒潮凛冬 | [公开图片来源](https://media.prts.wiki/4/42/立绘_怒潮凛冬_1.png) | 1240 × 1346 |
| ak-4121.webp | 明日方舟 | 左乐 | [公开图片来源](https://media.prts.wiki/6/64/立绘_左乐_1.png) | 836 × 1434 |
| ak-4226.webp | 明日方舟 | 维伊 | [公开图片来源](https://media.prts.wiki/1/1a/立绘_维伊_1.png) | 1026 × 1685 |
| ak-197.webp | 明日方舟 | 早露 | [公开图片来源](https://media.prts.wiki/6/6f/立绘_早露_1.png) | 1357 × 1729 |
| ak-4246.webp | 明日方舟 | 国度 | [公开图片来源](https://media.prts.wiki/c/ce/立绘_国度_1.png) | 907 × 1315 |
| ak-4244.webp | 明日方舟 | 冻河 | [公开图片来源](https://media.prts.wiki/a/ac/立绘_冻河_1.png) | 1470 × 1518 |
| ak-405.webp | 明日方舟 | 苦艾 | [公开图片来源](https://media.prts.wiki/9/9f/立绘_苦艾_1.png) | 555 × 927 |
| ak-4218.webp | 明日方舟 | 埃癸斯 | [公开图片来源](https://media.prts.wiki/b/bd/立绘_埃癸斯_1.png) | 580 × 1386 |
| ak-475.webp | 明日方舟 | 赤冬 | [公开图片来源](https://media.prts.wiki/b/b2/立绘_赤冬_1.png) | 914 × 1854 |
| ak-4178.webp | 明日方舟 | 阿兰娜 | [公开图片来源](https://media.prts.wiki/0/06/立绘_阿兰娜_1.png) | 984 × 1318 |
| ak-4105.webp | 明日方舟 | 杏仁 | [公开图片来源](https://media.prts.wiki/8/88/立绘_杏仁_1.png) | 1213 × 1946 |
| ak-218.webp | 明日方舟 | 安哲拉 | [公开图片来源](https://media.prts.wiki/2/2e/立绘_安哲拉_1.png) | 586 × 928 |
| ak-346.webp | 明日方舟 | 奥斯塔 | [公开图片来源](https://media.prts.wiki/5/51/立绘_奥斯塔_1.png) | 1020 × 1463 |
| ak-365.webp | 明日方舟 | 四月 | [公开图片来源](https://media.prts.wiki/2/2c/立绘_四月_1.png) | 586 × 1000 |
| ak-446.webp | 明日方舟 | 阿罗玛 | [公开图片来源](https://media.prts.wiki/4/47/立绘_阿罗玛_1.png) | 845 × 1154 |
| ak-431.webp | 明日方舟 | 灰毫 | [公开图片来源](https://media.prts.wiki/e/ea/立绘_灰毫_1.png) | 1412 × 1988 |
| ak-274.webp | 明日方舟 | 星极 | [公开图片来源](https://media.prts.wiki/b/bb/立绘_星极_1.png) | 717 × 997 |
| ak-135.webp | 明日方舟 | 星源 | [公开图片来源](https://media.prts.wiki/a/ad/立绘_星源_1.png) | 698 × 1001 |
| ak-422.webp | 明日方舟 | 极光 | [公开图片来源](https://media.prts.wiki/c/c5/立绘_极光_1.png) | 1449 × 1784 |
| ak-294.webp | 明日方舟 | 断崖 | [公开图片来源](https://media.prts.wiki/1/1b/立绘_断崖_1.png) | 1439 × 1768 |
| ak-4109.webp | 明日方舟 | 深律 | [公开图片来源](https://media.prts.wiki/0/00/立绘_深律_1.png) | 563 × 1235 |
| ak-344.webp | 明日方舟 | 蜜蜡 | [公开图片来源](https://media.prts.wiki/3/3d/立绘_蜜蜡_1.png) | 743 × 1904 |
| ak-369.webp | 明日方舟 | 贝娜 | [公开图片来源](https://media.prts.wiki/f/f5/立绘_贝娜_1.png) | 794 × 805 |
| ak-252.webp | 明日方舟 | 柏喙 | [公开图片来源](https://media.prts.wiki/4/4e/立绘_柏喙_1.png) | 549 × 1016 |
| ak-325.webp | 明日方舟 | 拜松 | [公开图片来源](https://media.prts.wiki/8/80/立绘_拜松_1.png) | 541 × 952 |
| ak-476.webp | 明日方舟 | 夜半 | [公开图片来源](https://media.prts.wiki/a/ac/立绘_夜半_1.png) | 1054 × 1743 |
| ak-457.webp | 明日方舟 | 闪击 | [公开图片来源](https://media.prts.wiki/d/df/立绘_闪击_1.png) | 938 × 1970 |
| ak-487.webp | 明日方舟 | 波卜 | [公开图片来源](https://media.prts.wiki/8/8b/立绘_波卜_1.png) | 711 × 1336 |
| ak-275.webp | 明日方舟 | 微风 | [公开图片来源](https://media.prts.wiki/e/e7/立绘_微风_1.png) | 711 × 994 |
| ak-4177.webp | 明日方舟 | 水灯心 | [公开图片来源](https://media.prts.wiki/b/b6/立绘_水灯心_1.png) | 983 × 1402 |
| ak-356.webp | 明日方舟 | 布洛卡 | [公开图片来源](https://media.prts.wiki/1/1c/立绘_布洛卡_1.png) | 801 × 1498 |
| ak-4106.webp | 明日方舟 | 苍苔 | [公开图片来源](https://media.prts.wiki/a/a8/立绘_苍苔_1.png) | 834 × 2010 |
| ak-4214.webp | 明日方舟 | 响石 | [公开图片来源](https://media.prts.wiki/2/29/立绘_响石_1.png) | 1008 × 1218 |
| ak-4169.webp | 明日方舟 | 镜匠 | [公开图片来源](https://media.prts.wiki/3/3f/立绘_镜匠_1.png) | 896 × 1366 |
| ak-497.webp | 明日方舟 | 晓歌 | [公开图片来源](https://media.prts.wiki/4/46/立绘_晓歌_1.png) | 1184 × 2006 |
| ak-4162.webp | 明日方舟 | 凯瑟琳 | [公开图片来源](https://media.prts.wiki/a/ad/立绘_凯瑟琳_1.png) | 706 × 1413 |
| ak-464.webp | 明日方舟 | 洋灰 | [公开图片来源](https://media.prts.wiki/8/8f/立绘_洋灰_1.png) | 946 × 966 |
| ak-348.webp | 明日方舟 | 锡兰 | [公开图片来源](https://media.prts.wiki/c/c2/立绘_锡兰_1.png) | 652 × 993 |
| ak-349.webp | 明日方舟 | 贾维 | [公开图片来源](https://media.prts.wiki/2/2d/立绘_贾维_1.png) | 1251 × 1917 |
| ak-4144.webp | 明日方舟 | 齐尔查克 | [公开图片来源](https://media.prts.wiki/1/16/立绘_齐尔查克_1.png) | 1163 × 1969 |
| ak-173.webp | 明日方舟 | 崖心 | [公开图片来源](https://media.prts.wiki/a/a7/立绘_崖心_1.png) | 543 × 1010 |
| ak-4104.webp | 明日方舟 | 冰酿 | [公开图片来源](https://media.prts.wiki/7/7e/立绘_冰酿_1.png) | 1064 × 2002 |
| ak-489.webp | 明日方舟 | 蚀清 | [公开图片来源](https://media.prts.wiki/f/f2/立绘_蚀清_1.png) | 1113 × 1858 |
| ak-4225.webp | 明日方舟 | 裂响 | [公开图片来源](https://media.prts.wiki/e/e9/立绘_裂响_1.png) | 1394 × 1251 |
| ak-201.webp | 明日方舟 | 可颂 | [公开图片来源](https://media.prts.wiki/6/62/立绘_可颂_1.png) | 464 × 993 |
| ak-4047.webp | 明日方舟 | 车尔尼 | [公开图片来源](https://media.prts.wiki/8/8a/立绘_车尔尼_1.png) | 1273 × 1981 |
| ak-157.webp | 明日方舟 | 达格达 | [公开图片来源](https://media.prts.wiki/c/c8/立绘_达格达_1.png) | 1267 × 2014 |
| ak-393.webp | 明日方舟 | 德·托莱多 | [公开图片来源](https://media.prts.wiki/a/a5/立绘_德·托莱多_1.png) | 767 × 1142 |
| ak-4110.webp | 明日方舟 | 戴菲恩 | [公开图片来源](https://media.prts.wiki/b/bc/立绘_戴菲恩_1.png) | 1315 × 1928 |
| ak-499.webp | 明日方舟 | 折光 | [公开图片来源](https://media.prts.wiki/e/e7/立绘_折光_1.png) | 983 × 1776 |
| ak-4125.webp | 明日方舟 | 医生 | [公开图片来源](https://media.prts.wiki/e/e2/立绘_医生_1.png) | 581 × 1402 |
| ak-401.webp | 明日方舟 | 极境 | [公开图片来源](https://media.prts.wiki/5/5a/立绘_极境_1.png) | 677 × 997 |
| ak-4036.webp | 明日方舟 | 见行者 | [公开图片来源](https://media.prts.wiki/5/54/立绘_见行者_1.png) | 1310 × 2022 |
| ak-4043.webp | 明日方舟 | 埃拉托 | [公开图片来源](https://media.prts.wiki/f/f2/立绘_埃拉托_1.png) | 1266 × 1864 |
| ak-279.webp | 明日方舟 | 送葬人 | [公开图片来源](https://media.prts.wiki/7/76/立绘_送葬人_1.png) | 747 × 1532 |
| ak-1036.webp | 明日方舟 | 历阵锐枪芬 | [公开图片来源](https://media.prts.wiki/6/6d/立绘_历阵锐枪芬_1.png) | 838 × 1259 |
| ak-241.webp | 明日方舟 | 食铁兽 | [公开图片来源](https://media.prts.wiki/e/ef/立绘_食铁兽_1.png) | 654 × 985 |
| ak-4155.webp | 明日方舟 | 裁度 | [公开图片来源](https://media.prts.wiki/1/10/立绘_裁度_1.png) | 687 × 1374 |
| ak-158.webp | 明日方舟 | 守林人 | [公开图片来源](https://media.prts.wiki/1/1f/立绘_守林人_1.png) | 470 × 1013 |
| ak-493.webp | 明日方舟 | 火哨 | [公开图片来源](https://media.prts.wiki/7/78/立绘_火哨_1.png) | 1325 × 1971 |
| ak-131.webp | 明日方舟 | 炎客 | [公开图片来源](https://media.prts.wiki/6/64/立绘_炎客_1.png) | 620 × 996 |
| ak-415.webp | 明日方舟 | 燧石 | [公开图片来源](https://media.prts.wiki/2/24/立绘_燧石_1.png) | 1347 × 1922 |
| ak-345.webp | 明日方舟 | 亚叶 | [公开图片来源](https://media.prts.wiki/5/5f/立绘_亚叶_1.png) | 700 × 926 |
| ak-106.webp | 明日方舟 | 芙兰卡 | [公开图片来源](https://media.prts.wiki/6/6c/立绘_芙兰卡_1.png) | 680 × 1009 |
| ak-458.webp | 明日方舟 | 霜华 | [公开图片来源](https://media.prts.wiki/8/82/立绘_霜华_1.png) | 671 × 1766 |
| ak-4126.webp | 明日方舟 | 导火索 | [公开图片来源](https://media.prts.wiki/a/ad/立绘_导火索_1.png) | 714 × 1223 |
| ak-326.webp | 明日方舟 | 格劳克斯 | [公开图片来源](https://media.prts.wiki/5/52/立绘_格劳克斯_1.png) | 438 × 995 |
| ak-4187.webp | 明日方舟 | 聆音 | [公开图片来源](https://media.prts.wiki/8/8b/立绘_聆音_1.png) | 1048 × 1304 |
| ak-4122.webp | 明日方舟 | 小满 | [公开图片来源](https://media.prts.wiki/9/92/立绘_小满_1.png) | 790 × 1245 |
| ak-220.webp | 明日方舟 | 格拉尼 | [公开图片来源](https://media.prts.wiki/c/c4/立绘_格拉尼_1.png) | 742 × 1000 |
| ak-367.webp | 明日方舟 | 灰喉 | [公开图片来源](https://media.prts.wiki/2/23/立绘_灰喉_1.png) | 503 × 1009 |
| ak-1027.webp | 明日方舟 | 承曦格雷伊 | [公开图片来源](https://media.prts.wiki/b/b7/立绘_承曦格雷伊_1.png) | 554 × 1000 |
| ak-394.webp | 明日方舟 | 哈蒂娅 | [公开图片来源](https://media.prts.wiki/1/1e/立绘_哈蒂娅_1.png) | 864 × 1424 |
| ak-297.webp | 明日方舟 | 和弦 | [公开图片来源](https://media.prts.wiki/9/99/立绘_和弦_1.png) | 1053 × 2002 |
| ak-4114.webp | 明日方舟 | 哈洛德 | [公开图片来源](https://media.prts.wiki/3/37/立绘_哈洛德_1.png) | 863 × 1598 |
| ak-304.webp | 明日方舟 | 暴雨 | [公开图片来源](https://media.prts.wiki/c/c4/立绘_暴雨_1.png) | 468 × 887 |
| ak-4045.webp | 明日方舟 | 海蒂 | [公开图片来源](https://media.prts.wiki/6/6a/立绘_海蒂_1.png) | 984 × 1738 |
| ak-4066.webp | 明日方舟 | 海沫 | [公开图片来源](https://media.prts.wiki/d/df/立绘_海沫_1.png) | 1611 × 1967 |
| ak-4232.webp | 明日方舟 | 旅骨 | [公开图片来源](https://media.prts.wiki/4/45/立绘_旅骨_1.png) | 686 × 1701 |
| ak-449.webp | 明日方舟 | 蜜莓 | [公开图片来源](https://media.prts.wiki/f/f3/立绘_蜜莓_1.png) | 663 × 919 |
| ak-226.webp | 明日方舟 | 吽 | [公开图片来源](https://media.prts.wiki/e/e4/立绘_吽_1.png) | 532 × 996 |
| ak-4124.webp | 明日方舟 | 双月 | [公开图片来源](https://media.prts.wiki/d/dd/立绘_双月_1.png) | 559 × 1241 |
| ak-155.webp | 明日方舟 | 因陀罗 | [公开图片来源](https://media.prts.wiki/d/d4/立绘_因陀罗_1.png) | 511 × 1008 |
| ak-498.webp | 明日方舟 | 隐现 | [公开图片来源](https://media.prts.wiki/b/bf/立绘_隐现_1.png) | 560 × 1002 |
| ak-338.webp | 明日方舟 | 爱丽丝 | [公开图片来源](https://media.prts.wiki/6/62/立绘_爱丽丝_1.png) | 1286 × 1836 |
| ak-4237.webp | 明日方舟 | 嘉辛塔 | [公开图片来源](https://media.prts.wiki/d/d2/立绘_嘉辛塔_1.png) | 892 × 1430 |
| ak-4078.webp | 明日方舟 | 截云 | [公开图片来源](https://media.prts.wiki/5/5b/立绘_截云_1.png) | 1079 × 1987 |
| ak-4221.webp | 明日方舟 | 矩 | [公开图片来源](https://media.prts.wiki/1/13/立绘_矩_1.png) | 1022 × 1444 |
| ak-214.webp | 明日方舟 | 卡夫卡 | [公开图片来源](https://media.prts.wiki/e/ef/立绘_卡夫卡_1.png) | 636 × 956 |
| ak-4016.webp | 明日方舟 | 风丸 | [公开图片来源](https://media.prts.wiki/8/88/立绘_风丸_1.png) | 965 × 1936 |
| ak-4023.webp | 明日方舟 | 红隼 | [公开图片来源](https://media.prts.wiki/9/94/立绘_红隼_1.png) | 596 × 1181 |
| ak-4203.webp | 明日方舟 | 吉星 | [公开图片来源](https://media.prts.wiki/2/28/立绘_吉星_1.png) | 914 × 1427 |
| ak-478.webp | 明日方舟 | 绮良 | [公开图片来源](https://media.prts.wiki/7/78/立绘_绮良_1.png) | 593 × 876 |
| ak-4013.webp | 明日方舟 | 耶拉 | [公开图片来源](https://media.prts.wiki/0/03/立绘_耶拉_1.png) | 995 × 1716 |
| ak-1021.webp | 明日方舟 | 寒芒克洛丝 | [公开图片来源](https://media.prts.wiki/5/51/立绘_寒芒克洛丝_1.png) | 1069 × 1728 |
| ak-421.webp | 明日方舟 | 羽毛笔 | [公开图片来源](https://media.prts.wiki/3/37/立绘_羽毛笔_1.png) | 1272 × 1653 |
| ak-4142.webp | 明日方舟 | 莱欧斯 | [公开图片来源](https://media.prts.wiki/2/2c/立绘_莱欧斯_1.png) | 670 × 1385 |
| ak-1011.webp | 明日方舟 | 炎狱炎熔 | [公开图片来源](https://media.prts.wiki/7/79/立绘_炎狱炎熔_1.png) | 443 × 944 |
| ak-306.webp | 明日方舟 | 惊蛰 | [公开图片来源](https://media.prts.wiki/9/9f/立绘_惊蛰_1.png) | 579 × 996 |
| ak-373.webp | 明日方舟 | 莱恩哈特 | [公开图片来源](https://media.prts.wiki/b/bf/立绘_莱恩哈特_1.png) | 973 × 916 |
| ak-107.webp | 明日方舟 | 雷蛇 | [公开图片来源](https://media.prts.wiki/3/39/立绘_雷蛇_1.png) | 508 × 1001 |
| ak-4079.webp | 明日方舟 | 海霓 | [公开图片来源](https://media.prts.wiki/7/77/立绘_海霓_1.png) | 952 × 1418 |
| ak-4014.webp | 明日方舟 | 子月 | [公开图片来源](https://media.prts.wiki/3/3f/立绘_子月_1.png) | 1187 × 2029 |
| ak-215.webp | 明日方舟 | 狮蝎 | [公开图片来源](https://media.prts.wiki/9/98/立绘_狮蝎_1.png) | 662 × 1011 |
| ak-4199.webp | 明日方舟 | 松桐 | [公开图片来源](https://media.prts.wiki/8/87/立绘_松桐_1.png) | 880 × 1579 |
| ak-242.webp | 明日方舟 | 梅尔 | [公开图片来源](https://media.prts.wiki/f/f0/立绘_梅尔_1.png) | 1016 × 839 |
| ak-4006.webp | 明日方舟 | 玫拉 | [公开图片来源](https://media.prts.wiki/c/c3/立绘_玫拉_1.png) | 1549 × 1999 |
| ak-219.webp | 明日方舟 | 陨星 | [公开图片来源](https://media.prts.wiki/f/f8/立绘_陨星_1.png) | 1053 × 1208 |
| ak-4054.webp | 明日方舟 | 至简 | [公开图片来源](https://media.prts.wiki/d/d5/立绘_至简_1.png) | 868 × 1192 |
| ak-388.webp | 明日方舟 | 薄绿 | [公开图片来源](https://media.prts.wiki/d/d8/立绘_薄绿_1.png) | 574 × 886 |
| ak-4198.webp | 明日方舟 | Miss.Christine | [公开图片来源](https://media.prts.wiki/f/f0/立绘_Miss.Christine_1.png) | 868 × 1116 |
| ak-4184.webp | 明日方舟 | 三角初华 | [公开图片来源](https://media.prts.wiki/a/af/立绘_三角初华_1.png) | 494 × 1150 |
| ak-4147.webp | 明日方舟 | 渡桥 | [公开图片来源](https://media.prts.wiki/7/74/立绘_渡桥_1.png) | 1017 × 1283 |
| ak-154.webp | 明日方舟 | 摩根 | [公开图片来源](https://media.prts.wiki/5/59/立绘_摩根_1.png) | 461 × 1004 |
| ak-455.webp | 明日方舟 | 乌有 | [公开图片来源](https://media.prts.wiki/b/bb/立绘_乌有_1.png) | 1089 × 1953 |
| ak-473.webp | 明日方舟 | 桑葚 | [公开图片来源](https://media.prts.wiki/2/21/立绘_桑葚_1.png) | 1261 × 1891 |
| ak-148.webp | 明日方舟 | 临光 | [公开图片来源](https://media.prts.wiki/e/e4/立绘_临光_1.png) | 976 × 1242 |
| ak-164.webp | 明日方舟 | 夜魔 | [公开图片来源](https://media.prts.wiki/5/50/立绘_夜魔_1.png) | 553 × 954 |
| ak-4019.webp | 明日方舟 | 九色鹿 | [公开图片来源](https://media.prts.wiki/5/5e/立绘_九色鹿_1.png) | 847 × 1913 |
| ak-4173.webp | 明日方舟 | 诺威尔 | [公开图片来源](https://media.prts.wiki/4/47/立绘_诺威尔_1.png) | 826 × 1514 |
| ak-4131.webp | 明日方舟 | 奥达 | [公开图片来源](https://media.prts.wiki/b/b8/立绘_奥达_1.png) | 743 × 1272 |
| ak-4071.webp | 明日方舟 | 明椒 | [公开图片来源](https://media.prts.wiki/9/94/立绘_明椒_1.png) | 1366 × 2020 |
| ak-4139.webp | 明日方舟 | 莎草 | [公开图片来源](https://media.prts.wiki/5/51/立绘_莎草_1.png) | 732 × 1212 |
| ak-4234.webp | 明日方舟 | 佩德洛 | [公开图片来源](https://media.prts.wiki/f/fe/立绘_佩德洛_1.png) | 763 × 1322 |
| ak-1022.webp | 明日方舟 | 撷英调香师 | [公开图片来源](https://media.prts.wiki/c/c7/立绘_撷英调香师_1.png) | 1250 × 1208 |
| ak-4148.webp | 明日方舟 | 菲莱 | [公开图片来源](https://media.prts.wiki/4/4d/立绘_菲莱_1.png) | 908 × 1407 |
| ak-204.webp | 明日方舟 | 白金 | [公开图片来源](https://media.prts.wiki/5/56/立绘_白金_1.png) | 761 × 1017 |
| ak-488.webp | 明日方舟 | 青枳 | [公开图片来源](https://media.prts.wiki/f/f7/立绘_青枳_1.png) | 1626 × 2005 |
| ak-174.webp | 明日方舟 | 初雪 | [公开图片来源](https://media.prts.wiki/d/de/立绘_初雪_1.png) | 598 × 1024 |
| ak-144.webp | 明日方舟 | 红 | [公开图片来源](https://media.prts.wiki/c/c4/立绘_红_1.png) | 524 × 969 |
| ak-145.webp | 明日方舟 | 普罗旺斯 | [公开图片来源](https://media.prts.wiki/c/c4/立绘_普罗旺斯_1.png) | 675 × 993 |
| ak-4032.webp | 明日方舟 | 但书 | [公开图片来源](https://media.prts.wiki/c/c1/立绘_但书_1.png) | 1271 × 1994 |
| ak-128.webp | 明日方舟 | 白面鸮 | [公开图片来源](https://media.prts.wiki/a/ac/立绘_白面鸮_1.png) | 914 × 1240 |
| ak-4017.webp | 明日方舟 | 谜图 | [公开图片来源](https://media.prts.wiki/1/1e/立绘_谜图_1.png) | 1020 × 1995 |
| ak-466.webp | 明日方舟 | 雪绒 | [公开图片来源](https://media.prts.wiki/a/ab/立绘_雪绒_1.png) | 1406 × 1994 |
| ak-492.webp | 明日方舟 | 夏栎 | [公开图片来源](https://media.prts.wiki/4/4d/立绘_夏栎_1.png) | 1115 × 1855 |
| ak-1030.webp | 明日方舟 | 火龙S黑角 | [公开图片来源](https://media.prts.wiki/d/d2/立绘_火龙S黑角_1.png) | 1042 × 1947 |
| ak-4196.webp | 明日方舟 | 录武官 | [公开图片来源](https://media.prts.wiki/b/bf/立绘_录武官_1.png) | 823 × 1453 |
| ak-261.webp | 明日方舟 | 苇草 | [公开图片来源](https://media.prts.wiki/0/0a/立绘_苇草_1.png) | 2033 × 1727 |
| ak-4241.webp | 明日方舟 | 初旬 | [公开图片来源](https://media.prts.wiki/b/bb/立绘_初旬_1.png) | 1044 × 1253 |
| ak-4031.webp | 明日方舟 | 复奏 | [公开图片来源](https://media.prts.wiki/1/1c/立绘_复奏_1.png) | 748 × 1340 |
| ak-451.webp | 明日方舟 | 罗宾 | [公开图片来源](https://media.prts.wiki/8/88/立绘_罗宾_1.png) | 478 × 908 |
| ak-4040.webp | 明日方舟 | 洛洛 | [公开图片来源](https://media.prts.wiki/a/a5/立绘_洛洛_1.png) | 1106 × 1941 |
| ak-4240.webp | 明日方舟 | 罗兰 | [公开图片来源](https://media.prts.wiki/5/59/立绘_罗兰_1.png) | 575 × 1281 |
| ak-4163.webp | 明日方舟 | 瑰盐 | [公开图片来源](https://media.prts.wiki/9/90/立绘_瑰盐_1.png) | 1517 × 1998 |
| ak-4140.webp | 明日方舟 | 衡沙 | [公开图片来源](https://media.prts.wiki/7/77/立绘_衡沙_1.png) | 997 × 1240 |
| ak-341.webp | 明日方舟 | 寒檀 | [公开图片来源](https://media.prts.wiki/7/7a/立绘_寒檀_1.png) | 2048 × 2048 |
| ak-230.webp | 明日方舟 | 暴行 | [公开图片来源](https://media.prts.wiki/6/6e/立绘_暴行_1.png) | 805 × 1008 |
| ak-336.webp | 明日方舟 | 稀音 | [公开图片来源](https://media.prts.wiki/d/dd/立绘_稀音_1.png) | 527 × 990 |
| ak-4143.webp | 明日方舟 | 森西 | [公开图片来源](https://media.prts.wiki/6/6e/立绘_森西_1.png) | 1213 × 2020 |
| ak-379.webp | 明日方舟 | 慑砂 | [公开图片来源](https://media.prts.wiki/0/0b/立绘_慑砂_1.png) | 1564 × 1994 |
| ak-4025.webp | 明日方舟 | 暮落 | [公开图片来源](https://media.prts.wiki/3/33/立绘_暮落_1.png) | 1136 × 1920 |
| ak-254.webp | 明日方舟 | 巫恋 | [公开图片来源](https://media.prts.wiki/e/e3/立绘_巫恋_1.png) | 547 × 915 |
| ak-333.webp | 明日方舟 | 铸铁 | [公开图片来源](https://media.prts.wiki/1/16/立绘_铸铁_1.png) | 565 × 920 |
| ak-108.webp | 明日方舟 | 赫默 | [公开图片来源](https://media.prts.wiki/7/7f/立绘_赫默_1.png) | 549 × 967 |
| ak-4213.webp | 明日方舟 | 天空盒 | [公开图片来源](https://media.prts.wiki/7/76/立绘_天空盒_1.png) | 1169 × 1351 |
| ak-166.webp | 明日方舟 | 天火 | [公开图片来源](https://media.prts.wiki/c/c2/立绘_天火_1.png) | 765 × 1009 |
| ak-4211.webp | 明日方舟 | 雪猎 | [公开图片来源](https://media.prts.wiki/2/27/立绘_雪猎_1.png) | 677 × 1315 |
| ak-383.webp | 明日方舟 | 雪雉 | [公开图片来源](https://media.prts.wiki/8/89/立绘_雪雉_1.png) | 566 × 999 |
| ak-4015.webp | 明日方舟 | 空构 | [公开图片来源](https://media.prts.wiki/2/2d/立绘_空构_1.png) | 642 × 1001 |
| ak-4052.webp | 明日方舟 | 寻澜 | [公开图片来源](https://media.prts.wiki/d/d5/立绘_寻澜_1.png) | 622 × 1274 |
| ak-308.webp | 明日方舟 | 诗怀雅 | [公开图片来源](https://media.prts.wiki/b/bc/立绘_诗怀雅_1.png) | 656 × 1008 |
| ak-459.webp | 明日方舟 | 战车 | [公开图片来源](https://media.prts.wiki/7/7b/立绘_战车_1.png) | 507 × 947 |
| ak-4222.webp | 明日方舟 | 风絮 | [公开图片来源](https://media.prts.wiki/d/d4/立绘_风絮_1.png) | 900 × 1253 |
| ak-4164.webp | 明日方舟 | 特克诺 | [公开图片来源](https://media.prts.wiki/5/5e/立绘_特克诺_1.png) | 517 × 1037 |
| ak-486.webp | 明日方舟 | 龙舌兰 | [公开图片来源](https://media.prts.wiki/4/41/立绘_龙舌兰_1.png) | 982 × 1856 |
| ak-4236.webp | 明日方舟 | 时隙 | [公开图片来源](https://media.prts.wiki/d/d3/立绘_时隙_1.png) | 621 × 1158 |
| ak-4151.webp | 明日方舟 | 锡人 | [公开图片来源](https://media.prts.wiki/a/a7/立绘_锡人_1.png) | 946 × 1531 |
| ak-4191.webp | 明日方舟 | 蒂比 | [公开图片来源](https://media.prts.wiki/c/cb/立绘_蒂比_1.png) | 868 × 1289 |
| ak-363.webp | 明日方舟 | 熔泉 | [公开图片来源](https://media.prts.wiki/1/14/立绘_熔泉_1.png) | 665 × 997 |
| ak-411.webp | 明日方舟 | 特米米 | [公开图片来源](https://media.prts.wiki/0/0a/立绘_特米米_1.png) | 1121 × 2005 |
| ak-343.webp | 明日方舟 | 月禾 | [公开图片来源](https://media.prts.wiki/8/8f/立绘_月禾_1.png) | 571 × 972 |
| ak-402.webp | 明日方舟 | 图耶 | [公开图片来源](https://media.prts.wiki/8/8a/立绘_图耶_1.png) | 1446 × 1807 |
| ak-4137.webp | 明日方舟 | 深巡 | [公开图片来源](https://media.prts.wiki/1/1f/立绘_深巡_1.png) | 914 × 1366 |
| ak-4102.webp | 明日方舟 | 凛视 | [公开图片来源](https://media.prts.wiki/0/03/立绘_凛视_1.png) | 1186 × 1975 |
| ak-4166.webp | 明日方舟 | 摆渡人 | [公开图片来源](https://media.prts.wiki/9/9a/立绘_摆渡人_1.png) | 1953 × 1795 |
| ak-494.webp | 明日方舟 | 刺玫 | [公开图片来源](https://media.prts.wiki/e/e3/立绘_刺玫_1.png) | 1288 × 1973 |
| ak-163.webp | 明日方舟 | 火神 | [公开图片来源](https://media.prts.wiki/9/92/立绘_火神_1.png) | 610 × 1014 |
| ak-243.webp | 明日方舟 | 槐琥 | [公开图片来源](https://media.prts.wiki/a/ae/立绘_槐琥_1.png) | 485 × 1012 |
| ak-4183.webp | 明日方舟 | 若叶睦 | [公开图片来源](https://media.prts.wiki/c/c3/立绘_若叶睦_1.png) | 515 × 1133 |
| ak-4119.webp | 明日方舟 | 万顷 | [公开图片来源](https://media.prts.wiki/7/76/立绘_万顷_1.png) | 777 × 1279 |
| ak-171.webp | 明日方舟 | 华法琳 | [公开图片来源](https://media.prts.wiki/e/ee/立绘_华法琳_1.png) | 800 × 992 |
| ak-4081.webp | 明日方舟 | 温米 | [公开图片来源](https://media.prts.wiki/1/15/立绘_温米_1.png) | 685 × 1163 |
| ak-265.webp | 明日方舟 | 鞭刃 | [公开图片来源](https://media.prts.wiki/7/7a/立绘_鞭刃_1.png) | 373 × 995 |
| ak-436.webp | 明日方舟 | 絮雨 | [公开图片来源](https://media.prts.wiki/3/38/立绘_絮雨_1.png) | 1354 × 1810 |
| ak-496.webp | 明日方舟 | 野鬃 | [公开图片来源](https://media.prts.wiki/b/bc/立绘_野鬃_1.png) | 1344 × 1846 |
| ak-4083.webp | 明日方舟 | 铎铃 | [公开图片来源](https://media.prts.wiki/9/96/立绘_铎铃_1.png) | 1077 × 1969 |
| ak-433.webp | 明日方舟 | 掠风 | [公开图片来源](https://media.prts.wiki/0/05/立绘_掠风_1.png) | 1009 × 1928 |
| ak-4171.webp | 明日方舟 | 钼铅 | [公开图片来源](https://media.prts.wiki/a/af/立绘_钼铅_1.png) | 650 × 1006 |
| ak-4172.webp | 明日方舟 | 行箸 | [公开图片来源](https://media.prts.wiki/a/a3/立绘_行箸_1.png) | 804 × 1310 |
| ak-4186.webp | 明日方舟 | 八幡海铃 | [公开图片来源](https://media.prts.wiki/6/64/立绘_八幡海铃_1.png) | 489 × 1172 |
| ak-4219.webp | 明日方舟 | 岳羽由加莉 | [公开图片来源](https://media.prts.wiki/a/a4/立绘_岳羽由加莉_1.png) | 556 × 1357 |
| ak-4185.webp | 明日方舟 | 祐天寺若麦 | [公开图片来源](https://media.prts.wiki/5/5b/立绘_祐天寺若麦_1.png) | 321 × 1161 |
| ak-1049.webp | 明日方舟 | 雷狼龙S空爆 | [公开图片来源](https://media.prts.wiki/0/08/立绘_雷狼龙S空爆_1.png) | 916 × 1320 |
| ak-4223.webp | 明日方舟 | 伯塔尼 | [公开图片来源](https://media.prts.wiki/3/3b/立绘_伯塔尼_1.png) | 668 × 1464 |
| ak-4207.webp | 明日方舟 | 折桠 | [公开图片来源](https://media.prts.wiki/7/75/立绘_折桠_1.png) | 886 × 1150 |
| ak-115.webp | 明日方舟 | 凛冬 | [公开图片来源](https://media.prts.wiki/6/6e/立绘_凛冬_1.png) | 697 × 1229 |
| ak-195.webp | 明日方舟 | 真理 | [公开图片来源](https://media.prts.wiki/1/19/立绘_真理_1.png) | 439 × 941 |
| ak-194.webp | 明日方舟 | 烈夏 | [公开图片来源](https://media.prts.wiki/f/fa/立绘_烈夏_1.png) | 864 × 1280 |
| ak-4245.webp | 明日方舟 | 奥尔佳 | [公开图片来源](https://media.prts.wiki/b/bd/立绘_奥尔佳_1.png) | 936 × 1279 |
| ak-4224.webp | 明日方舟 | 乌啾 | [公开图片来源](https://media.prts.wiki/9/90/立绘_乌啾_1.png) | 749 × 1170 |
| ak-366.webp | 明日方舟 | 酸糖 | [公开图片来源](https://media.prts.wiki/b/bd/立绘_酸糖_1.png) | 577 × 988 |
| ak-4051.webp | 明日方舟 | 协律 | [公开图片来源](https://media.prts.wiki/8/8e/立绘_协律_1.png) | 816 × 1294 |
| ak-302.webp | 明日方舟 | 安比尔 | [公开图片来源](https://media.prts.wiki/3/3e/立绘_安比尔_1.png) | 588 × 1000 |
| ak-271.webp | 明日方舟 | 芳汀 | [公开图片来源](https://media.prts.wiki/6/6c/立绘_芳汀_1.png) | 872 × 1387 |
| ak-452.webp | 明日方舟 | 豆苗 | [公开图片来源](https://media.prts.wiki/4/4b/立绘_豆苗_1.png) | 589 × 978 |
| ak-137.webp | 明日方舟 | 猎蜂 | [公开图片来源](https://media.prts.wiki/f/f8/立绘_猎蜂_1.png) | 345 × 1007 |
| ak-381.webp | 明日方舟 | 泡泡 | [公开图片来源](https://media.prts.wiki/3/39/立绘_泡泡_1.png) | 732 × 737 |
| ak-4100.webp | 明日方舟 | 跃跃 | [公开图片来源](https://media.prts.wiki/d/d6/立绘_跃跃_1.png) | 721 × 1241 |
| ak-4041.webp | 明日方舟 | 褐果 | [公开图片来源](https://media.prts.wiki/0/04/立绘_褐果_1.png) | 796 × 1738 |
| ak-328.webp | 明日方舟 | 卡达 | [公开图片来源](https://media.prts.wiki/1/1a/立绘_卡达_1.png) | 622 × 890 |
| ak-4165.webp | 明日方舟 | 云迹 | [公开图片来源](https://media.prts.wiki/c/ca/立绘_云迹_1.png) | 786 × 1183 |
| ak-159.webp | 明日方舟 | 断罪者 | [公开图片来源](https://media.prts.wiki/e/e2/立绘_断罪者_1.png) | 1009 × 973 |
| ak-198.webp | 明日方舟 | 讯使 | [公开图片来源](https://media.prts.wiki/1/16/立绘_讯使_1.png) | 541 × 1010 |
| ak-150.webp | 明日方舟 | 蛇屠箱 | [公开图片来源](https://media.prts.wiki/c/c7/立绘_蛇屠箱_1.png) | 747 × 982 |
| ak-301.webp | 明日方舟 | 刻刀 | [公开图片来源](https://media.prts.wiki/5/51/立绘_刻刀_1.png) | 916 × 960 |
| ak-110.webp | 明日方舟 | 深海色 | [公开图片来源](https://media.prts.wiki/5/52/立绘_深海色_1.png) | 533 × 980 |
| ak-130.webp | 明日方舟 | 杜宾 | [公开图片来源](https://media.prts.wiki/2/25/立绘_杜宾_1.png) | 402 × 987 |
| ak-260.webp | 明日方舟 | 坚雷 | [公开图片来源](https://media.prts.wiki/9/9c/立绘_坚雷_1.png) | 617 × 1014 |
| ak-183.webp | 明日方舟 | 地灵 | [公开图片来源](https://media.prts.wiki/1/15/立绘_地灵_1.png) | 506 × 1008 |
| ak-127.webp | 明日方舟 | 艾丝黛尔 | [公开图片来源](https://media.prts.wiki/a/a3/立绘_艾丝黛尔_1.png) | 644 × 1004 |
| ak-355.webp | 明日方舟 | 伊桑 | [公开图片来源](https://media.prts.wiki/e/e0/立绘_伊桑_1.png) | 598 × 964 |
| ak-193.webp | 明日方舟 | 霜叶 | [公开图片来源](https://media.prts.wiki/5/50/立绘_霜叶_1.png) | 451 × 999 |
| ak-187.webp | 明日方舟 | 嘉维尔 | [公开图片来源](https://media.prts.wiki/f/f0/立绘_嘉维尔_1.png) | 679 × 996 |
| ak-109.webp | 明日方舟 | 远山 | [公开图片来源](https://media.prts.wiki/4/4a/立绘_远山_1.png) | 510 × 997 |
| ak-237.webp | 明日方舟 | 砾 | [公开图片来源](https://media.prts.wiki/3/38/立绘_砾_1.png) | 758 × 960 |
| ak-253.webp | 明日方舟 | 格雷伊 | [公开图片来源](https://media.prts.wiki/9/93/立绘_格雷伊_1.png) | 774 × 1014 |
| ak-141.webp | 明日方舟 | 夜烟 | [公开图片来源](https://media.prts.wiki/a/a0/立绘_夜烟_1.png) | 573 × 994 |
| ak-4170.webp | 明日方舟 | 行铃 | [公开图片来源](https://media.prts.wiki/4/40/立绘_行铃_1.png) | 939 × 947 |
| ak-491.webp | 明日方舟 | 休谟斯 | [公开图片来源](https://media.prts.wiki/2/29/立绘_休谟斯_1.png) | 1457 × 1990 |
| ak-469.webp | 明日方舟 | 深靛 | [公开图片来源](https://media.prts.wiki/a/a1/立绘_深靛_1.png) | 468 × 974 |
| ak-347.webp | 明日方舟 | 杰克 | [公开图片来源](https://media.prts.wiki/1/1d/立绘_杰克_1.png) | 423 × 944 |
| ak-272.webp | 明日方舟 | 孑 | [公开图片来源](https://media.prts.wiki/3/37/立绘_孑_1.png) | 355 × 832 |
| ak-235.webp | 明日方舟 | 杰西卡 | [公开图片来源](https://media.prts.wiki/9/96/立绘_杰西卡_1.png) | 326 × 1006 |
| ak-4067.webp | 明日方舟 | 罗小黑 | [公开图片来源](https://media.prts.wiki/5/5b/立绘_罗小黑_1.png) | 658 × 995 |
| ak-4130.webp | 明日方舟 | 露托 | [公开图片来源](https://media.prts.wiki/e/ec/立绘_露托_1.png) | 854 × 1232 |
| ak-289.webp | 明日方舟 | 缠丸 | [公开图片来源](https://media.prts.wiki/1/11/立绘_缠丸_1.png) | 1012 × 971 |
| ak-199.webp | 明日方舟 | 角峰 | [公开图片来源](https://media.prts.wiki/6/6c/立绘_角峰_1.png) | 571 × 1011 |
| ak-133.webp | 明日方舟 | 梅 | [公开图片来源](https://media.prts.wiki/a/a4/立绘_梅_1.png) | 586 × 962 |
| ak-126.webp | 明日方舟 | 流星 | [公开图片来源](https://media.prts.wiki/b/be/立绘_流星_1.png) | 400 × 957 |
| ak-185.webp | 明日方舟 | 慕斯 | [公开图片来源](https://media.prts.wiki/c/c5/立绘_慕斯_1.png) | 447 × 964 |
| ak-117.webp | 明日方舟 | 末药 | [公开图片来源](https://media.prts.wiki/e/e4/立绘_末药_1.png) | 432 × 958 |
| ak-151.webp | 明日方舟 | 桃金娘 | [公开图片来源](https://media.prts.wiki/4/42/立绘_桃金娘_1.png) | 604 × 999 |
| ak-181.webp | 明日方舟 | 调香师 | [公开图片来源](https://media.prts.wiki/5/5c/立绘_调香师_1.png) | 955 × 998 |
| ak-440.webp | 明日方舟 | 松果 | [公开图片来源](https://media.prts.wiki/d/de/立绘_松果_1.png) | 601 × 910 |
| ak-258.webp | 明日方舟 | 波登可 | [公开图片来源](https://media.prts.wiki/5/56/立绘_波登可_1.png) | 516 × 1001 |
| ak-4004.webp | 明日方舟 | 布丁 | [公开图片来源](https://media.prts.wiki/3/30/立绘_布丁_1.png) | 535 × 1250 |
| ak-385.webp | 明日方舟 | 清流 | [公开图片来源](https://media.prts.wiki/f/f3/立绘_清流_1.png) | 512 × 990 |
| ak-4063.webp | 明日方舟 | 石英 | [公开图片来源](https://media.prts.wiki/d/da/立绘_石英_1.png) | 932 × 1994 |
| ak-484.webp | 明日方舟 | 罗比菈塔 | [公开图片来源](https://media.prts.wiki/9/9d/立绘_罗比菈塔_1.png) | 951 × 1897 |
| ak-236.webp | 明日方舟 | 暗索 | [公开图片来源](https://media.prts.wiki/0/00/立绘_暗索_1.png) | 527 × 991 |
| ak-149.webp | 明日方舟 | 清道夫 | [公开图片来源](https://media.prts.wiki/3/3a/立绘_清道夫_1.png) | 1025 × 1344 |
| ak-277.webp | 明日方舟 | 阿消 | [公开图片来源](https://media.prts.wiki/c/c6/立绘_阿消_1.png) | 704 × 976 |
| ak-118.webp | 明日方舟 | 白雪 | [公开图片来源](https://media.prts.wiki/1/10/立绘_白雪_1.png) | 538 × 951 |
| ak-298.webp | 明日方舟 | 苏苏洛 | [公开图片来源](https://media.prts.wiki/1/1c/立绘_苏苏洛_1.png) | 897 × 969 |
| ak-4062.webp | 明日方舟 | 铅踝 | [公开图片来源](https://media.prts.wiki/4/42/立绘_铅踝_1.png) | 1301 × 2016 |
| ak-337.webp | 明日方舟 | 宴 | [公开图片来源](https://media.prts.wiki/d/de/立绘_宴_1.png) | 535 × 1014 |
| ak-4107.webp | 明日方舟 | 维荻 | [公开图片来源](https://media.prts.wiki/e/e6/立绘_维荻_1.png) | 1093 × 2023 |
| ak-190.webp | 明日方舟 | 红云 | [公开图片来源](https://media.prts.wiki/3/3d/立绘_红云_1.png) | 784 × 991 |
| ak-290.webp | 明日方舟 | 红豆 | [公开图片来源](https://media.prts.wiki/7/70/立绘_红豆_1.png) | 1004 × 950 |
| ak-445.webp | 明日方舟 | 骋风 | [公开图片来源](https://media.prts.wiki/2/23/立绘_骋风_1.png) | 754 × 1376 |
| ak-196.webp | 明日方舟 | 古米 | [公开图片来源](https://media.prts.wiki/1/16/立绘_古米_1.png) | 614 × 1001 |
| ak-4208.webp | 明日方舟 | 冬时 | [公开图片来源](https://media.prts.wiki/5/56/立绘_冬时_1.png) | 623 × 1294 |
| ak-211.webp | 明日方舟 | 安德切尔 | [公开图片来源](https://media.prts.wiki/9/94/立绘_安德切尔_1.png) | 418 × 1000 |
| ak-212.webp | 明日方舟 | 安赛尔 | [公开图片来源](https://media.prts.wiki/e/e4/立绘_安赛尔_1.png) | 325 × 946 |
| ak-122.webp | 明日方舟 | 米格鲁 | [公开图片来源](https://media.prts.wiki/4/44/立绘_米格鲁_1.png) | 772 × 980 |
| ak-209.webp | 明日方舟 | 卡缇 | [公开图片来源](https://media.prts.wiki/f/f6/立绘_卡缇_1.png) | 516 × 1007 |
| ak-282.webp | 明日方舟 | 空爆 | [公开图片来源](https://media.prts.wiki/8/87/立绘_空爆_1.png) | 534 × 985 |
| ak-123.webp | 明日方舟 | 芬 | [公开图片来源](https://media.prts.wiki/a/af/立绘_芬_1.png) | 700 × 945 |
| ak-120.webp | 明日方舟 | 芙蓉 | [公开图片来源](https://media.prts.wiki/b/b9/立绘_芙蓉_1.png) | 345 × 990 |
| ak-124.webp | 明日方舟 | 克洛丝 | [公开图片来源](https://media.prts.wiki/b/ba/立绘_克洛丝_1.png) | 582 × 1007 |
| ak-121.webp | 明日方舟 | 炎熔 | [公开图片来源](https://media.prts.wiki/8/80/立绘_炎熔_1.png) | 379 × 977 |
| ak-208.webp | 明日方舟 | 玫兰莎 | [公开图片来源](https://media.prts.wiki/0/09/立绘_玫兰莎_1.png) | 559 × 992 |
| ak-283.webp | 明日方舟 | 月见夜 | [公开图片来源](https://media.prts.wiki/0/02/立绘_月见夜_1.png) | 538 × 1229 |
| ak-278.webp | 明日方舟 | 梓兰 | [公开图片来源](https://media.prts.wiki/b/bb/立绘_梓兰_1.png) | 415 × 983 |
| ak-192.webp | 明日方舟 | 翎羽 | [公开图片来源](https://media.prts.wiki/8/84/立绘_翎羽_1.png) | 626 × 1016 |
| ak-281.webp | 明日方舟 | 泡普卡 | [公开图片来源](https://media.prts.wiki/5/5d/立绘_泡普卡_1.png) | 825 × 998 |
| ak-284.webp | 明日方舟 | 斑点 | [公开图片来源](https://media.prts.wiki/8/8a/立绘_斑点_1.png) | 662 × 996 |
| ak-210.webp | 明日方舟 | 史都华德 | [公开图片来源](https://media.prts.wiki/4/44/立绘_史都华德_1.png) | 360 × 969 |
| ak-240.webp | 明日方舟 | 香草 | [公开图片来源](https://media.prts.wiki/a/a0/立绘_香草_1.png) | 771 × 1020 |
| ak-9.webp | 明日方舟 | 12F | [公开图片来源](https://media.prts.wiki/6/61/立绘_12F_1.png) | 456 × 990 |
| ak-501.webp | 明日方舟 | 杜林 | [公开图片来源](https://media.prts.wiki/f/f7/立绘_杜林_1.png) | 445 × 934 |
| ak-500.webp | 明日方舟 | 黑角 | [公开图片来源](https://media.prts.wiki/d/dc/立绘_黑角_1.png) | 487 × 993 |
| ak-503.webp | 明日方舟 | 巡林者 | [公开图片来源](https://media.prts.wiki/c/c8/立绘_巡林者_1.png) | 604 × 1000 |
| ak-502.webp | 明日方舟 | 夜刀 | [公开图片来源](https://media.prts.wiki/a/ad/立绘_夜刀_1.png) | 482 × 1007 |
| ak-4000.webp | 明日方舟 | 正义骑士号 | [公开图片来源](https://media.prts.wiki/e/e2/立绘_正义骑士号_1.png) | 648 × 716 |
| ak-286.webp | 明日方舟 | Castle-3 | [公开图片来源](https://media.prts.wiki/9/95/立绘_Castle-3_1.png) | 850 × 992 |
| ak-4188.webp | 明日方舟 | CONFESS-47 | [公开图片来源](https://media.prts.wiki/d/d0/立绘_CONFESS-47_1.png) | 2014 × 1742 |
| ak-4093.webp | 明日方舟 | Friston-3 | [公开图片来源](https://media.prts.wiki/4/46/立绘_Friston-3_1.png) | 1558 × 1507 |
| ak-4227.webp | 明日方舟 | GALLUS² | [公开图片来源](https://media.prts.wiki/1/1f/立绘_GALLUS²_1.png) | 770 × 1016 |
| ak-4220.webp | 明日方舟 | 虎狼丸 | [公开图片来源](https://media.prts.wiki/d/dd/立绘_虎狼丸_1.png) | 597 × 776 |
| ak-285.webp | 明日方舟 | Lancet-2 | [公开图片来源](https://media.prts.wiki/8/8e/立绘_Lancet-2_1.png) | 953 × 997 |
| ak-4136.webp | 明日方舟 | PhonoR-0 | [公开图片来源](https://media.prts.wiki/8/85/立绘_PhonoR-0_1.png) | 710 × 904 |
| ak-4215.webp | 明日方舟 | 罗德岛隐秘队 | [公开图片来源](https://media.prts.wiki/1/1c/立绘_罗德岛隐秘队_1.png) | 1071 × 1179 |
| ak-4077.webp | 明日方舟 | 泰拉大陆调查团 | [公开图片来源](https://media.prts.wiki/8/88/立绘_泰拉大陆调查团_1.png) | 1262 × 1782 |
| ak-376.webp | 明日方舟 | THRM-EX | [公开图片来源](https://media.prts.wiki/8/8a/立绘_THRM-EX_1.png) | 718 × 830 |
| ak-4091.webp | 明日方舟 | U-Official | [公开图片来源](https://media.prts.wiki/7/74/立绘_U-Official_1.png) | 1224 × 1953 |
| ak-e2-2.webp | 明日方舟 | 阿米娅 · 精二 | [公开图片来源](https://media.prts.wiki/3/3f/立绘_阿米娅_2.png) | 1886 × 2032 |
| ak-e2-102.webp | 明日方舟 | 德克萨斯 · 精二 | [公开图片来源](https://media.prts.wiki/f/fc/立绘_德克萨斯_2.png) | 1050 × 1317 |
| ak-e2-103.webp | 明日方舟 | 能天使 · 精二 | [公开图片来源](https://media.prts.wiki/1/19/立绘_能天使_2.png) | 868 × 1001 |
| ak-e2-263.webp | 明日方舟 | 斯卡蒂 · 精二 | [公开图片来源](https://media.prts.wiki/b/b8/立绘_斯卡蒂_2.png) | 2022 × 1860 |
| ak-e2-3.webp | 明日方舟 | 凯尔希 · 精二 | [公开图片来源](https://media.prts.wiki/6/65/立绘_凯尔希_2.png) | 2377 × 2537 |
| ak-e2-10.webp | 明日方舟 | 陈 · 精二 | [公开图片来源](https://media.prts.wiki/d/d0/立绘_陈_2.png) | 1757 × 2026 |
| ak-e2-1028.webp | 明日方舟 | 缄默德克萨斯 · 精二 | [公开图片来源](https://media.prts.wiki/f/f2/立绘_缄默德克萨斯_2.png) | 2038 × 1251 |
| ak-e2-1035.webp | 明日方舟 | 维什戴尔 · 精二 | [公开图片来源](https://media.prts.wiki/9/94/立绘_维什戴尔_2.png) | 2483 × 2109 |
| ak-e2-113.webp | 明日方舟 | W · 精二 | [公开图片来源](https://media.prts.wiki/3/39/立绘_W_2.png) | 1983 × 1702 |
| ak-e2-2023.webp | 明日方舟 | 令 · 精二 | [公开图片来源](https://media.prts.wiki/a/a3/立绘_令_2.png) | 1980 × 1846 |
| ak-e2-2015.webp | 明日方舟 | 夕 · 精二 | [公开图片来源](https://media.prts.wiki/0/0a/立绘_夕_2.png) | 1646 × 1993 |
| ak-e2-2014.webp | 明日方舟 | 年 · 精二 | [公开图片来源](https://media.prts.wiki/1/15/立绘_年_2.png) | 1932 × 1526 |
| ak-e2-2025.webp | 明日方舟 | 黍 · 精二 | [公开图片来源](https://media.prts.wiki/c/cf/立绘_黍_2.png) | 2001 × 2013 |
| ak-e2-1012.webp | 明日方舟 | 浊心斯卡蒂 · 精二 | [公开图片来源](https://media.prts.wiki/b/b3/立绘_浊心斯卡蒂_2.png) | 2427 × 2005 |
| ak-e2-4087.webp | 明日方舟 | 伊内丝 · 精二 | [公开图片来源](https://media.prts.wiki/3/35/立绘_伊内丝_2.png) | 2323 × 2441 |
| ak-e2-350.webp | 明日方舟 | 史尔特尔 · 精二 | [公开图片来源](https://media.prts.wiki/2/2e/立绘_史尔特尔_2.png) | 1895 × 1624 |
| ak-e2-172.webp | 明日方舟 | 银灰 · 精二 | [公开图片来源](https://media.prts.wiki/5/5f/立绘_银灰_2.png) | 2003 × 1840 |
| ak-e2-140.webp | 明日方舟 | 拉普兰德 · 精二 | [公开图片来源](https://media.prts.wiki/f/fe/立绘_拉普兰德_2.png) | 2011 × 1604 |
| ak-e2-1038.webp | 明日方舟 | 荒芜拉普兰德 · 精二 | [公开图片来源](https://media.prts.wiki/0/0b/立绘_荒芜拉普兰德_2.png) | 2550 × 2075 |
| ak-e2-1041.webp | 明日方舟 | 新约能天使 · 精二 | [公开图片来源](https://media.prts.wiki/0/07/立绘_新约能天使_2.png) | 2540 × 2489 |
| ak-e2-391.webp | 明日方舟 | 迷迭香 · 精二 | [公开图片来源](https://media.prts.wiki/0/07/立绘_迷迭香_2.png) | 1751 × 2041 |
| ak-e2-180.webp | 明日方舟 | 艾雅法拉 · 精二 | [公开图片来源](https://media.prts.wiki/2/21/立绘_艾雅法拉_2.png) | 1654 × 2048 |
| ak-e2-1016.webp | 明日方舟 | 纯烬艾雅法拉 · 精二 | [公开图片来源](https://media.prts.wiki/0/04/立绘_纯烬艾雅法拉_2.png) | 2488 × 2396 |
| ak-e2-479.webp | 明日方舟 | 琴柳 · 精二 | [公开图片来源](https://media.prts.wiki/0/09/立绘_琴柳_2.png) | 2107 × 1871 |
| ak-e2-437.webp | 明日方舟 | 水月 · 精二 | [公开图片来源](https://media.prts.wiki/0/09/立绘_水月_2.png) | 1712 × 1979 |
| ak-e2-4133.webp | 明日方舟 | 逻各斯 · 精二 | [公开图片来源](https://media.prts.wiki/5/5f/立绘_逻各斯_2.png) | 2507 × 2515 |
| ak-e2-245.webp | 明日方舟 | 塑心 · 精二 | [公开图片来源](https://media.prts.wiki/b/b2/立绘_塑心_2.png) | 2268 × 2000 |
| ak-e2-249.webp | 明日方舟 | 缪尔赛思 · 精二 | [公开图片来源](https://media.prts.wiki/c/c7/立绘_缪尔赛思_2.png) | 2493 × 2349 |
| ak-e2-1023.webp | 明日方舟 | 归溟幽灵鲨 · 精二 | [公开图片来源](https://media.prts.wiki/1/16/立绘_归溟幽灵鲨_2.png) | 2205 × 1722 |
| ak-e2-1020.webp | 明日方舟 | 焰影苇草 · 精二 | [公开图片来源](https://media.prts.wiki/d/d3/立绘_焰影苇草_2.png) | 2499 × 1635 |
| ak-e2-1014.webp | 明日方舟 | 耀骑士临光 · 精二 | [公开图片来源](https://media.prts.wiki/e/ec/立绘_耀骑士临光_2.png) | 2342 × 2149 |
| ak-e2-1044.webp | 明日方舟 | 斩业星熊 · 精二 | [公开图片来源](https://media.prts.wiki/6/6b/立绘_斩业星熊_2.png) | 2417 × 2545 |
| ak-e2-213.webp | 明日方舟 | 莫斯提马 · 精二 | [公开图片来源](https://media.prts.wiki/8/85/立绘_莫斯提马_2.png) | 2210 × 1742 |
| ak-e2-4055.webp | 明日方舟 | 鸿雪 · 精二 | [公开图片来源](https://media.prts.wiki/0/0f/立绘_鸿雪_2.png) | 2095 × 2332 |
| ak-e2-1013.webp | 明日方舟 | 假日威龙陈 · 精二 | [公开图片来源](https://media.prts.wiki/4/4e/立绘_假日威龙陈_2.png) | 1954 × 1554 |
| ak-e2-377.webp | 明日方舟 | 澄闪 · 精二 | [公开图片来源](https://media.prts.wiki/d/d0/立绘_澄闪_2.png) | 1735 × 1909 |
| ak-e2-134.webp | 明日方舟 | 伊芙利特 · 精二 | [公开图片来源](https://media.prts.wiki/f/f2/立绘_伊芙利特_2.png) | 1999 × 2005 |
| ak-e2-2026.webp | 明日方舟 | 余 · 精二 | [公开图片来源](https://media.prts.wiki/1/1a/立绘_余_2.png) | 2466 × 2533 |
| ak-e2-4247.webp | 明日方舟 | 塔露拉 · 精二 | [公开图片来源](https://media.prts.wiki/c/c4/立绘_塔露拉_2.png) | 3258 × 2688 |
| ak-e2-4134.webp | 明日方舟 | 魔王 · 精二 | [公开图片来源](https://media.prts.wiki/6/60/立绘_魔王_2.png) | 2180 × 2545 |
| ak-e2-1052.webp | 明日方舟 | 凯尔希·思衡托 · 精二 | [公开图片来源](https://media.prts.wiki/5/57/立绘_凯尔希·思衡托_2.png) | 2530 × 2396 |
| ak-e2-311.webp | 明日方舟 | 泥岩 · 精二 | [公开图片来源](https://media.prts.wiki/7/72/立绘_泥岩_2.png) | 1764 × 1725 |
| ak-e2-4064.webp | 明日方舟 | 玛恩纳 · 精二 | [公开图片来源](https://media.prts.wiki/f/f0/立绘_玛恩纳_2.png) | 1993 × 1947 |
| ak-e2-293.webp | 明日方舟 | 棘刺 · 精二 | [公开图片来源](https://media.prts.wiki/4/41/立绘_棘刺_2.png) | 1929 × 1750 |
| ak-e2-2013.webp | 明日方舟 | 刻俄柏 · 精二 | [公开图片来源](https://media.prts.wiki/6/6d/立绘_刻俄柏_2.png) | 2014 × 1842 |
| ak-e2-136.webp | 明日方舟 | 星熊 · 精二 | [公开图片来源](https://media.prts.wiki/0/0a/立绘_星熊_2.png) | 1976 × 1840 |
| ak-e2-358.webp | 明日方舟 | 铃兰 · 精二 | [公开图片来源](https://media.prts.wiki/8/87/立绘_铃兰_2.png) | 1990 × 1973 |
| ak-e2-143.webp | 明日方舟 | 幽灵鲨 · 精二 | [公开图片来源](https://media.prts.wiki/d/d3/立绘_幽灵鲨_2.png) | 2013 × 1860 |
| ak-e2-322.webp | 明日方舟 | 老鲤 · 精二 | [公开图片来源](https://media.prts.wiki/1/1f/立绘_老鲤_2.png) | 1966 × 1965 |
| ak-e2-2024.webp | 明日方舟 | 重岳 · 精二 | [公开图片来源](https://media.prts.wiki/a/a8/立绘_重岳_2.png) | 1959 × 2441 |
| ak-e2-2027.webp | 明日方舟 | 望 · 精二 | [公开图片来源](https://media.prts.wiki/3/35/立绘_望_2.png) | 2517 × 2076 |
| ak-e2-4146.webp | 明日方舟 | 妮芙 · 精二 | [公开图片来源](https://media.prts.wiki/d/db/立绘_妮芙_2.png) | 2523 × 2223 |
| ak-e2-1050.webp | 明日方舟 | 赤刃明霄陈 · 精二 | [公开图片来源](https://media.prts.wiki/1/12/立绘_赤刃明霄陈_2.png) | 2511 × 1758 |
| ak-e2-1045.webp | 明日方舟 | 凛御银灰 · 精二 | [公开图片来源](https://media.prts.wiki/b/b2/立绘_凛御银灰_2.png) | 2532 × 2165 |
| ak-e2-4132.webp | 明日方舟 | 阿斯卡纶 · 精二 | [公开图片来源](https://media.prts.wiki/f/f9/立绘_阿斯卡纶_2.png) | 2533 × 2140 |
| ak-e2-17.webp | 明日方舟 | 煌 · 精二 | [公开图片来源](https://media.prts.wiki/4/40/立绘_煌_2.png) | 2021 × 1974 |
| ak-e2-4088.webp | 明日方舟 | 赫德雷 · 精二 | [公开图片来源](https://media.prts.wiki/1/1d/立绘_赫德雷_2.png) | 2494 × 1740 |
| ak-e2-222.webp | 明日方舟 | 风笛 · 精二 | [公开图片来源](https://media.prts.wiki/9/9d/立绘_风笛_2.png) | 1841 × 2009 |
| ak-e2-423.webp | 明日方舟 | 瑕光 · 精二 | [公开图片来源](https://media.prts.wiki/2/2e/立绘_瑕光_2.png) | 2172 × 1585 |
| ak-e2-1032.webp | 明日方舟 | 圣约送葬人 · 精二 | [公开图片来源](https://media.prts.wiki/9/94/立绘_圣约送葬人_2.png) | 2457 × 2269 |
| ak-e2-2012.webp | 明日方舟 | 提丰 · 精二 | [公开图片来源](https://media.prts.wiki/9/9f/立绘_提丰_2.png) | 2048 × 2048 |
| ak-e2-300.webp | 明日方舟 | 菲亚梅塔 · 精二 | [公开图片来源](https://media.prts.wiki/4/47/立绘_菲亚梅塔_2.png) | 2485 × 1965 |
| ak-e2-340.webp | 明日方舟 | 黑 · 精二 | [公开图片来源](https://media.prts.wiki/d/db/立绘_黑_2.png) | 2039 × 1947 |
| ak-e2-4098.webp | 明日方舟 | 薇薇安娜 · 精二 | [公开图片来源](https://media.prts.wiki/6/62/立绘_薇薇安娜_2.png) | 2431 × 2524 |
| ak-e2-4082.webp | 明日方舟 | 仇白 · 精二 | [公开图片来源](https://media.prts.wiki/4/4e/立绘_仇白_2.png) | 2468 × 2323 |
| ak-e2-4042.webp | 明日方舟 | 流明 · 精二 | [公开图片来源](https://media.prts.wiki/a/ae/立绘_流明_2.png) | 1942 × 1681 |
| ak-e2-4080.webp | 明日方舟 | 林 · 精二 | [公开图片来源](https://media.prts.wiki/9/9d/立绘_林_2.png) | 2006 × 2035 |
| ak-e2-4027.webp | 明日方舟 | 霍尔海雅 · 精二 | [公开图片来源](https://media.prts.wiki/2/27/立绘_霍尔海雅_2.png) | 2167 × 2222 |
| ak-e2-1019.webp | 明日方舟 | 维娜·维多利亚 · 精二 | [公开图片来源](https://media.prts.wiki/8/8e/立绘_维娜·维多利亚_2.png) | 1912 × 2031 |
| ak-e2-4121.webp | 明日方舟 | 左乐 · 精二 | [公开图片来源](https://media.prts.wiki/7/7a/立绘_左乐_2.png) | 2381 × 2282 |
| ak-e2-4116.webp | 明日方舟 | 锏 · 精二 | [公开图片来源](https://media.prts.wiki/9/95/立绘_锏_2.png) | 2470 × 2134 |
| ak-e2-450.webp | 明日方舟 | 死芒 · 精二 | [公开图片来源](https://media.prts.wiki/9/93/立绘_死芒_2.png) | 2540 × 1824 |
| ak-e2-1033.webp | 明日方舟 | 琳琅诗怀雅 · 精二 | [公开图片来源](https://media.prts.wiki/0/0f/立绘_琳琅诗怀雅_2.png) | 2497 × 2026 |
| ak-e2-1051.webp | 明日方舟 | 怒潮凛冬 · 精二 | [公开图片来源](https://media.prts.wiki/5/56/立绘_怒潮凛冬_2.png) | 2505 × 2308 |
| ak-e2-128.webp | 明日方舟 | 白面鸮 · 精二 | [公开图片来源](https://media.prts.wiki/a/a2/立绘_白面鸮_2.png) | 1406 × 1498 |
| ak-e2-101.webp | 明日方舟 | 空 · 精二 | [公开图片来源](https://media.prts.wiki/4/46/立绘_空_2.png) | 1450 × 1188 |
| ak-e2-421.webp | 明日方舟 | 羽毛笔 · 精二 | [公开图片来源](https://media.prts.wiki/b/be/立绘_羽毛笔_2.png) | 1911 × 1716 |
| ak-e2-308.webp | 明日方舟 | 诗怀雅 · 精二 | [公开图片来源](https://media.prts.wiki/b/b8/立绘_诗怀雅_2.png) | 2020 × 1626 |
| ak-e2-171.webp | 明日方舟 | 华法琳 · 精二 | [公开图片来源](https://media.prts.wiki/7/77/立绘_华法琳_2.png) | 2023 × 1432 |
| ak-e2-326.webp | 明日方舟 | 格劳克斯 · 精二 | [公开图片来源](https://media.prts.wiki/4/45/立绘_格劳克斯_2.png) | 2066 × 2246 |
| lily.webp | 鸣潮 | 莉莉 · 初版 | [AI 辅助 · 形象参考](https://wutheringwaves.kurogames.com/static4.0/assets/lily-68b9efef.webp) | 1774 × 887 |
| yae.webp | 原神 | 八重神子 · 初版 | [AI 辅助 · 形象参考](https://patchwiki.biligame.com/images/ys/3/3d/hy9x8mzx00o8oj5iysddzh36r460eo5.png) | 512 × 512 |
| acheron.webp | 崩坏：星穹铁道 | 黄泉 · 初版 | [AI 辅助 · 形象参考](https://patchwiki.biligame.com/images/sr/7/71/fud590c54lodhhcj2bji0zucih5dzm5.png) | 512 × 512 |
| ellen.webp | 绝区零 | 艾莲 · 初版 | [AI 辅助 · 形象参考](https://patchwiki.biligame.com/images/zzz/b/b1/0zf0pp4ougzv7n6rnvimn1bckp9ywdx.png) | 512 × 512 |
| firefly.webp | 崩坏：星穹铁道 | 流萤 · 初版 | [AI 辅助 · 形象参考](https://patchwiki.biligame.com/images/sr/d/d3/k7g0ja362py1shisgib2uxl5s5kzbfw.png) | 512 × 512 |

早期 AI 辅助制作的贴纸包括 莉莉 · 花语、白百合、八重神子 · 小狐、春樱、雷电将军 · 团子、蝶翼、星芒。

银湾廿七、巷口留声、鸢尾长廊、钛翼切流、汐岬归鹤、蓝晒藏叶、落日环游、都会金阶的 40 个分面图案和 32 张独立贴纸均以项目内矢量路径绘制。源码见 src/data/motifs/atelier 和 tools/atelier.ts。

原创 SVG 装饰包括 月下百合、晚樱、朱梅枝、椿红、蔷薇印记、洛水牡丹、紫鸢尾、金丝菊、枫火、蝶兰、翠竹、藤萝、柳梢、四叶心、芙蕖、秋扇、蓝闪蝶、月神蛾、碧蜻蜓、火纹凤蝶、丹顶锦鲤、白鹤、夜巡鲨、鲸歌、朱雀、虹羽、银隼、青龙、圣翼、夜翼、狐面、月见猫、弦月、日蚀、北辰、糖果彗星、北斗七星、土星环、太阳神、极夜星芒、蔷薇王冠、迷梦之镜、花窗吊坠、碧泪、流沙、梦境之匙、银蛛、绯红之心、浪涌、雪顶朝阳、金云、赤焰、闪击、霜花、水晶簇、涟滴、金梅折扇、朱伞、灯祭、结缘、鸟居、花风车、花御守、琉璃风铃、监听耳机、磁带回放、黑胶舞池、频谱、心跳、双音符、低音炮、合成器、分子键、双螺旋、电子云、阵列、色散、晶片、全息方块、光圈、涡轮、锻造轮毂、红线转速、终点旗、切弯、领跑者、风驰、起跑灯、眨眼猫、绒耳兔、团子熊、小红狐、极地快递、羊咩、小柴、水母糖、交叉方格旗、廿七号圆标、维修区识别条、飞轮月桂、高压喷罐、怪笑花、疾书箭头、街头音箱、鸢尾花冠、珐琅蜻蜓、金藤卷草、孔雀翎眼、斜切锁扣、矢量风扇、层叠风腮、蜂格风口、卷浪潮头、朱顶归鹤、松岬流云、折纸帆舟、羽蕨标本、银莲花影、草甸穗序、桉叶双枝、升空舱、行星唱片、环游航标、落日沙丘、晨光扇窗、都会尖塔、流金风翼、黑曜八角窗。

### 游戏贴纸与徽记

贴纸原图来自库街区、米游社、官网、维基等公开页面，权利归相关权利人。图片按原始细节优化透明区域和文件格式，小图适宜点缀。尺寸为目录内使用的像素尺寸。

| 文件 | 作品 | 装饰 | 尺寸 |
| --- | --- | --- | --- |
| wu-chibi-9-11.webp | 鸣潮 | [丹瑾 · 开心](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E5%BC%80%E5%BF%83.png) | 146 × 150 |
| gi-pack-29-14.webp | 原神 | [芙宁娜 · 星光](https://patchwiki.biligame.com/images/ys/3/36/bh3wboiltv90d5rqq1p9eeu99e1c4pu.png) | 246 × 250 |
| hsr-chibi-2118.webp | 崩坏：星穹铁道 | [流萤 · 也挺好](https://bbs-static.miyoushe.com/static/2024/06/19/f7d6b0099c022d557d12c6662b132406_7125757908673767353.png) | 140 × 128 |
| zzz-chibi-2455.webp | 绝区零 | [星见雅 · 啊？](https://bbs-static.miyoushe.com/static/2025/02/07/2ad0596a2cc690c66a1e17df02cdaf5c_8167119179621998381.png) | 901 × 994 |
| hi3-chibi-2904.webp | 崩坏3 | [爱莉希雅 · 嗯哼](https://bbs-static.miyoushe.com/static/2026/01/30/e5b372060b546796d64616fb26a9bb3b_3632607112533878663.png) | 131 × 121 |
| wu-sigil-aero.webp | 鸣潮 | [气动 · 属性](https://wuwatracker.com/_next/static/media/aero.900082bc.webp) | 96 × 96 |
| gi-sigil-cryo.webp | 原神 | [冰元素](https://patchwiki.biligame.com/images/ys/9/98/5g6eg7a5hdyk2izxrhqg6suphjh983u.png) | 384 × 386 |
| hsr-sigil-physical.webp | 崩坏：星穹铁道 | [物理属性](https://patchwiki.biligame.com/images/sr/a/a2/2o1o4copdqpu39dearrxxrwiy2cvnlc.png) | 251 × 250 |
| zzz-logo-26.webp | 绝区零 | [简·杜 · 徽记](https://patchwiki.biligame.com/images/zzz/1/15/c0utyfbcfu5639l9c6q13ptrat98q7i.png) | 189 × 189 |
| hi3-sigil-121940-8.webp | 崩坏3 | [圣仪装·今样 · 纹章](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110718015317056.png) | 77 × 77 |
| wu-chibi-9-9.webp | 鸣潮 | [丹瑾 · 好的](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E5%A5%BD%E7%9A%84.png) | 148 × 144 |
| gi-pack-26-13.webp | 原神 | [芙宁娜 · 水幕](https://patchwiki.biligame.com/images/ys/3/3e/j70rje0fxrofez94max4p4kgapwbehe.png) | 227 × 252 |
| hsr-chibi-2117.webp | 崩坏：星穹铁道 | [流萤 · 没钱](https://bbs-static.miyoushe.com/static/2024/06/19/c638e43d0e2701e8f3e29a82dfd659fe_7613886348305980822.png) | 139 × 132 |
| zzz-chibi-2454.webp | 绝区零 | [星见雅 · 满足](https://bbs-static.miyoushe.com/static/2025/02/07/5b5bed2da952a02dd64f5d454787e540_2296647617608585144.png) | 893 × 991 |
| hi3-chibi-1110.webp | 崩坏3 | [爱莉希雅 · 比心](https://upload-bbs.mihoyo.com/upload/2022/09/20/e922be8e9ca4d6009c65cf313ccd8a5b_1168673642173283999.png) | 121 × 116 |
| wu-sigil-havoc.webp | 鸣潮 | [湮灭 · 属性](https://wuwatracker.com/_next/static/media/havoc.34c0a637.webp) | 96 × 96 |
| hsr-sigil-imaginary.webp | 崩坏：星穹铁道 | [虚数属性](https://patchwiki.biligame.com/images/sr/f/f1/qz3etcbkkotdyqz6athrayucev2fjup.png) | 248 × 256 |
| zzz-bangboo-01.webp | 绝区零 | [艾瑞儿](https://patchwiki.biligame.com/images/zzz/9/97/hg47v9cprw9wuygbumz85y87g6n1r2p.png) | 359 × 422 |
| hi3-sigil-121941-27.webp | 崩坏3 | [第六夜想曲 · 纹章](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110718095225932.png) | 78 × 77 |
| wu-chibi-9-10.webp | 鸣潮 | [丹瑾 · 别惹我](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E5%88%AB%E6%83%B9%E6%88%91.png) | 143 × 150 |
| gi-pack-28-02.webp | 原神 | [芙宁娜 · 微笑](https://patchwiki.biligame.com/images/ys/3/33/auqevvp4ayda4m1a2z3obsn28vazyyn.png) | 226 × 250 |
| hsr-chibi-2018.webp | 崩坏：星穹铁道 | [黄泉 · 吃桃](https://bbs-static.miyoushe.com/static/2024/03/28/3ec02e8a4b0b13af8bed2e5e1838afd0_7114000594056578371.png) | 141 × 139 |
| zzz-chibi-2263.webp | 绝区零 | [艾莲 · 嫌弃](https://bbs-static.miyoushe.com/static/2024/09/29/881cf25b2348fe1b362c9152203f39b9_7878740238015669678.png) | 639 × 731 |
| hi3-chibi-1064.webp | 崩坏3 | [爱莉希雅 · 嘿嘿](https://upload-bbs.mihoyo.com/upload/2022/08/25/c813bffefcf348499f33e2e6a04eb40e_1674818292141653470.png) | 110 × 112 |
| wu-sigil-spectro.webp | 鸣潮 | [衍射 · 属性](https://wuwatracker.com/_next/static/media/spectro.ad372b81.webp) | 96 × 96 |
| hsr-sigil-lightning.webp | 崩坏：星穹铁道 | [雷属性](https://patchwiki.biligame.com/images/sr/a/af/d4ir47gfh350ui9a5spdw95ydfgvoki.png) | 214 × 247 |
| zzz-bangboo-04.webp | 绝区零 | [芽芽](https://patchwiki.biligame.com/images/zzz/7/7c/kqll4ffxwuiv4lcf69gmli2etsc78qf.png) | 380 × 505 |
| hi3-sigil-121942-26.webp | 崩坏3 | [原罪猎人 · 纹章](https://uploadstatic.mihoyo.com/contentweb/20191107/2019110718144718296.png) | 77 × 77 |
| wu-chibi-6-1.webp | 鸣潮 | [秧秧 · 给你心心](https://web-static.kurobbs.com/resource/prod/emotions/emoji/6/%E7%A7%A7%E7%A7%A7-%E7%BB%99%E4%BD%A0%E5%BF%83%E5%BF%83.png) | 459 × 492 |
| gi-pack-28-04.webp | 原神 | [芙宁娜 · 礼帽](https://patchwiki.biligame.com/images/ys/3/32/ijmbb0ufz3j5f0mrw1x5746y8eahukq.png) | 222 × 250 |
| hsr-chibi-2017.webp | 崩坏：星穹铁道 | [黄泉 · 流泪](https://bbs-static.miyoushe.com/static/2024/03/28/31a28f284bf9be6e38915547144477d7_949521742665742194.png) | 132 × 137 |
| zzz-chibi-2262.webp | 绝区零 | [艾莲 · 嘘](https://bbs-static.miyoushe.com/static/2024/09/29/26648617ca517e107a081c8746c9e545_4222233884412325608.png) | 1061 × 902 |
| hi3-chibi-2528.webp | 崩坏3 | [琪亚娜 · 贴贴](https://bbs-static.miyoushe.com/static/2025/03/21/c97650d3bf45098640bf29e9b1a54d78_5824094676967767390.png) | 140 × 118 |
| wu-sigil-glacio.webp | 鸣潮 | [冷凝 · 属性](https://wuwatracker.com/_next/static/media/glacio.28c28ae5.webp) | 96 × 96 |
| hsr-sigil-wind.webp | 崩坏：星穹铁道 | [风属性](https://patchwiki.biligame.com/images/sr/a/af/1tchvq50ocl0sl6zysxse86vy9bjxey.png) | 211 × 212 |
| zzz-bangboo-18.webp | 绝区零 | [鲨牙布](https://patchwiki.biligame.com/images/zzz/b/be/fpejjeg198frwa0wdqoex9comkqjxd3.png) | 396 × 449 |
| wu-chibi-6-3.webp | 鸣潮 | [秧秧 · 害羞](https://web-static.kurobbs.com/resource/prod/emotions/emoji/6/%E7%A7%A7%E7%A7%A7-%E5%AE%B3%E7%BE%9E.png) | 493 × 468 |
| gi-chibi-1847.webp | 原神 | [芙宁娜 · 好好笑](https://patchwiki.biligame.com/images/ys/1/1c/dfx5z399thbgw8medo9895k6qlio2a2.png) | 219 × 250 |
| hsr-chibi-1557.webp | 崩坏：星穹铁道 | [卡芙卡 · 嘘](https://bbs-static.miyoushe.com/static/2023/07/11/9014591729dd19ab99aca0baab4a43b3_7725247739019076707.png) | 134 × 140 |
| zzz-chibi-2252.webp | 绝区零 | [简·杜 · 偷偷摸摸](https://bbs-static.miyoushe.com/static/2024/09/29/3f5681bfe94515380cad8808aa7dd46f_7752260648978178715.png) | 722 × 713 |
| hi3-chibi-1302.webp | 崩坏3 | [雷电芽衣 · 触碰](https://upload-bbs.miyoushe.com/upload/2023/02/15/d489a8dae737c09beddfa8bf4fe74b6a_7769580441324000212.png) | 144 × 140 |
| wu-sigil-fusion.webp | 鸣潮 | [热熔 · 属性](https://wuwatracker.com/_next/static/media/fusion.6a59d6b9.webp) | 96 × 96 |
| hsr-sigil-ice.webp | 崩坏：星穹铁道 | [冰属性](https://patchwiki.biligame.com/images/sr/e/eb/j8g3rg64n5omh3ccfxvw1nd5o66vn0f.png) | 202 × 238 |
| zzz-bangboo-36.webp | 绝区零 | [恶魔布](https://patchwiki.biligame.com/images/zzz/4/4f/ppjpy4g8unljvgy4j3n24ovwcp9kx4g.png) | 407 × 448 |
| wu-chibi-6-4.webp | 鸣潮 | [秧秧 · 喝饮料](https://web-static.kurobbs.com/resource/prod/emotions/emoji/6/%E7%A7%A7%E7%A7%A7-%E5%96%9D%E9%A5%AE%E6%96%99.png) | 474 × 488 |
| gi-pack-51-11.webp | 原神 | [芙宁娜 · 惊喜](https://patchwiki.biligame.com/images/ys/4/4e/06trmx45vv2fhrejw1ezri0c3932is8.png) | 217 × 245 |
| hsr-chibi-1555.webp | 崩坏：星穹铁道 | [卡芙卡 · 爆炸](https://bbs-static.miyoushe.com/static/2023/07/11/c26049786bada1fcf01be3b131bfef74_6478633253186512901.png) | 143 × 132 |
| zzz-chibi-2253.webp | 绝区零 | [简·杜 · 得逞](https://bbs-static.miyoushe.com/static/2024/09/29/d6dd59ab9295b28270dbd067d6d987ae_5401562951134756725.png) | 738 × 692 |
| hi3-chibi-1303.webp | 崩坏3 | [雷电芽衣 · 凉意](https://upload-bbs.miyoushe.com/upload/2023/02/15/753321cc25239ae0225cd0ce972e4289_5171433593688586720.png) | 131 × 132 |
| wu-sigil-electro.webp | 鸣潮 | [导电 · 属性](https://wuwatracker.com/_next/static/media/electro.ddb87cf4.webp) | 96 × 96 |
| hsr-sigil-quantum.webp | 崩坏：星穹铁道 | [量子属性](https://patchwiki.biligame.com/images/sr/c/ce/92m0ab9ierpdudoxvgi6my1ln0t0fqz.png) | 178 × 256 |
| zzz-logo-01.webp | 绝区零 | [狡兔屋 · 徽记](https://patchwiki.biligame.com/images/zzz/7/78/onhotxuabo7nmat4ph8t31g82gar3iq.png) | 382 × 385 |
| wu-chibi-6-5.webp | 鸣潮 | [秧秧 · 你好呀](https://web-static.kurobbs.com/resource/prod/emotions/emoji/6/%E7%A7%A7%E7%A7%A7-%E4%BD%A0%E5%A5%BD%E5%91%80.png) | 493 × 448 |
| gi-chibi-3125.webp | 原神 | [芙宁娜 · 手忙脚乱](https://bbs-static.miyoushe.com/static/2026/07/17/457623a463f45b12a53bbb2c423336b1_6625590731434546103.png) | 130 × 114 |
| hsr-chibi-1556.webp | 崩坏：星穹铁道 | [卡芙卡 · 来电](https://bbs-static.miyoushe.com/static/2023/07/11/5feaa0e288d9add277eaeb3f3ed1e643_8521468816037109101.png) | 124 × 137 |
| zzz-chibi-2240.webp | 绝区零 | [妮可·德玛拉 · hi~](https://bbs-static.miyoushe.com/static/2024/09/29/ed05c960433979e9a03fc4b7548d210c_6190039552838538546.png) | 778 × 760 |
| hi3-chibi-1306.webp | 崩坏3 | [雷电芽衣 · 小菜一碟](https://upload-bbs.miyoushe.com/upload/2023/02/15/91176fab6b90b759ae89cc61519dabb4_5913005680574880197.png) | 126 × 142 |
| wu-sigil-1.webp | 鸣潮 | [冷凝 · 白徽](https://wutheringwaves.kurogames.com/static4.0/assets/attribute-bg1-1ca1ebcc.png) | 83 × 96 |
| hsr-sigil-fire.webp | 崩坏：星穹铁道 | [火属性](https://patchwiki.biligame.com/images/sr/2/2e/775ydtt0xi9c50kkxob93a1km9uzkl0.png) | 169 × 236 |
| zzz-logo-02.webp | 绝区零 | [白祇重工 · 徽记](https://patchwiki.biligame.com/images/zzz/1/16/lfdunyr33x4ah36h6t9k6foonp5qqh5.png) | 384 × 394 |
| wu-chibi-6-6.webp | 鸣潮 | [秧秧 · 呜呜呜](https://web-static.kurobbs.com/resource/prod/emotions/emoji/6/%E7%A7%A7%E7%A7%A7-%E5%91%9C%E5%91%9C%E5%91%9C.png) | 439 × 477 |
| gi-chibi-3126.webp | 原神 | [芙宁娜 · 想一想](https://bbs-static.miyoushe.com/static/2026/07/17/7b6597696bad92d5a7acaf70a94eb8ef_3772738791046315214.png) | 123 × 109 |
| hsr-chibi-863.webp | 崩坏：星穹铁道 | [三月七 · 开心](https://img-static.mihoyo.com/communityweb/upload/66f5c4854e9212e50fae7aeb97995a73.png) | 136 × 126 |
| zzz-chibi-1820.webp | 绝区零 | [妮可·德玛拉 · 哈哈](https://bbs-static.miyoushe.com/static/2023/11/16/232b6fd4f34212bd5f8f854b821b51ca_8087743279879108307.png) | 144 × 144 |
| hi3-chibi-1304.webp | 崩坏3 | [雷电芽衣 · 拿捏](https://upload-bbs.miyoushe.com/upload/2023/02/15/c3c06910e764dab78614ea9c79b3b2c8_1528407735540566099.png) | 142 × 120 |
| wu-sigil-4.webp | 鸣潮 | [湮灭 · 白徽](https://wutheringwaves.kurogames.com/static4.0/assets/attribute-bg4-e64cfd64.png) | 79 × 84 |
| hsr-sigil-harmony-white.webp | 崩坏：星穹铁道 | [同谐 · 白徽](https://patchwiki.biligame.com/images/sr/4/44/hdfq7d3wf9spz0pjcu7xskvfa31so5z.png) | 121 × 122 |
| zzz-logo-03.webp | 绝区零 | [维多利亚家政 · 徽记](https://patchwiki.biligame.com/images/zzz/5/5b/6l435scbds40g5gx6a563v80dkd4efv.png) | 387 × 370 |
| wu-chibi-7-1.webp | 鸣潮 | [白芷 · 记下来](https://web-static.kurobbs.com/resource/prod/emotions/emoji/7/%E7%99%BD%E8%8E%B2-%E8%AE%B0%E4%B8%8B%E6%9D%A5.png) | 441 × 474 |
| gi-pack-21-09.webp | 原神 | [胡桃 · 说唱](https://patchwiki.biligame.com/images/ys/7/79/rgfauftsfvfry4tv2qwu3xyes09cgky.png) | 332 × 324 |
| hsr-chibi-861.webp | 崩坏：星穹铁道 | [三月七 · 加油](https://img-static.mihoyo.com/communityweb/upload/8aee1ff2c6508b43813237163cacec1c.png) | 130 × 117 |
| zzz-chibi-2698.webp | 绝区零 | [零号·安比 · 翻脸](https://bbs-static.miyoushe.com/static/2025/07/21/e95038fcd1d39c56820380a1552d1e24_6068816559759292800.png) | 134 × 133 |
| hi3-chibi-1305.webp | 崩坏3 | [雷电芽衣 · 停](https://upload-bbs.miyoushe.com/upload/2023/02/15/321ab1d910f7f645a5fa465c8cc4072c_7942064936596225599.png) | 118 × 134 |
| hsr-sigil-elation.webp | 崩坏：星穹铁道 | [欢愉 · 命途](https://patchwiki.biligame.com/images/sr/a/aa/gse35wgmdf4qnj79bo13x245qvc7fop.png) | 116 × 115 |
| zzz-logo-06.webp | 绝区零 | [H.S.O.S.6 · 徽记](https://patchwiki.biligame.com/images/zzz/9/9c/kb4thame3a71dqy6s5604inixk3gl62.png) | 439 × 380 |
| wu-chibi-7-2.webp | 鸣潮 | [白芷 · 啊？](https://web-static.kurobbs.com/resource/prod/emotions/emoji/7/%E7%99%BD%E8%8E%B2-%E5%95%8A%EF%BC%9F.png) | 463 × 459 |
| gi-pack-05-04.webp | 原神 | [胡桃 · 幽灵夜游](https://patchwiki.biligame.com/images/ys/d/da/9ct4til6azhtcok0vzplq9pd52fp6xc.png) | 248 × 247 |
| hsr-chibi-1472.webp | 崩坏：星穹铁道 | [银狼 · 有了](https://bbs-static.miyoushe.com/static/2023/05/31/68323407b6af468cd1b80109783f9e89_983886735489491202.png) | 142 × 137 |
| zzz-chibi-2697.webp | 绝区零 | [零号·安比 · 托腮](https://bbs-static.miyoushe.com/static/2025/07/21/847ddcfb8bbeb52f04ebbb1eb4aa66b9_4009173511609349813.png) | 116 × 133 |
| hi3-chibi-2913.webp | 崩坏3 | [雷电芽衣 · 包饺子](https://bbs-static.miyoushe.com/static/2026/01/30/1b35b89903534abde349226986b7dfc1_2943989290378796809.png) | 136 × 93 |
| hsr-sigil-elation-white.webp | 崩坏：星穹铁道 | [欢愉 · 白徽](https://patchwiki.biligame.com/images/sr/c/c0/fos2s6yz4pgserv5qh7p61xe8khpns1.png) | 116 × 114 |
| zzz-logo-07.webp | 绝区零 | [刑侦特勤组 · 徽记](https://patchwiki.biligame.com/images/zzz/4/48/pp2eur33vlef88dybxxqz04nx3gpb50.png) | 432 × 413 |
| wu-chibi-7-4.webp | 鸣潮 | [白芷 · 察觉](https://web-static.kurobbs.com/resource/prod/emotions/emoji/7/%E7%99%BD%E8%8E%B2-%E5%AF%9F%E8%A7%89.png) | 442 × 478 |
| gi-chibi-621.webp | 原神 | [胡桃 · 爱心](https://patchwiki.biligame.com/images/ys/5/53/cooexqnopgfmj4lsrq0xq3x5fz4z413.png) | 229 × 239 |
| hsr-chibi-1471.webp | 崩坏：星穹铁道 | [银狼 · 撤回](https://bbs-static.miyoushe.com/static/2023/05/31/0e35415058aeff4b770ecd579a26b97f_321923979100135920.png) | 135 × 143 |
| zzz-chibi-2451.webp | 绝区零 | [月城柳 · 监督](https://bbs-static.miyoushe.com/static/2025/02/07/849760d49b133552d2decc987cc8f390_815945672820799868.png) | 884 × 901 |
| hi3-chibi-1622.webp | 崩坏3 | [希儿 · 开心](https://bbs-static.miyoushe.com/static/2023/07/19/17df6baecfe604236f703f3fb72da6b6_6489162465657640091.png) | 120 × 120 |
| hsr-sigil-harmony.webp | 崩坏：星穹铁道 | [同谐 · 命途](https://patchwiki.biligame.com/images/sr/4/44/7pt0pewdfnfnsnmt97sdypysp3yawgu.png) | 109 × 110 |
| zzz-logo-08.webp | 绝区零 | [卡吕冬之子 · 徽记](https://patchwiki.biligame.com/images/zzz/d/d1/l9dllrye5iv8ca2tzwvtqs1hi22q4rx.png) | 391 × 425 |
| wu-chibi-7-5.webp | 鸣潮 | [白芷 · 点头](https://web-static.kurobbs.com/resource/prod/emotions/emoji/7/%E7%99%BD%E8%8E%B2-%E7%82%B9%E5%A4%B4.png) | 475 × 436 |
| gi-pack-05-06.webp | 原神 | [胡桃 · 闪耀](https://patchwiki.biligame.com/images/ys/5/5a/k25kz8tnv2bindxn8zu7kaayfltm2d5.png) | 224 × 248 |
| hsr-chibi-2373.webp | 崩坏：星穹铁道 | [银狼 · 干嘛](https://bbs-static.miyoushe.com/static/2024/12/04/2b4d005c528ee4b51da394899f8025fd_3529972885399131670.png) | 131 × 138 |
| zzz-chibi-2450.webp | 绝区零 | [月城柳 · 推眼镜](https://bbs-static.miyoushe.com/static/2025/02/07/e688db9f7493fae56f5eac9b10a0d37d_3000143231784234461.png) | 911 × 821 |
| hi3-chibi-1898.webp | 崩坏3 | [符华 · 吃我一拳](https://bbs-static.miyoushe.com/static/2023/12/22/31510c5c4e8470c4bb1a52a2e58f4025_3644572477790563176.png) | 123 × 123 |
| hsr-sigil-remembrance.webp | 崩坏：星穹铁道 | [记忆 · 命途](https://patchwiki.biligame.com/images/sr/f/fd/7wedb1qaloeq03o540v1ii6nfj0lsz5.png) | 110 × 109 |
| zzz-logo-09.webp | 绝区零 | [天琴座 · 徽记](https://patchwiki.biligame.com/images/zzz/d/d3/48t5gc6jjn8fdqsdxf8i1xh2fqiouhm.png) | 446 × 434 |
| wu-chibi-7-8.webp | 鸣潮 | [白芷 · 走了](https://web-static.kurobbs.com/resource/prod/emotions/emoji/7/%E7%99%BD%E8%8E%B2-%E8%B5%B0%E4%BA%86.png) | 432 × 477 |
| gi-chibi-1173.webp | 原神 | [胡桃 · 抱](https://upload-bbs.mihoyo.com/upload/2022/11/11/fa664e27f742c7224926c5e1ba6e8613_7199950139546369571.png) | 142 × 141 |
| hsr-chibi-3006.webp | 崩坏：星穹铁道 | [银狼LV.999 · 酷](https://bbs-static.miyoushe.com/static/2026/04/27/d7ee96e332428198a0512bf5536b3d85_2281110730589886164.png) | 133 × 123 |
| zzz-chibi-2688.webp | 绝区零 | [仪玄 · 闻闻](https://bbs-static.miyoushe.com/static/2025/07/21/9fe1f196d085ab38f3b5beac0b87283c_3801777337549158686.png) | 133 × 122 |
| hi3-chibi-1897.webp | 崩坏3 | [符华 · 白衣渡江](https://bbs-static.miyoushe.com/static/2023/12/22/e9623593111b5eafacc46ac294b9de53_4993088917027729609.png) | 136 × 110 |
| hsr-sigil-remembrance-white.webp | 崩坏：星穹铁道 | [记忆 · 白徽](https://patchwiki.biligame.com/images/sr/0/05/o4xwk1ns6t3e2piqa2uz3ay976u21j9.png) | 110 × 109 |
| zzz-logo-10.webp | 绝区零 | [反舌鸟 · 徽记](https://patchwiki.biligame.com/images/zzz/c/c0/gk5yaapdh0htpufwwad0xq4hphfmx9c.png) | 360 × 425 |
| wu-chibi-7-3.webp | 鸣潮 | [白芷 · 不爽](https://web-static.kurobbs.com/resource/prod/emotions/emoji/7/%E7%99%BD%E8%8E%B2-%E4%B8%8D%E7%88%BD.png) | 485 × 469 |
| gi-chibi-1168.webp | 原神 | [胡桃 · 酷](https://upload-bbs.mihoyo.com/upload/2022/11/11/c9c0e8c58cb0903ae2328287f5f8f967_461278183372971024.png) | 131 × 142 |
| hsr-chibi-3106.webp | 崩坏：星穹铁道 | [知更鸟 · 派对](https://bbs-static.miyoushe.com/static/2026/07/15/4b97553d3d6e1f506e79caf9a11b52ff_7832246239974006657.png) | 135 × 138 |
| zzz-chibi-2230.webp | 绝区零 | [朱鸢 · 愣住](https://bbs-static.miyoushe.com/static/2024/09/29/2bacd3b67db7f735391753336cdf7683_8684218438430545837.png) | 720 × 723 |
| hi3-chibi-718.webp | 崩坏3 | [布洛妮娅 · 闪亮](https://img-static.mihoyo.com/communityweb/upload/66b5f8fa53c0515e343786f447fd34a0.png) | 132 × 144 |
| hsr-sigil-nihility.webp | 崩坏：星穹铁道 | [虚无 · 命途](https://patchwiki.biligame.com/images/sr/5/54/rn3ydeok0qrr7uvth66mjwncyuan4xq.png) | 107 × 106 |
| zzz-logo-12.webp | 绝区零 | [怪啖屋 · 徽记](https://patchwiki.biligame.com/images/zzz/f/f6/inoc2p87tqbv5et0xml4zhguwno089v.png) | 378 × 384 |
| wu-chibi-8-1.webp | 鸣潮 | [炽霞 · 加油](https://web-static.kurobbs.com/resource/prod/emotions/emoji/8/%E7%82%BD%E9%9C%9E-%E5%8A%A0%E6%B2%B9.png) | 473 × 459 |
| gi-pack-13-10.webp | 原神 | [八重神子 · 轻笑](https://patchwiki.biligame.com/images/ys/c/c6/84grbo5ul9kko2fcy8qbl6lb6gxp2jc.png) | 250 × 247 |
| hsr-chibi-3105.webp | 崩坏：星穹铁道 | [知更鸟 · 是我呀](https://bbs-static.miyoushe.com/static/2026/07/15/3ca2172ca09a11914be331701ce1867c_6231525843673369589.png) | 135 × 137 |
| zzz-chibi-2229.webp | 绝区零 | [朱鸢 · 认真](https://bbs-static.miyoushe.com/static/2024/09/29/87bb42275e31fb6710f69d0838d7d925_9191980739436167628.png) | 741 × 689 |
| hi3-chibi-1071.webp | 崩坏3 | [布洛妮娅 · 加油](https://upload-bbs.mihoyo.com/upload/2022/08/25/20b1fc9016991aeff7e31ff3df0ac3f2_723572555953477086.png) | 94 × 95 |
| hsr-sigil-nihility-white.webp | 崩坏：星穹铁道 | [虚无 · 白徽](https://patchwiki.biligame.com/images/sr/0/09/e0yaq82cik9u37212zmom17blkqw7nd.png) | 107 × 106 |
| zzz-bangboo-28.webp | 绝区零 | [寻宝布](https://patchwiki.biligame.com/images/zzz/c/c8/s3or0jgz4wmpylcuz5iqfbdg74frfl0.png) | 347 × 476 |
| wu-chibi-8-2.webp | 鸣潮 | [炽霞 · 大笑](https://web-static.kurobbs.com/resource/prod/emotions/emoji/8/%E7%82%BD%E9%9C%9E-%E5%A4%A7%E7%AC%91.png) | 468 × 474 |
| gi-pack-13-11.webp | 原神 | [八重神子 · 阅读](https://patchwiki.biligame.com/images/ys/a/a2/gzrqqu14fso1leru3vema6s88jl0l26.png) | 252 × 242 |
| hsr-chibi-3104.webp | 崩坏：星穹铁道 | [知更鸟 · 哼](https://bbs-static.miyoushe.com/static/2026/07/15/f40be872bd1b73a552869898826bc788_6286519427633336380.png) | 134 × 137 |
| zzz-chibi-2460.webp | 绝区零 | [耀嘉音 · 亮晶晶](https://bbs-static.miyoushe.com/static/2025/02/07/b0a63fa7228502887c56dc0c577b39c2_6188624021399462392.png) | 981 × 831 |
| hi3-chibi-2899.webp | 崩坏3 | [丽塔 · 真可爱](https://bbs-static.miyoushe.com/static/2026/01/30/c357edbc905a0ce3cdcfc10984c49140_7381570550159599419.png) | 116 × 111 |
| hsr-sigil-preservation.webp | 崩坏：星穹铁道 | [存护 · 命途](https://patchwiki.biligame.com/images/sr/e/ee/r73gh23ugwx24ia2kxuff3ao9svpzkc.png) | 106 × 115 |
| zzz-bangboo-07.webp | 绝区零 | [艾丝弥小姐](https://patchwiki.biligame.com/images/zzz/3/3f/c2a4ho9uslbavhg8crkghdunqpc6tla.png) | 345 × 445 |
| wu-chibi-8-3.webp | 鸣潮 | [炽霞 · 呆住](https://web-static.kurobbs.com/resource/prod/emotions/emoji/8/%E7%82%BD%E9%9C%9E-%E5%91%86%E4%BD%8F.png) | 482 × 472 |
| gi-pack-24-16.webp | 原神 | [八重神子 · 祈福](https://patchwiki.biligame.com/images/ys/9/91/3fgbj6fi8xvgfo70aoc2nfk5umfbycv.png) | 241 × 248 |
| hsr-chibi-1730.webp | 崩坏：星穹铁道 | [镜流 · 惆怅](https://bbs-static.miyoushe.com/static/2023/10/07/01d70a40da821b37da8055874957bc9d_7369251544892264357.png) | 142 × 134 |
| zzz-chibi-2461.webp | 绝区零 | [耀嘉音 · 补口红](https://bbs-static.miyoushe.com/static/2025/02/07/a25654f6d21c88890217b0fda4f20ee6_4754801942191803731.png) | 967 × 936 |
| hi3-chibi-2900.webp | 崩坏3 | [丽塔 · 解决了](https://bbs-static.miyoushe.com/static/2026/01/30/14717e92a3be0b02c0b494b4f39fd493_9193151238408938742.png) | 115 × 107 |
| hsr-sigil-preservation-white.webp | 崩坏：星穹铁道 | [存护 · 白徽](https://patchwiki.biligame.com/images/sr/3/33/jr7471ce42hduwswhrcbpdsa2zw8xlr.png) | 106 × 115 |
| zzz-bangboo-17.webp | 绝区零 | [左轮布](https://patchwiki.biligame.com/images/zzz/9/92/a8a44pdnfvaik09yw0twyjk444791xb.png) | 339 × 529 |
| wu-chibi-8-5.webp | 鸣潮 | [炽霞 · 苦恼](https://web-static.kurobbs.com/resource/prod/emotions/emoji/8/%E7%82%BD%E9%9C%9E-%E8%8B%A6%E6%81%BC.png) | 474 × 468 |
| gi-chibi-800.webp | 原神 | [八重神子 · 嗤笑](https://patchwiki.biligame.com/images/ys/8/80/ct7v4xg1i8mko6avq4z59i3xu8vk4l3.png) | 237 × 252 |
| hsr-chibi-1729.webp | 崩坏：星穹铁道 | [镜流 · 喝茶](https://bbs-static.miyoushe.com/static/2023/10/07/5f51ed773afa3bfc1e9ae27b0bf3cd60_336916127128913071.png) | 141 × 128 |
| zzz-chibi-2251.webp | 绝区零 | [凯撒·金 · 登场](https://bbs-static.miyoushe.com/static/2024/09/29/a6335bcce99f7f4c626ee736a45517c5_5157046641541109423.png) | 99 × 119 |
| hi3-chibi-567.webp | 崩坏3 | [八重樱 · 喜欢](https://img-static.mihoyo.com/communityweb/upload/465c49650af4a2fdfe3367313123ccee.png) | 144 × 144 |
| hsr-sigil-destruction.webp | 崩坏：星穹铁道 | [毁灭 · 命途](https://patchwiki.biligame.com/images/sr/7/7f/kvh5z0if6rt0z8c03bkzywkhs9ymito.png) | 110 × 104 |
| zzz-bangboo-34.webp | 绝区零 | [飞靶布](https://patchwiki.biligame.com/images/zzz/d/df/1ec6c1b64wl20h5l4flnip51r0s9w1m.png) | 333 × 478 |
| wu-chibi-8-7.webp | 鸣潮 | [炽霞 · 羡慕](https://web-static.kurobbs.com/resource/prod/emotions/emoji/8/%E7%82%BD%E9%9C%9E-%E7%BE%A1%E6%85%95.png) | 476 × 464 |
| gi-chibi-803.webp | 原神 | [八重神子 · 坏笑](https://patchwiki.biligame.com/images/ys/9/97/s4uqo60bkawrs8wtnz749xsuy5hgcz6.png) | 232 × 251 |
| hsr-chibi-1925.webp | 崩坏：星穹铁道 | [花火 · 点火](https://bbs-static.miyoushe.com/static/2024/01/31/f8a6716e3f0ab4d3235fbb8fd50e481f_2873815640813891077.png) | 141 × 141 |
| zzz-chibi-2003.webp | 绝区零 | [安比 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/3d1687e289addc7611eba2c8585f4a9f_5782304423493346054.png) | 131 × 133 |
| hi3-chibi-673.webp | 崩坏3 | [八重樱 · 登场](https://img-static.mihoyo.com/communityweb/upload/6fcfa9560abb8ce26cddf54526aba76b.png) | 116 × 135 |
| hsr-sigil-destruction-white.webp | 崩坏：星穹铁道 | [毁灭 · 白徽](https://patchwiki.biligame.com/images/sr/5/52/132vc5qvjhae5zis2eifcflz0kbdpj3.png) | 110 × 104 |
| zzz-bangboo-09.webp | 绝区零 | [罗宾](https://patchwiki.biligame.com/images/zzz/0/0a/0x3ystguvt9qaam81pidfo47r7xbptb.png) | 332 × 483 |
| wu-chibi-8-8.webp | 鸣潮 | [炽霞 · 疑惑](https://web-static.kurobbs.com/resource/prod/emotions/emoji/8/%E7%82%BD%E9%9C%9E-%E7%96%91%E6%83%91.png) | 476 × 470 |
| gi-chibi-2470.webp | 原神 | [雷电将军 · 喝茶](https://patchwiki.biligame.com/images/ys/8/8f/srniphhuvql15im3l0xhf2fiypt4naq.png) | 245 × 248 |
| hsr-chibi-1926.webp | 崩坏：星穹铁道 | [花火 · 嘿嘿](https://bbs-static.miyoushe.com/static/2024/01/31/cf527198a404a4db566dc4a9d68befc3_2947652818567379105.png) | 138 × 143 |
| zzz-chibi-1832.webp | 绝区零 | [安比 · 啊···](https://bbs-static.miyoushe.com/static/2023/11/16/b7b6eb7ebdc9f63ba6365e7e8d6b5fd7_5912345410510420967.png) | 144 × 144 |
| hi3-chibi-670.webp | 崩坏3 | [梅比乌斯 · 偷袭](https://img-static.mihoyo.com/communityweb/upload/b3ba5ce2271e713dae34b0e7c38b81aa.png) | 144 × 144 |
| hsr-sigil-abundance.webp | 崩坏：星穹铁道 | [丰饶 · 命途](https://patchwiki.biligame.com/images/sr/5/53/0vp2bch0lj8tbuzrc5d94vqv8tg3n9g.png) | 108 × 101 |
| zzz-bangboo-40.webp | 绝区零 | [纸壳布](https://patchwiki.biligame.com/images/zzz/9/91/66s6cpelpa1me79ldhspvtbqvbir919.png) | 323 × 506 |
| wu-chibi-8-6.webp | 鸣潮 | [炽霞 · 生气](https://web-static.kurobbs.com/resource/prod/emotions/emoji/8/%E7%82%BD%E9%9C%9E-%E7%94%9F%E6%B0%94.png) | 472 × 486 |
| gi-pack-13-13.webp | 原神 | [雷电将军 · 薙光](https://patchwiki.biligame.com/images/ys/e/ef/nlfgd60g4uk6hs15fyxw9soeuhhkdor.png) | 224 × 252 |
| hsr-chibi-2566.webp | 崩坏：星穹铁道 | [遐蝶 · 蝴蝶](https://bbs-static.miyoushe.com/static/2025/04/09/2dccf2d2df0bd15cb876af9f8451d72f_1931303063989653108.png) | 126 × 132 |
| zzz-chibi-2235.webp | 绝区零 | [青衣 · 沮丧](https://bbs-static.miyoushe.com/static/2024/09/29/a66db0178b5b9298e7b183f9ab6e6bbb_5274073634185539035.png) | 829 × 729 |
| hi3-chibi-719.webp | 崩坏3 | [卡萝尔 · 出拳](https://img-static.mihoyo.com/communityweb/upload/b6ce2b580380c1b59c9be265f5986a29.png) | 144 × 144 |
| hsr-sigil-abundance-white.webp | 崩坏：星穹铁道 | [丰饶 · 白徽](https://patchwiki.biligame.com/images/sr/d/d7/ns4zso23966fx2ed0ls76h5f48om7wi.png) | 108 × 101 |
| zzz-bangboo-12.webp | 绝区零 | [赤红莫库斯](https://patchwiki.biligame.com/images/zzz/6/6e/i4git5g7692ao4xpom4wm12n6b74kyi.png) | 322 × 437 |
| wu-chibi-9-14.webp | 鸣潮 | [忌炎 · 你说什么](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E4%BD%A0%E8%AF%B4%E4%BB%80%E4%B9%88.png) | 130 × 150 |
| gi-pack-24-15.webp | 原神 | [雷电将军 · 许愿](https://patchwiki.biligame.com/images/ys/f/f1/jkulx5ymiwmtaoem9fgcboalnkkf20o.png) | 223 × 247 |
| hsr-chibi-2565.webp | 崩坏：星穹铁道 | [遐蝶 · 枯萎](https://bbs-static.miyoushe.com/static/2025/04/09/e5c9893fc972686e8e27fc7ab906dd5c_607721936839653549.png) | 126 × 132 |
| zzz-chibi-2234.webp | 绝区零 | [青衣 · 偷听](https://bbs-static.miyoushe.com/static/2024/09/29/b8ca7cf2a0fa73930718ee514ac617b0_4850367946660102102.png) | 762 × 735 |
| hi3-chibi-556.webp | 崩坏3 | [绯玉丸 · 抱大腿](https://img-static.mihoyo.com/communityweb/upload/48da5e33a224e4cf0e68b9cf3440e133.png) | 144 × 144 |
| hsr-sigil-hunt.webp | 崩坏：星穹铁道 | [巡猎 · 命途](https://patchwiki.biligame.com/images/sr/c/cd/3zfb62l6des7zxgqbm1nl93j86w5lxg.png) | 108 × 99 |
| zzz-bangboo-31.webp | 绝区零 | [扑击布](https://patchwiki.biligame.com/images/zzz/2/2f/47do278b4bpi0xuqs1lzncscpgvhifj.png) | 317 × 480 |
| wu-chibi-9-15.webp | 鸣潮 | [忌炎 · 凌乱](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E5%87%8C%E4%B9%B1.png) | 125 × 150 |
| gi-chibi-577.webp | 原神 | [雷电将军 · 轻笑](https://patchwiki.biligame.com/images/ys/d/d9/q8jf7i9dsrof66jvjx6y8zdt0n9si6j.png) | 207 × 242 |
| hsr-chibi-2775.webp | 崩坏：星穹铁道 | [昔涟 · 收到](https://bbs-static.miyoushe.com/static/2025/09/24/ca1ca20949733c36b5a028b8449572f2_1907301203248173094.png) | 130 × 137 |
| zzz-chibi-2257.webp | 绝区零 | [本·比格 · 自信](https://bbs-static.miyoushe.com/static/2024/09/29/28c8a4bcf98f2da1a20937ed62531487_6725617669327375219.png) | 811 × 621 |
| hi3-chibi-594.webp | 崩坏3 | [渡鸦 · 登场](https://img-static.mihoyo.com/communityweb/upload/ace919d29ab4c70b3630ce1a99727797.png) | 144 × 144 |
| hsr-sigil-hunt-white.webp | 崩坏：星穹铁道 | [巡猎 · 白徽](https://patchwiki.biligame.com/images/sr/f/f4/jba2atezll0jmujt9ja0tguilw63uz3.png) | 108 × 99 |
| zzz-bangboo-03.webp | 绝区零 | [阿饭](https://patchwiki.biligame.com/images/zzz/4/43/bkwu9n5erkmo2mwfqd5ur1063wj12gv.png) | 315 × 477 |
| wu-chibi-9-7.webp | 鸣潮 | [漂泊者 · 女 · 厉害](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E5%8E%89%E5%AE%B3.png) | 146 × 150 |
| gi-pack-09-03.webp | 原神 | [雷电将军 · 茶歇](https://patchwiki.biligame.com/images/ys/4/4e/nvzrq8axtyv95lnzdmd9o0gmtmpfyr9.png) | 206 × 246 |
| hsr-chibi-2776.webp | 崩坏：星穹铁道 | [昔涟 · 守护](https://bbs-static.miyoushe.com/static/2025/09/24/085a5b9b45404d950182f183c5fc2a0f_1263402370374499979.png) | 125 × 137 |
| zzz-chibi-2247.webp | 绝区零 | [冯·莱卡恩 · 赞赏](https://bbs-static.miyoushe.com/static/2024/09/29/9704b221d1bab9492909636fe3c8e143_3611838222475343890.png) | 722 × 772 |
| hi3-chibi-559.webp | 崩坏3 | [识之律者 · hi](https://img-static.mihoyo.com/communityweb/upload/95f7e4efc6854d948676d78a8ab204ad.png) | 144 × 142 |
| hsr-sigil-erudition.webp | 崩坏：星穹铁道 | [智识 · 命途](https://patchwiki.biligame.com/images/sr/3/3e/aaenclbks5i9k8jocy7sr3lwt0vklny.png) | 98 × 112 |
| zzz-bangboo-19.webp | 绝区零 | [插头布](https://patchwiki.biligame.com/images/zzz/8/8b/oc6itvy2u5lyupczp2evzloehj43388.png) | 315 × 501 |
| wu-chibi-9-1.webp | 鸣潮 | [漂泊者 · 女 · 收了你](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E6%94%B6%E4%BA%86%E4%BD%A0.png) | 150 × 145 |
| gi-chibi-1196.webp | 原神 | [纳西妲 · 赞](https://patchwiki.biligame.com/images/ys/a/a6/lev9tum81bwseizs8k31aeto998l0qz.png) | 327 × 340 |
| hsr-chibi-2777.webp | 崩坏：星穹铁道 | [昔涟 · 嘻嘻](https://bbs-static.miyoushe.com/static/2025/09/24/923137f7d67ccaae2b620ab603a3a2eb_4881610330037330459.png) | 127 × 115 |
| zzz-chibi-2458.webp | 绝区零 | [伊芙琳·舒瓦利耶 · 警戒](https://bbs-static.miyoushe.com/static/2025/02/07/f9923311af6090a3d8ee9b983591f143_8377015035857861949.png) | 987 × 933 |
| hi3-chibi-57.webp | 崩坏3 | [姬子 · 敲黑板](https://img-static.mihoyo.com/communityweb/upload/0faf5ec31e00679392bf51be9fd67e97.png) | 144 × 141 |
| hsr-sigil-erudition-white.webp | 崩坏：星穹铁道 | [智识 · 白徽](https://patchwiki.biligame.com/images/sr/4/45/ml3oec10ugpjj5p0k73zuhpmh5i3oc5.png) | 98 × 112 |
| zzz-bangboo-08.webp | 绝区零 | [狮耶](https://patchwiki.biligame.com/images/zzz/8/8d/bm5jiqwhivfz11x1q8l6ibx4kyymj23.png) | 313 × 473 |
| wu-chibi-9-6.webp | 鸣潮 | [漂泊者 · 女 · 交给我吧](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E4%BA%A4%E7%BB%99%E6%88%91%E5%90%A7.png) | 150 × 145 |
| gi-chibi-1194.webp | 原神 | [纳西妲 · 开心](https://patchwiki.biligame.com/images/ys/8/8b/81zvcbvkwuoy43318x9wokjnz3i1f10.png) | 326 × 340 |
| hsr-chibi-2010.webp | 崩坏：星穹铁道 | [砂金 · 酷](https://bbs-static.miyoushe.com/static/2024/03/28/3fa7370fa66add47b113b9cbf2492009_8993747315467722835.png) | 141 × 136 |
| zzz-chibi-2453.webp | 绝区零 | [莱特 · boom](https://bbs-static.miyoushe.com/static/2025/02/07/060273f292941f7293249c63b25c967a_5754575919722795882.png) | 757 × 743 |
| hi3-chibi-1286.webp | 崩坏3 | [千劫 · 打](https://upload-bbs.miyoushe.com/upload/2023/01/21/3e23fdaf8f602e368206c4cf8e563460_1851849108106120420.png) | 137 × 144 |
| zzz-bangboo-23.webp | 绝区零 | [圣剑布](https://patchwiki.biligame.com/images/zzz/3/3b/1txu9ltkh4vp4pkd4gzloi42rfs5vix.png) | 313 × 476 |
| wu-chibi-9-8.webp | 鸣潮 | [漂泊者 · 女 · 逃](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E9%80%83.png) | 150 × 140 |
| gi-pack-19-03.webp | 原神 | [纳西妲 · 嫩芽](https://patchwiki.biligame.com/images/ys/4/4f/3h7qz2ji23i09h3pis030m83l3ek124.png) | 295 × 340 |
| hsr-chibi-3102.webp | 崩坏：星穹铁道 | [砂金 · 帅](https://bbs-static.miyoushe.com/static/2026/07/15/fac332adc3993a7c00f5db44b22891e9_724491894274593031.png) | 132 × 132 |
| zzz-chibi-2254.webp | 绝区零 | [格莉丝·霍华德 · kiss](https://bbs-static.miyoushe.com/static/2024/09/29/e4c0b78a173986aac6bf482b9470db9e_1962044808896953002.png) | 790 × 727 |
| hi3-chibi-221.webp | 崩坏3 | [萝莎莉娅 · 登场](https://img-static.mihoyo.com/communityweb/upload/32cda4b61642291214f3fcc0f2b579ed.png) | 141 × 137 |
| zzz-bangboo-11.webp | 绝区零 | [格列佛探员](https://patchwiki.biligame.com/images/zzz/0/09/jl0c9t7ugzv0w7dfyspyiwa3w20hk9b.png) | 309 × 478 |
| wu-chibi-9-5.webp | 鸣潮 | [漂泊者 · 男 · 不了](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E4%B8%8D%E4%BA%86.png) | 135 × 150 |
| gi-pack-23-09.webp | 原神 | [纳西妲 · 轻抚](https://patchwiki.biligame.com/images/ys/1/1a/gpm9vkl0murd5c8mhvd3ke8ershm700.png) | 252 × 250 |
| hsr-chibi-1564.webp | 崩坏：星穹铁道 | [刃 · 锁定](https://bbs-static.miyoushe.com/static/2023/07/11/38d924d952f0e674f5ce7580890cbc65_3662132904829338895.png) | 136 × 140 |
| zzz-chibi-2246.webp | 绝区零 | [亚历山德丽娜 · 走好](https://bbs-static.miyoushe.com/static/2024/09/29/d6ed53d7f716bc454256df0482d50f3e_6059399729248121555.png) | 780 × 738 |
| hi3-chibi-56.webp | 崩坏3 | [姬子 · 庆典](https://img-static.mihoyo.com/communityweb/upload/1342fff05ecd0afa74d17ab93f18f38b.png) | 135 × 144 |
| zzz-bangboo-22.webp | 绝区零 | [幽浮布](https://patchwiki.biligame.com/images/zzz/9/95/eyl6wjn2q7978ai53343cca2saggn5z.png) | 309 × 494 |
| wu-chibi-9-4.webp | 鸣潮 | [漂泊者 · 男 · 拖走](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E6%8B%96%E8%B5%B0.png) | 133 × 150 |
| gi-pack-36-15.webp | 原神 | [纳西妲 · 花冠](https://patchwiki.biligame.com/images/ys/7/76/f4v2qvkdffmhdc77cx2s2bt011e85yi.png) | 250 × 247 |
| hsr-chibi-1563.webp | 崩坏：星穹铁道 | [刃 · 看不见我](https://bbs-static.miyoushe.com/static/2023/07/11/63eb5389e25fbad446a9cdbc4ad362a2_7385282869470240957.png) | 131 × 136 |
| zzz-chibi-2242.webp | 绝区零 | [露西 · 高傲](https://bbs-static.miyoushe.com/static/2024/09/29/1913cc6bfd253a0104be82612d72d223_2068337703473033310.png) | 792 × 782 |
| hi3-chibi-710.webp | 崩坏3 | [卡萝尔 · 律动](https://img-static.mihoyo.com/communityweb/upload/ffc8459035115da1bc69f49e0346d5c5.png) | 143 × 134 |
| zzz-bangboo-32.webp | 绝区零 | [纸袋布](https://patchwiki.biligame.com/images/zzz/4/43/4ft8z4ijpnwz7w0kwbjrrrf9dy55mnj.png) | 309 × 471 |
| wu-chibi-9-2.webp | 鸣潮 | [漂泊者 · 男 · 发呆](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E5%8F%91%E5%91%86.png) | 131 × 150 |
| gi-chibi-3269.webp | 原神 | [纳西妲 · 查看](https://bbs-static.miyoushe.com/static/2026/11/16/a3016d1a971c0b1b38281917969bdcb7_5621742475053639000.png) | 144 × 142 |
| hsr-chibi-1463.webp | 崩坏：星穹铁道 | [景元 · 微笑](https://bbs-static.miyoushe.com/static/2023/05/31/fe7d06fbfcf046384c80272b92c86030_1905096421019322702.png) | 140 × 141 |
| zzz-chibi-2237.webp | 绝区零 | [派派·韦尔 · 上车](https://bbs-static.miyoushe.com/static/2024/09/29/a2837e862278f4aaa227841116af28d1_8934475438302541828.png) | 778 × 722 |
| hi3-chibi-598.webp | 崩坏3 | [渡鸦 · 无语](https://img-static.mihoyo.com/communityweb/upload/1ee30cedb175dfdbca99a60051ab4317.png) | 132 × 140 |
| zzz-bangboo-39.webp | 绝区零 | [招财布](https://patchwiki.biligame.com/images/zzz/5/5c/417071alwbiubmptbuhr5hr4jbxfopg.png) | 309 × 476 |
| wu-chibi-9-3.webp | 鸣潮 | [漂泊者 · 男 · 倾听](https://web-static.kurobbs.com/resource/prod/emotions/emoji/9/%E7%AC%AC%E4%BA%8C%E7%AB%A0-%E5%80%BE%E5%90%AC.png) | 130 × 149 |
| gi-pack-14-08.webp | 原神 | [神里绫华 · 佩刀](https://patchwiki.biligame.com/images/ys/d/d2/164z2dvfqhgkkuf5cg211zzxlw2l3vr.png) | 211 × 250 |
| hsr-chibi-1343.webp | 崩坏：星穹铁道 | [景元 · 吸猫](https://upload-bbs.miyoushe.com/upload/2023/03/09/8b9838175cb6312df34c32648a8e6649_1050729359995605746.png) | 122 × 139 |
| zzz-chibi-2236.webp | 绝区零 | [派派·韦尔 · 悠闲](https://bbs-static.miyoushe.com/static/2024/09/29/bdef4ec216c768f013105925f9cf1fc4_3711536180261743551.png) | 667 × 759 |
| hi3-chibi-2670.webp | 崩坏3 | [科拉莉 · 我有意见](https://bbs-static.miyoushe.com/static/2025/07/11/e29c586333651aca5df27ac76c59fd5c_7841129432242629566.png) | 130 × 137 |
| zzz-bangboo-13.webp | 绝区零 | [阿崔巡查](https://patchwiki.biligame.com/images/zzz/4/4d/guv8lluex6p23n3he2hidgenerozki1.png) | 308 × 475 |
| gi-pack-08-01.webp | 原神 | [神里绫华 · 折扇](https://patchwiki.biligame.com/images/ys/c/c6/6qsp3c07ntnk6m68dgm7aw1ttsmrvsr.png) | 203 × 251 |
| hsr-chibi-1873.webp | 崩坏：星穹铁道 | [阮•梅 · 吃点心](https://bbs-static.miyoushe.com/static/2023/12/19/004eaecffcc6755e116a4ebb3101bcb8_7432375174838127293.png) | 141 × 137 |
| zzz-chibi-2233.webp | 绝区零 | [赛斯·洛威尔 · 干架](https://bbs-static.miyoushe.com/static/2024/09/29/9cc34143c10a45605bdb999c148fd01c_4938411338418502285.png) | 706 × 733 |
| hi3-chibi-1285.webp | 崩坏3 | [帕朵菲莉丝 · 拖走](https://upload-bbs.miyoushe.com/upload/2023/01/21/c87e33d396c6fc5c0ebd7b83a3972829_1905141231086154992.png) | 130 × 133 |
| zzz-bangboo-25.webp | 绝区零 | [骑士布](https://patchwiki.biligame.com/images/zzz/e/ee/bbttmlj4stsdpgr5p9czyc6tjlmibkf.png) | 308 × 476 |
| gi-pack-07-01.webp | 原神 | [可莉 · 欢呼](https://patchwiki.biligame.com/images/ys/3/3a/0p0hpj4m5746amb8wbkpvfty5l8ra7z.png) | 250 × 249 |
| hsr-chibi-1872.webp | 崩坏：星穹铁道 | [阮•梅 · 敷衍](https://bbs-static.miyoushe.com/static/2023/12/19/abc1d862d82b1912a7eb8415114b50c0_8979430960975794253.png) | 141 × 125 |
| zzz-chibi-2232.webp | 绝区零 | [赛斯·洛威尔 · 强忍眼泪](https://bbs-static.miyoushe.com/static/2024/09/29/0e058d7018d778853329a0c03fd533d4_4079332345309502119.png) | 693 × 684 |
| hi3-chibi-1289.webp | 崩坏3 | [伊甸 · 富有](https://upload-bbs.miyoushe.com/upload/2023/01/21/bcc3aa6fa8087b732a66e06f2f69fd15_5869887961411116336.png) | 133 × 128 |
| zzz-bangboo-26.webp | 绝区零 | [不良布](https://patchwiki.biligame.com/images/zzz/8/8b/0bim0ngwffq9173r706d6tk05xmnl14.png) | 308 × 476 |
| gi-chibi-493.webp | 原神 | [可莉 · 好耶](https://patchwiki.biligame.com/images/ys/1/12/jidihfjrd24kd69i0pqqcztjzpx49uz.png) | 242 × 253 |
| hsr-chibi-1570.webp | 崩坏：星穹铁道 | [帕姆 · 比心](https://bbs-static.miyoushe.com/static/2023/07/12/af5b12845af9905e288be3db536e6983_6628549822366343088.png) | 144 × 128 |
| zzz-chibi-1826.webp | 绝区零 | [厨师邦布 · 疲惫](https://bbs-static.miyoushe.com/static/2023/11/16/44d02375dbff4fde5ea3eadc82730131_8648553945620661617.png) | 144 × 144 |
| hi3-chibi-1281.webp | 崩坏3 | [科斯魔 · 天火](https://upload-bbs.miyoushe.com/upload/2023/01/21/7e2e3f01c12884e67bf2b2153500c64a_4132505829971435118.png) | 144 × 127 |
| zzz-bangboo-33.webp | 绝区零 | [泪眼布](https://patchwiki.biligame.com/images/zzz/4/40/ddn9b06csa787xyu0ns4hzkx097ps4w.png) | 308 × 475 |
| gi-chibi-1593.webp | 原神 | [可莉 · 冲呀](https://patchwiki.biligame.com/images/ys/c/cf/qgtr1gars8kiso8o2q146invu3hexnq.png) | 254 × 210 |
| hsr-chibi-2416.webp | 崩坏：星穹铁道 | [帕姆 · 开心](https://bbs-static.miyoushe.com/static/2024/12/06/84d2879829abd5bab83419e777829dbc_4997514262160599554.png) | 136 × 124 |
| zzz-chibi-1821.webp | 绝区零 | [猫宫又奈 · 好喜欢](https://bbs-static.miyoushe.com/static/2023/11/16/379fc4175e2c143f8c5d5d55e8bc7f5a_1069357194481574423.png) | 144 × 144 |
| hi3-chibi-1034.webp | 崩坏3 | [罐头 · 再见](https://upload-bbs.mihoyo.com/upload/2022/07/29/85ff30ea8f5abdda3dbc1591d7ee97f9_5553252503235003607.png) | 126 × 136 |
| zzz-bangboo-16.webp | 绝区零 | [巴特勒](https://patchwiki.biligame.com/images/zzz/5/56/c3j28cut4ingng1xhumh7eyp2bgx8h7.png) | 306 × 474 |
| gi-chibi-2866.webp | 原神 | [可莉 · 出发](https://bbs-static.miyoushe.com/static/2025/12/08/f1ebfd8d1c2b49b70689e54f8b3a4a90_5415648521250136368.png) | 141 × 144 |
| hsr-chibi-1672.webp | 崩坏：星穹铁道 | [白露 · 吐泡泡](https://bbs-static.miyoushe.com/static/2023/08/23/b7889aec1e475b734f7b945d2d05ff3c_7354746959406462078.png) | 143 × 143 |
| zzz-chibi-1833.webp | 绝区零 | [「11号」 · 看着你](https://bbs-static.miyoushe.com/static/2023/11/16/c537b8edbffea525b48f438b084271f1_7376084967646241027.png) | 142 × 144 |
| hi3-chibi-1287.webp | 崩坏3 | [苏 · 疑惑](https://upload-bbs.miyoushe.com/upload/2023/01/21/7411eecf403613af5d52be84da0c50be_1661004093119287991.png) | 125 × 141 |
| zzz-bangboo-21.webp | 绝区零 | [艾米莉安](https://patchwiki.biligame.com/images/zzz/d/d3/gg90jme7ze1lg4gtul4u7tt8yder1c4.png) | 306 × 474 |
| gi-chibi-1958.webp | 原神 | [甘雨 · 春联左](https://patchwiki.biligame.com/images/ys/c/c3/c6y22b48b0y9zt0zkjgljvnobugaeuh.png) | 253 × 252 |
| hsr-chibi-1722.webp | 崩坏：星穹铁道 | [托帕&账账 · 好耶](https://bbs-static.miyoushe.com/static/2023/10/07/64902ff64de23634335e434fc5c483e0_3700022124609370798.png) | 142 × 141 |
| zzz-chibi-1819.webp | 绝区零 | [外卖员邦布 · 出发](https://bbs-static.miyoushe.com/static/2023/11/16/53069b115197426eff86537576a35d75_2306411376722926481.png) | 140 × 144 |
| hi3-chibi-472.webp | 崩坏3 | [绯玉丸 · 烹饪中](https://img-static.mihoyo.com/communityweb/upload/c24a437ca6c01d3c78d4a6672bc6cbdd.png) | 125 × 125 |
| zzz-bangboo-24.webp | 绝区零 | [加班布](https://patchwiki.biligame.com/images/zzz/a/a2/5b13aqpg1mrts4bvpg9lala8t20yaq4.png) | 306 × 480 |
| gi-pack-04-09.webp | 原神 | [甘雨 · 跃跃欲试](https://patchwiki.biligame.com/images/ys/b/b4/3w0ju8gupqomyys62rezs84relvwffp.png) | 226 × 254 |
| hsr-chibi-1791.webp | 崩坏：星穹铁道 | [寒鸦 · 打叉](https://bbs-static.miyoushe.com/static/2023/11/07/9193077bb91f5fd2824b4e25f8ff2b66_7638043943100803204.png) | 141 × 143 |
| zzz-chibi-1998.webp | 绝区零 | [格莉丝·霍华德 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/3248c770e7e0e7ec4a167605872b6d66_1511725123905663480.png) | 138 × 140 |
| hi3-chibi-2669.webp | 崩坏3 | [科拉莉 · 略](https://bbs-static.miyoushe.com/static/2025/07/11/e0190f71369bbd0459c637617ca68edc_2448562082291644549.png) | 138 × 122 |
| zzz-bangboo-35.webp | 绝区零 | [气压布](https://patchwiki.biligame.com/images/zzz/8/8a/nwlb6pp7abmn4hq13bn72x8cpbq9jf8.png) | 304 × 494 |
| gi-pack-30-05.webp | 原神 | [甘雨 · 双角](https://patchwiki.biligame.com/images/ys/5/50/jvlnsfcdzd8fcycs3eu9g0sbq4o31lp.png) | 217 × 251 |
| hsr-chibi-1780.webp | 崩坏：星穹铁道 | [银枝 · 静音](https://bbs-static.miyoushe.com/static/2023/11/07/68299c1e6c62ec161e6100ce9be37992_5111967268306421070.png) | 141 × 142 |
| zzz-chibi-1824.webp | 绝区零 | [可琳·威克斯 · 紧张](https://bbs-static.miyoushe.com/static/2023/11/16/2544d70667e060623d4b7702cd6bb3b9_8763505029750571668.png) | 144 × 136 |
| hi3-chibi-1609.webp | 崩坏3 | [普罗米修斯 · 哼](https://bbs-static.miyoushe.com/static/2023/07/19/a799509ee0249d0ac394e5ef98d201ff_3157491807578798543.png) | 122 × 123 |
| zzz-logo-11.webp | 绝区零 | [云岿山 · 徽记](https://patchwiki.biligame.com/images/zzz/6/6b/gg6iub9rhp25szv94vk7w3mf0c4ii2y.png) | 302 × 432 |
| gi-chibi-1963.webp | 原神 | [甘雨 · 谢谢~](https://bbs-static.miyoushe.com/static/2024/02/06/95983995f74ac654c2697e7851d34012_4811774389967038458.png) | 140 × 144 |
| hsr-chibi-1681.webp | 崩坏：星穹铁道 | [佩拉 · 哇](https://bbs-static.miyoushe.com/static/2023/08/23/f40897fc9b83d4cc11583312a4fa11a5_1248458060610486979.png) | 142 × 141 |
| zzz-chibi-1831.webp | 绝区零 | [安东·伊万诺夫 · 元气满满](https://bbs-static.miyoushe.com/static/2023/11/16/e03be25a7b2bc86f2b1909dddb6ca915_6686505940047795068.png) | 135 × 144 |
| hi3-chibi-902.webp | 崩坏3 | [阿波尼亚 · 送花花](https://img-static.mihoyo.com/communityweb/upload/44515ebaeaf495795f59fb53b8e39a86.png) | 122 × 137 |
| zzz-bangboo-37.webp | 绝区零 | [企鹅布](https://patchwiki.biligame.com/images/zzz/1/15/0lo015ca23bconzxa0tik3ihofhz240.png) | 301 × 460 |
| gi-chibi-1666.webp | 原神 | [甘雨 · 加油](https://bbs-static.miyoushe.com/static/2023/08/07/b825bba3c1502a4dbe6ecb783cb3e153_7372844156521171467.png) | 134 × 144 |
| hsr-chibi-1678.webp | 崩坏：星穹铁道 | [玲可 · 冲](https://bbs-static.miyoushe.com/static/2023/08/23/417c33de8f5640fa681f765747e0a45e_7619612916240022229.png) | 141 × 141 |
| zzz-chibi-1994.webp | 绝区零 | [亚历山德丽娜 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/01cdf043b463ba51c4d62cc53e992a6d_1555007278230686086.png) | 140 × 134 |
| hi3-chibi-2675.webp | 崩坏3 | [赫丽娅 · 过来](https://bbs-static.miyoushe.com/static/2025/07/11/298b99b110b04d227520ba60aba7e4b7_2063473934282659875.png) | 138 × 121 |
| zzz-bangboo-10.webp | 绝区零 | [咔嚓仔](https://patchwiki.biligame.com/images/zzz/b/b8/36nas8ey7odzkpc2jupdyfvj954uhfy.png) | 300 × 415 |
| gi-pack-03-04.webp | 原神 | [钟离 · 品茗](https://patchwiki.biligame.com/images/ys/f/fa/lmu8jqse381pwhy7610hr83trql777q.png) | 217 × 230 |
| hsr-chibi-1468.webp | 崩坏：星穹铁道 | [希儿 · 哈欠](https://bbs-static.miyoushe.com/static/2023/05/31/d3aff69a7813091e4bbab00976c01102_8986465711411928814.png) | 142 × 140 |
| zzz-chibi-2680.webp | 绝区零 | [爱丽丝·泰姆菲尔德 · 送你](https://bbs-static.miyoushe.com/static/2025/07/21/c438a6c34fc8575e1d0e427a949691e2_1965187585945238643.png) | 132 × 136 |
| hi3-chibi-1280.webp | 崩坏3 | [凯文 · 不](https://upload-bbs.miyoushe.com/upload/2023/01/21/077ebc0e2c25e046a74b85a461d30aec_71243968917123864.png) | 121 × 140 |
| zzz-bangboo-02.webp | 绝区零 | [超极杰克](https://patchwiki.biligame.com/images/zzz/e/e9/ih6b69b43niq170sl7k3vdnujbd6qf4.png) | 299 × 495 |
| gi-chibi-3138.webp | 原神 | [钟离 · 严阵以待](https://bbs-static.miyoushe.com/static/2026/07/17/9d17936bb9677376006b7bc3a7f3c55f_8982906116212581227.png) | 141 × 142 |
| hsr-chibi-2122.webp | 崩坏：星穹铁道 | [翡翠 · 鞭打](https://bbs-static.miyoushe.com/static/2024/06/19/9e2672168a70b088f5a662ad4eb980cc_5488748982538185536.png) | 141 × 140 |
| zzz-chibi-2689.webp | 绝区零 | [薇薇安 · 记仇](https://bbs-static.miyoushe.com/static/2025/07/21/b897d76756f14ef1bf3f053ff7046d30_8881424843366645496.png) | 131 × 132 |
| hi3-chibi-2534.webp | 崩坏3 | [李素裳 · 倒吸凉皮](https://bbs-static.miyoushe.com/static/2025/03/21/e8a5af08dd3b197fc853af1ba07684c4_1223513038844105239.png) | 122 × 120 |
| zzz-bangboo-05.webp | 绝区零 | [比克布利克](https://patchwiki.biligame.com/images/zzz/5/58/3r7kw9tby9tyz2pox4auur8dacn21dh.png) | 297 × 507 |
| gi-chibi-944.webp | 原神 | [夜兰 · 冷笑](https://patchwiki.biligame.com/images/ys/0/08/145te2yz541bui3dw3gatxve2oczcac.png) | 264 × 340 |
| hsr-chibi-1702.webp | 崩坏：星穹铁道 | [丹恒•饮月 · 打一架](https://bbs-static.miyoushe.com/static/2023/08/23/2ce878a882d67c2147492ab1fda5f4da_3225660971979872796.png) | 140 × 142 |
| zzz-chibi-1988.webp | 绝区零 | [「11号」 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/36606bdafa3ea2537746b44f38bc5856_6388510732715759806.png) | 133 × 130 |
| hi3-chibi-1613.webp | 崩坏3 | [时雨绮罗 · 做得不错](https://bbs-static.miyoushe.com/static/2023/07/19/014c2ef7f03b5354718737bfd5482151_2867657696674221554.png) | 127 × 120 |
| zzz-bangboo-15.webp | 绝区零 | [共鸣布](https://patchwiki.biligame.com/images/zzz/5/51/4dszanec8g8h3lddv7x9oimk7dd2dfu.png) | 296 × 489 |
| gi-pack-11-12.webp | 原神 | [申鹤 · 结印](https://patchwiki.biligame.com/images/ys/7/7a/fcm69psh05k0z8ce90q0vhltrpmc8kh.png) | 218 × 248 |
| hsr-chibi-1682.webp | 崩坏：星穹铁道 | [驭空 · 飙车](https://bbs-static.miyoushe.com/static/2023/08/23/da38e5e2b93f92f1292be29b09f76a9b_6828892350232663371.png) | 140 × 143 |
| zzz-chibi-1827.webp | 绝区零 | [厨师邦布 · 啊？](https://bbs-static.miyoushe.com/static/2023/11/16/874ff589832ff66517ac5d2999b75e40_5711211283435347869.png) | 130 × 144 |
| hi3-chibi-116.webp | 崩坏3 | [萝莎莉娅与莉莉娅 · 拥抱](https://img-static.mihoyo.com/communityweb/upload/d208b6daf61cf2eb5dfa1ab489127231.png) | 160 × 119 |
| zzz-bangboo-27.webp | 绝区零 | [格斗布](https://patchwiki.biligame.com/images/zzz/1/10/pyrzq13dtpai4i5gmeb8w1bw6p24ugi.png) | 296 × 497 |
| gi-pack-12-11.webp | 原神 | [申鹤 · 摇头](https://patchwiki.biligame.com/images/ys/3/3b/kjs8o2rfdlwtgbck7ojia038irhj0sd.png) | 205 × 246 |
| hsr-chibi-1677.webp | 崩坏：星穹铁道 | [虎克 · 诶嘿](https://bbs-static.miyoushe.com/static/2023/08/23/828d560737c7ceb79b7a86f84a68bd1f_3852115434643857833.png) | 140 × 142 |
| zzz-chibi-1996.webp | 绝区零 | [可琳·威克斯 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/dab9bdd5012200a2902c8ae19dc1c8c9_4053703670259707891.png) | 140 × 130 |
| hi3-chibi-2533.webp | 崩坏3 | [李素裳 · 好菜](https://bbs-static.miyoushe.com/static/2025/03/21/26065040ac1d1bf5c8603e15bf5cbe35_6382570531071997625.png) | 136 × 118 |
| zzz-bangboo-29.webp | 绝区零 | [磁力布](https://patchwiki.biligame.com/images/zzz/a/a9/cim76nqerkuqwby8uhdjgq1uqf9cxg9.png) | 295 × 468 |
| gi-chibi-1660.webp | 原神 | [申鹤 · 开心](https://bbs-static.miyoushe.com/static/2023/08/07/b34f6e7913cc039ee7dd373ed80f6f10_1934033469855138660.png) | 138 × 144 |
| hsr-chibi-1863.webp | 崩坏：星穹铁道 | [雪衣 · 逮捕](https://bbs-static.miyoushe.com/static/2023/12/19/2f3dbb500f3e7f78d9c32f577a155c62_2550392836154570910.png) | 140 × 140 |
| zzz-chibi-1992.webp | 绝区零 | [猫宫又奈 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/6431de7537491cb394a82e8a0ff8cf77_9185062232016213590.png) | 141 × 130 |
| hi3-chibi-1890.webp | 崩坏3 | [格蕾修 · 再见地球](https://bbs-static.miyoushe.com/static/2023/12/22/78cd185976a5fccfca4b74ef2a5a8309_778502557974456571.png) | 120 × 118 |
| zzz-bangboo-38.webp | 绝区零 | [电击布](https://patchwiki.biligame.com/images/zzz/4/4f/n07gqpddixs1hkx8dy9etkl0tmqcjyb.png) | 295 × 482 |
| gi-chibi-1321.webp | 原神 | [申鹤 · 冲](https://upload-bbs.miyoushe.com/upload/2023/02/22/130657eeb195b5cfdeddd13148e26670_5533596355775964267.png) | 138 × 141 |
| hsr-chibi-2131.webp | 崩坏：星穹铁道 | [布洛妮娅 · 开心鸭](https://bbs-static.miyoushe.com/static/2024/06/19/8701a3b5fc90a6c37ba5491913b8218f_2209157026344411896.png) | 142 × 139 |
| zzz-chibi-2457.webp | 绝区零 | [浅羽悠真 · 卖萌](https://bbs-static.miyoushe.com/static/2025/07/30/d2e418f20aa0da06f1e33b3dc67313a5_9019244580697617294.png) | 133 × 130 |
| hi3-chibi-1882.webp | 崩坏3 | [西琳 · 气鼓鼓](https://bbs-static.miyoushe.com/static/2023/12/22/069b2edbfb8c7578b839a0c463c362e6_1191928491896116832.png) | 125 × 118 |
| zzz-bangboo-14.webp | 绝区零 | [飚速布](https://patchwiki.biligame.com/images/zzz/f/fa/kikdbvwgs1rn4eh689py2uhphbospf5.png) | 293 × 506 |
| gi-pack-08-05.webp | 原神 | [宵宫 · 烟火](https://patchwiki.biligame.com/images/ys/2/22/qu183i4bdzg18wzpb4v27tcfbteha91.png) | 230 × 250 |
| hsr-chibi-2433.webp | 崩坏：星穹铁道 | [大黑塔 · 砸](https://bbs-static.miyoushe.com/static/2025/01/15/937fd6ee44c252ab8e0d666787a31931_9198251058861255945.png) | 141 × 138 |
| zzz-chibi-2690.webp | 绝区零 | [薇薇安 · 打call](https://bbs-static.miyoushe.com/static/2025/07/21/1ad0b73e3a05470d860ffbd913546db9_3398359048915810013.png) | 132 × 129 |
| hi3-chibi-1617.webp | 崩坏3 | [苏莎娜 · 喜欢](https://bbs-static.miyoushe.com/static/2023/07/19/8dda10b73eb95be27bbd5a3df0b37db5_9007339728521515858.png) | 117 × 118 |
| zzz-bangboo-06.webp | 绝区零 | [「墨丘利」](https://patchwiki.biligame.com/images/zzz/c/cb/rvhlgoieihyfaixqloi70k1112d0jfd.png) | 292 × 421 |
| gi-pack-16-05.webp | 原神 | [枫原万叶 · 笃定](https://patchwiki.biligame.com/images/ys/f/fb/76xtk0bs9sax4q1gtx6cq28s8w9qsva.png) | 295 × 340 |
| hsr-chibi-1869.webp | 崩坏：星穹铁道 | [真理医生 · 不屑](https://bbs-static.miyoushe.com/static/2023/12/19/b934a1717d07d7994b602e47fa656747_5381268646061041341.png) | 138 × 141 |
| zzz-chibi-2000.webp | 绝区零 | [比利·奇德 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/fcba628ce15730cf0dbf480ec338f646_3898608417719823301.png) | 144 × 128 |
| hi3-chibi-1603.webp | 崩坏3 | [米丝忒琳 · 加油](https://bbs-static.miyoushe.com/static/2023/07/19/7e271f849c3bc353b3726d32e55d3444_7301356482426580646.png) | 124 × 117 |
| zzz-bangboo-20.webp | 绝区零 | [阿全](https://patchwiki.biligame.com/images/zzz/7/74/ivr53556e9xezlbz4ovz3m6lmhnc0fd.png) | 292 × 504 |
| gi-pack-39-16.webp | 原神 | [枫原万叶 · 回眸](https://patchwiki.biligame.com/images/ys/6/63/ajfk2hoqsz4t92dvz9h13j7pqyx0cqj.png) | 253 × 246 |
| hsr-chibi-1868.webp | 崩坏：星穹铁道 | [真理医生 · 扔粉笔](https://bbs-static.miyoushe.com/static/2023/12/19/00e238908f0bbd4fda084181baa1cb1d_3060234326794407271.png) | 138 × 141 |
| zzz-chibi-1999.webp | 绝区零 | [苍角 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/cfc12c6552ad36ddf88bd651e90da441_8544373733813917056.png) | 128 × 140 |
| hi3-chibi-812.webp | 崩坏3 | [维尔薇 · 打扰了](https://img-static.mihoyo.com/communityweb/upload/fea8092eb611ac15876a66a0ad4397d4.png) | 124 × 117 |
| zzz-bangboo-30.webp | 绝区零 | [果核布](https://patchwiki.biligame.com/images/zzz/3/38/oh4jwdnzatwp1wimvgf1z93tdx8ro79.png) | 292 × 460 |
| gi-pack-07-05.webp | 原神 | [枫原万叶 · 风动](https://patchwiki.biligame.com/images/ys/6/6c/izuojimwq4obb1xrypb21yy494qnsku.png) | 213 × 254 |
| hsr-chibi-1788.webp | 崩坏：星穹铁道 | [藿藿 · 呆滞](https://bbs-static.miyoushe.com/static/2023/11/07/4b762974715bbecb517b87acc99013a8_603864051907375271.png) | 138 × 138 |
| zzz-chibi-1997.webp | 绝区零 | [珂蕾妲·贝洛伯格 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/e998764186e110a3c575e31edab9471f_5818362871574276662.png) | 144 × 128 |
| hi3-chibi-1274.webp | 崩坏3 | [阿波尼亚 · 刀光](https://upload-bbs.miyoushe.com/upload/2023/01/20/d6a554679c13cd8ca5d83910e7c79003_4595838862450696802.png) | 116 × 134 |
| zzz-logo-17.webp | 绝区零 | [罗斯凯利法·外务筹策局 · 徽记](https://patchwiki.biligame.com/images/zzz/9/98/8zaod7x3sw495zws7eusg1dyhonn81e.png) | 258 × 259 |
| gi-chibi-508.webp | 原神 | [枫原万叶 · 偷笑](https://patchwiki.biligame.com/images/ys/f/fc/99wrhrdqu5xabsj5l72rj5o19ggcgog.png) | 209 × 254 |
| hsr-chibi-1465.webp | 崩坏：星穹铁道 | [罗刹 · 交易成功](https://bbs-static.miyoushe.com/static/2023/05/31/a62eb63ab236ccfcafc5f541c663f989_3560192199419290982.png) | 144 × 138 |
| zzz-chibi-1995.webp | 绝区零 | [冯·莱卡恩 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/a63b1fdb4c2a4562c7d291b230978f0a_944582820103199731.png) | 133 × 128 |
| hi3-chibi-810.webp | 崩坏3 | [科斯魔 · 沉默](https://img-static.mihoyo.com/communityweb/upload/a60bd0772b6e17c994ebb20c9d0333ac.png) | 116 × 130 |
| zzz-logo-16.webp | 绝区零 | [法厄同 · 徽记](https://patchwiki.biligame.com/images/zzz/e/ec/7tue2blb3h5rlwlb6sbty9xyspjtsg3.png) | 249 × 249 |
| gi-chibi-1130.webp | 原神 | [枫原万叶 · 开心](https://upload-bbs.mihoyo.com/upload/2022/09/30/d8ab9e1ce5a7449561c9c548176a9ae9_2825089243718784824.png) | 122 × 130 |
| hsr-chibi-2011.webp | 崩坏：星穹铁道 | [卡卡瓦夏 · 拜拜](https://bbs-static.miyoushe.com/static/2024/03/28/6acd456b95fd8e76a748f3d24b2259b2_2218708430751858647.png) | 137 × 139 |
| zzz-chibi-3202.webp | 绝区零 | [洛克茜·伊芙莉塔·普莱斯 · 有力量](https://bbs-static.miyoushe.com/static/2026/10/26/04615a6650024a5bfc68e87a5102b407_6287916451602273747.png) | 128 × 127 |
| hi3-chibi-2293.webp | 崩坏3 | [薇塔 · 看戏](https://bbs-static.miyoushe.com/static/2024/10/21/35a9f9f22e6a26082e62b1ca7f39801a_7186003648705363922.png) | 136 × 115 |
| zzz-logo-20.webp | 绝区零 | [罗斯凯利法·弗林特工坊 · 徽记](https://patchwiki.biligame.com/images/zzz/b/be/7xfqbt6e1elg8s2hjkx2tyqbopqhoz9.png) | 251 × 248 |
| gi-chibi-2807.webp | 原神 | [阿蕾奇诺 · 冷静](https://patchwiki.biligame.com/images/ys/a/a9/0llqzzjlh08x0yjyc73j1kpu4k9wecc.png) | 242 × 243 |
| hsr-chibi-2004.webp | 崩坏：星穹铁道 | [钟表小子 · 庆祝](https://bbs-static.miyoushe.com/static/2024/03/28/4ed908e846412438aa6bb9ec0623d4bb_3390823003553295371.png) | 137 × 141 |
| zzz-chibi-3195.webp | 绝区零 | [菲欧妮·蕾法爱菈 · 鼻血](https://bbs-static.miyoushe.com/static/2026/10/26/b980f6caa306d825761d0a80d34becc3_8697084185081403496.png) | 133 × 127 |
| hi3-chibi-1891.webp | 崩坏3 | [识之律者 · 搬砖](https://bbs-static.miyoushe.com/static/2023/12/22/011a11de06610b701fc261e151a3dedb_6966863445428943750.png) | 121 × 115 |
| zzz-logo-19.webp | 绝区零 | [罗斯凯利法·空域巡戍局 · 徽记](https://patchwiki.biligame.com/images/zzz/b/b1/g81f17hxb4i6rjv9tp8exhfkm4tjyvc.png) | 277 × 242 |
| gi-pack-32-04.webp | 原神 | [阿蕾奇诺 · 回眸](https://patchwiki.biligame.com/images/ys/1/14/rbb2f4yhki0nis27ypjkt2wjsx1oit8.png) | 232 × 249 |
| hsr-chibi-1675.webp | 崩坏：星穹铁道 | [符玄 · 闪亮登场](https://bbs-static.miyoushe.com/static/2023/08/23/e11a8420b6200f1f15add973d8d931cc_4272907653532202315.png) | 137 × 140 |
| zzz-chibi-3062.webp | 绝区零 | [伊德海莉 · 发呆](https://bbs-static.miyoushe.com/static/2026/06/18/27c23051665c57ffc3fe6ce110103819_4168790958265101920.png) | 128 × 127 |
| hi3-chibi-1886.webp | 崩坏3 | [德丽莎 · 爱你](https://bbs-static.miyoushe.com/static/2023/12/22/2a010db5d2ab94345ef4f69bad152122_3253943580882084522.png) | 114 × 112 |
| zzz-logo-13.webp | 绝区零 | [坎卜斯黑枝 · 徽记](https://patchwiki.biligame.com/images/zzz/4/45/ouzvw78h1x4v1fqn37sm43l9l110itx.png) | 235 × 251 |
| gi-pack-32-01.webp | 原神 | [阿蕾奇诺 · 红月](https://patchwiki.biligame.com/images/ys/6/6f/hzy8ni1dc4iolf0idon2iqslfhymyhq.png) | 224 × 250 |
| hsr-chibi-1559.webp | 崩坏：星穹铁道 | [卢卡 · 沮丧](https://bbs-static.miyoushe.com/static/2023/07/11/bcf10494a14602f037c2443c2b23285e_2565003589273688569.png) | 137 × 141 |
| zzz-chibi-3052.webp | 绝区零 | [爱芮 · wink](https://bbs-static.miyoushe.com/static/2026/06/18/e34b1da897d2d8b69e6603383c4d20fc_8475500867893088594.png) | 128 × 127 |
| hi3-chibi-1889.webp | 崩坏3 | [格蕾修 · 看剑](https://bbs-static.miyoushe.com/static/2023/12/22/7e7b5390db8dd517eeb2816901f434d7_3928000207344837013.png) | 110 × 121 |
| zzz-logo-18.webp | 绝区零 | [达识结社 · 徽记](https://patchwiki.biligame.com/images/zzz/4/43/cwq03snw10uq9ypu0ftit7p149yk84f.png) | 232 × 250 |
| gi-chibi-2848.webp | 原神 | [阿蕾奇诺 · 干杯](https://bbs-static.miyoushe.com/static/2025/12/05/c9b723fdbb7f1602613d29fb754ce227_263889812486172229.png) | 133 × 134 |
| hsr-chibi-2428.webp | 崩坏：星穹铁道 | [阿格莱雅 · 不](https://bbs-static.miyoushe.com/static/2025/01/15/b19e568e0b5d784694a9d04007497184_4657149669858003079.png) | 136 × 136 |
| zzz-chibi-2693.webp | 绝区零 | [波可娜·费雷尼 · 松一口气](https://bbs-static.miyoushe.com/static/2025/07/21/4649b7e3d1f1ac973e6234c05341b1f1_6549972190791830640.png) | 127 × 133 |
| hi3-chibi-1608.webp | 崩坏3 | [普罗米修斯 · 反弹](https://bbs-static.miyoushe.com/static/2023/07/19/9bd0b4f29d7b2f5af27fcbf6ec251b43_7455321400786435226.png) | 110 × 124 |
| zzz-logo-14.webp | 绝区零 | [妄想天使 · 徽记](https://patchwiki.biligame.com/images/zzz/4/42/p3d8bhjajwosk7hg7fer480hlw12k1p.png) | 259 × 230 |
| gi-chibi-1062.webp | 原神 | [菲谢尔 · 强装镇定](https://patchwiki.biligame.com/images/ys/e/e1/cddyn0ewjtxfre7ch8diwlr0n4m31x5.png) | 981 × 988 |
| hsr-chibi-2123.webp | 崩坏：星穹铁道 | [翡翠 · 珠宝](https://bbs-static.miyoushe.com/static/2024/06/19/7c8d6e72046c8701645947433c9ede9c_2577745096758701518.png) | 138 × 136 |
| zzz-chibi-2682.webp | 绝区零 | [浮波柚叶 · 捉弄](https://bbs-static.miyoushe.com/static/2025/07/21/3582ed890c51a93aece1789933ac9de8_5524496937701401431.png) | 127 × 133 |
| hi3-chibi-1122.webp | 崩坏3 | [千劫 · 喝冰水](https://upload-bbs.mihoyo.com/upload/2022/09/20/034ee797cde25f3f8d91643ec0fbd0a6_8702511282168514836.png) | 110 × 138 |
| zzz-logo-23.webp | 绝区零 | [丽都时报 · 徽记](https://patchwiki.biligame.com/images/zzz/d/d7/fi2l3f0h1asosylr5uwcfaey6u4kyuk.png) | 260 × 224 |
| gi-pack-22-04.webp | 原神 | [迪希雅 · 紫晶](https://patchwiki.biligame.com/images/ys/3/3c/m9n795nr3dzz0ij0jc9on9s0kq9m9ra.png) | 974 × 1020 |
| hsr-chibi-1783.webp | 崩坏：星穹铁道 | [瓦尔特 · 喷](https://bbs-static.miyoushe.com/static/2023/11/07/7f1433518c51f5a303d8981a3b2b2cd6_6339144569846334691.png) | 143 × 136 |
| zzz-chibi-2679.webp | 绝区零 | [爱丽丝·泰姆菲尔德 · 惊](https://bbs-static.miyoushe.com/static/2025/07/21/c6cb9cecf8ef8816bed32e7734255735_2187983442937539235.png) | 127 × 136 |
| hi3-chibi-1937.webp | 崩坏3 | [希娜狄雅 · 好耶](https://bbs-static.miyoushe.com/static/2024/02/02/75fad1075a7c1203a91c12221a578473_2631745516364166667.png) | 134 × 109 |
| zzz-logo-21.webp | 绝区零 | [罗斯凯利法 · 徽记](https://patchwiki.biligame.com/images/zzz/5/5c/kzx6owssxltkmyn8ausz5c62czulwkd.png) | 220 × 266 |
| gi-pack-19-08.webp | 原神 | [莱依拉 · 星光](https://patchwiki.biligame.com/images/ys/7/7f/fcpg7y1h22csbb0v3uv0lth5sg8y9v0.png) | 340 × 337 |
| hsr-chibi-1562.webp | 崩坏：星穹铁道 | [娜塔莎 · 吃药了](https://bbs-static.miyoushe.com/static/2023/07/11/5d6ad1499d312716dac28a598989cce8_4838350669362256011.png) | 136 × 141 |
| zzz-chibi-3066.webp | 绝区零 | [狛野真斗 · 吃吗](https://bbs-static.miyoushe.com/static/2026/06/18/2731500c50788b266b59f7427fb6b52f_6661430931513997313.png) | 126 × 128 |
| hi3-chibi-3287.webp | 崩坏3 | [寻梦者 · 出发](https://bbs-static.miyoushe.com/static/2026/11/25/0709f2ff916cbba1a68aaf64264e3ad7_4764602597389532358.png) | 135 × 109 |
| zzz-logo-22.webp | 绝区零 | [未名界域 · 徽记](https://patchwiki.biligame.com/images/zzz/3/36/dvg4hxgflwsik82dwr2bzsj7dhk6cew.png) | 284 × 211 |
| gi-chibi-957.webp | 原神 | [魈 · 战斗准备](https://patchwiki.biligame.com/images/ys/6/6c/gygduc1c7wlcrhgefqaq85euzo8uizb.png) | 336 × 340 |
| hsr-chibi-2380.webp | 崩坏：星穹铁道 | [忘归人 · 哈喽](https://bbs-static.miyoushe.com/static/2024/12/04/f4f14a2b5b99f9231d5e843d8a168d1d_1432861196958553735.png) | 135 × 138 |
| zzz-chibi-3060.webp | 绝区零 | [般岳 · 抱拳](https://bbs-static.miyoushe.com/static/2026/06/18/d9ce491029bd98e87e74a0a80c85d03e_1714866953259258717.png) | 126 × 132 |
| hi3-chibi-2524.webp | 崩坏3 | [幽兰黛尔 · 加油](https://bbs-static.miyoushe.com/static/2025/03/21/14a303e98fd800ba7058656f46308fd3_8681486500020815595.png) | 141 × 107 |
| zzz-logo-04.webp | 绝区零 | [防卫军·奥波勒斯小队 · 徽记](https://patchwiki.biligame.com/images/zzz/f/fc/7cun8wvym7xs1xg4bw9i3t2566gz302.png) | 188 × 188 |
| gi-chibi-959.webp | 原神 | [烟绯 · 疑惑](https://patchwiki.biligame.com/images/ys/a/af/lkuu08wg41a2f1vbnthz4tf3vea3ohz.png) | 334 × 340 |
| hsr-chibi-2166.webp | 崩坏：星穹铁道 | [素裳 · 喷火](https://bbs-static.miyoushe.com/static/2024/07/31/cd2ca0d9143e10e588e0a0191bf71c3b_5335236511308035335.png) | 135 × 135 |
| zzz-chibi-2686.webp | 绝区零 | [橘福福 · 嗷呜](https://bbs-static.miyoushe.com/static/2025/07/21/8d9c36a2358039b5dddbdc851340e3a2_5351022497704960491.png) | 136 × 126 |
| hi3-chibi-1878.webp | 崩坏3 | [布朗尼 · 网上冲浪](https://bbs-static.miyoushe.com/static/2023/12/22/5b45d9936ec1e0a2e1d0f1dabb52a50a_8769980458870011585.png) | 107 × 126 |
| zzz-logo-05.webp | 绝区零 | [防卫军·白银小队 · 徽记](https://patchwiki.biligame.com/images/zzz/4/45/neghn25xibefsyi0ior4l7mw0vbkp4f.png) | 188 × 188 |
| gi-pack-20-04.webp | 原神 | [流浪者 · 轻蔑](https://patchwiki.biligame.com/images/ys/e/ed/4do1jspycot7qtwh6jh5thgimai5hp1.png) | 340 × 334 |
| hsr-chibi-1859.webp | 崩坏：星穹铁道 | [黑塔 · 噗嗤](https://bbs-static.miyoushe.com/static/2023/12/19/b1a8be09685f1e00953ca2b8d9461bb6_938336862456557086.png) | 142 × 135 |
| zzz-chibi-2001.webp | 绝区零 | [本·比格 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/438ac4c6210e00a8f94a3a1eb13eb55e_7655048688282650889.png) | 142 × 125 |
| hi3-chibi-2154.webp | 崩坏3 | [「灯」 · 请你](https://bbs-static.miyoushe.com/static/2024/06/28/778652c56fc3f1f5c5d5e5e5afdd5198_5040282978179025254.png) | 132 × 106 |
| gi-pack-20-01.webp | 原神 | [流浪者 · 笠帽](https://patchwiki.biligame.com/images/ys/c/cc/7qbeh848nl60v3wu9gh5tngfcnz9xku.png) | 333 × 340 |
| hsr-chibi-2014.webp | 崩坏：星穹铁道 | [加拉赫 · 嗯？](https://bbs-static.miyoushe.com/static/2024/03/28/ca2049b51a279525b81ef811cf505b68_6579008794204639205.png) | 140 × 135 |
| zzz-chibi-3259.webp | 绝区零 | [赛维里安·洛威尔 · 和善](https://bbs-static.miyoushe.com/static/2026/11/06/f2158453a7a1545733f27bb0e62e3852_77274618280864864.png) | 131 × 125 |
| hi3-chibi-1033.webp | 崩坏3 | [罐头 · 起飞](https://upload-bbs.mihoyo.com/upload/2022/07/29/5085f17ddc1a4d6b68b876a4e901ae0e_3988098544217639853.png) | 131 × 105 |
| gi-chibi-1055.webp | 原神 | [辛焱 · 让我来吧](https://patchwiki.biligame.com/images/ys/e/e7/ljxh4tc7j5o2o69226xea4to4zzl6o4.png) | 330 × 340 |
| hsr-chibi-1725.webp | 崩坏：星穹铁道 | [桑博 · 谢谢老板](https://bbs-static.miyoushe.com/static/2023/10/07/517616fc27ab885b28447813af1a840f_323677886540923380.png) | 141 × 135 |
| zzz-chibi-3064.webp | 绝区零 | [卢西娅 · 完美伪装](https://bbs-static.miyoushe.com/static/2026/06/18/866840e3a2b3e92196230fff9b8a1ff7_1358070230907407214.png) | 127 × 125 |
| hi3-chibi-2523.webp | 崩坏3 | [幽兰黛尔 · 注意点](https://bbs-static.miyoushe.com/static/2025/03/21/07066fd883bb2d03b0a63afa46c73478_7126785541712757760.png) | 143 × 104 |
| gi-chibi-1221.webp | 原神 | [班尼特 · 自信](https://patchwiki.biligame.com/images/ys/3/38/2jhaeqkyvgxjk0o3hxya0e20nwqng4t.png) | 319 × 340 |
| hsr-chibi-1731.webp | 崩坏：星穹铁道 | [杰帕德 · 浇花](https://bbs-static.miyoushe.com/static/2023/10/07/cb01b82277b2dcef44ac4634d06d6513_4996259304113462973.png) | 137 × 135 |
| zzz-chibi-3059.webp | 绝区零 | [般岳 · 瞌睡](https://bbs-static.miyoushe.com/static/2026/06/18/83c8ed3f6915c46dc71753c7698ac37d_3585137459813638340.png) | 133 × 125 |
| hi3-chibi-1605.webp | 崩坏3 | [米丝忒琳 · 睡了](https://bbs-static.miyoushe.com/static/2023/07/19/ea97a5456e36062049ab67eeaffaa150_7236817352139365688.png) | 135 × 103 |
| gi-pack-20-07.webp | 原神 | [珐露珊 · 星芒](https://patchwiki.biligame.com/images/ys/c/cd/avgzfg0zli9l8px3yhtcfyyyardpnm6.png) | 319 × 323 |
| hsr-chibi-2215.webp | 崩坏：星穹铁道 | [灵砂 · 消消气](https://bbs-static.miyoushe.com/static/2024/09/10/9d67e2c12101f630dcfe63e2238ee389_5318885907291619209.png) | 139 × 134 |
| zzz-chibi-3044.webp | 绝区零 | [星徽·比利 · 我来也](https://bbs-static.miyoushe.com/static/2026/06/18/d308de42c0a22d1351fbc33312a9421b_7117662146096915489.png) | 125 × 137 |
| hi3-chibi-1881.webp | 崩坏3 | [西琳 · 咬你](https://bbs-static.miyoushe.com/static/2023/12/22/226b250f0b6c70ac6d2afe6291a9e65a_6632533063728839695.png) | 102 × 117 |
| gi-pack-21-02.webp | 原神 | [瑶瑶 · 月桂](https://patchwiki.biligame.com/images/ys/b/be/76x9usntnd4gar31gyg9p7p3rg11lfs.png) | 318 × 340 |
| hsr-chibi-1923.webp | 崩坏：星穹铁道 | [米沙 · 导游](https://bbs-static.miyoushe.com/static/2024/01/31/463642855013778f2c577d71a7551863_7178192013784551474.png) | 142 × 134 |
| zzz-chibi-2696.webp | 绝区零 | [「扳机」 · 害羞](https://bbs-static.miyoushe.com/static/2025/07/21/527c544c4f42cab3d0318a9daef57bc2_349172943278068271.png) | 125 × 130 |
| hi3-chibi-2297.webp | 崩坏3 | [花火 · 急了](https://bbs-static.miyoushe.com/static/2024/10/21/16ab8895a2e5416443f2ca072fb76add_4839987003569707159.png) | 123 × 102 |
| gi-chibi-950.webp | 原神 | [荒泷一斗 · 得意](https://patchwiki.biligame.com/images/ys/d/d0/boq8xaivvdk8pnidcutkketq6mdujuc.png) | 310 × 340 |
| hsr-chibi-2219.webp | 崩坏：星穹铁道 | [飞霄 · 夸夸](https://bbs-static.miyoushe.com/static/2024/09/10/ed624befad4ed330fbdb41c91fc09d10_3535401542533232063.png) | 133 × 143 |
| zzz-chibi-2691.webp | 绝区零 | [雨果 · 哼](https://bbs-static.miyoushe.com/static/2025/07/21/483205bb24aeca68707d4d00487464f2_6923815096927297969.png) | 130 × 125 |
| hi3-chibi-470.webp | 崩坏3 | [爱衣·休伯利安Λ · 干杯](https://img-static.mihoyo.com/communityweb/upload/9896990999fea15edfa43a32295dc927.png) | 140 × 101 |
| gi-chibi-1323.webp | 原神 | [迪希雅 · 收到](https://patchwiki.biligame.com/images/ys/b/b9/ef5u7xvm3fgbq3bgawo62g0x7o7590l.png) | 309 × 340 |
| hsr-chibi-1930.webp | 崩坏：星穹铁道 | [黑天鹅 · 飞牌](https://bbs-static.miyoushe.com/static/2024/01/31/b7427b7d3fcee7fc4bf1450b934e1853_170315594194334836.png) | 143 × 133 |
| zzz-chibi-3069.webp | 绝区零 | [奥菲丝&「鬼火」 · 捂嘴](https://bbs-static.miyoushe.com/static/2026/06/18/cf71401a10c4d8ff90a5e4e14f7adf28_8913679254939160578.png) | 136 × 124 |
| hi3-chibi-672.webp | 崩坏3 | [苏 · 打坐](https://img-static.mihoyo.com/communityweb/upload/63d7c0292818feb1bb9f9552efde2370.png) | 97 × 102 |
| gi-chibi-1263.webp | 原神 | [月桂 · 双喜临门](https://patchwiki.biligame.com/images/ys/f/fd/0b4co473y869ze1hbf291jmqzqgzggd.png) | 323 × 303 |
| hsr-chibi-2650.webp | 崩坏：星穹铁道 | [刻律德菈 · 再说一遍](https://bbs-static.miyoushe.com/static/2025/07/02/b75b9be1a2b82ab8779ba310e1c27668_1408795878577582855.png) | 132 × 135 |
| zzz-chibi-2930.webp | 绝区零 | [南宫羽 · 自信](https://bbs-static.miyoushe.com/static/2026/02/04/2e4a04eaf411416e8fc9b836430aa9c4_3164689915360329967.png) | 137 × 124 |
| hi3-chibi-474.webp | 崩坏3 | [菲谢尔 · 时代变了](https://img-static.mihoyo.com/communityweb/upload/abead81a69b8dcfcd674cc3d26098bf7.png) | 105 × 97 |
| gi-pack-18-05.webp | 原神 | [妮露 · 花舞](https://patchwiki.biligame.com/images/ys/3/3b/qxhj8uhm8iol9z1f7plesa5lzb31g7q.png) | 300 × 340 |
| hsr-chibi-2130.webp | 崩坏：星穹铁道 | [托帕&账账 · 眺望](https://bbs-static.miyoushe.com/static/2024/06/19/a751ee1e27d4253ea0c233c905f36085_3464665030406935104.png) | 138 × 132 |
| zzz-chibi-2681.webp | 绝区零 | [浮波柚叶 · sorry](https://bbs-static.miyoushe.com/static/2025/07/21/e4b2d6b47f42646a9be62f62b82457e0_3579900236124353082.png) | 132 × 124 |
| hi3-chibi-2144.webp | 崩坏3 | [松雀 · 我吗](https://bbs-static.miyoushe.com/static/2024/06/28/5e73914d0c2348d5cb376a00ab82aad7_180874175435333649.png) | 123 × 96 |
| gi-chibi-1219.webp | 原神 | [迪奥娜 · 挺厉害嘛](https://patchwiki.biligame.com/images/ys/0/0b/qt2mm3y9znyq7cihwm8vp1hqhbbz6ra.png) | 297 × 340 |
| hsr-chibi-1792.webp | 崩坏：星穹铁道 | [桂乃芬 · 看透](https://bbs-static.miyoushe.com/static/2023/11/07/871f79b8ddee2245852b71444a65bba5_6286795372259014652.png) | 143 × 132 |
| zzz-chibi-3063.webp | 绝区零 | [卢西娅 · 摇人](https://bbs-static.miyoushe.com/static/2026/06/18/18b1806b6154f9ee4c57fcfd85f38653_4581369017092264371.png) | 126 × 123 |
| hi3-chibi-2148.webp | 崩坏3 | [瑟莉姆 · 乐](https://bbs-static.miyoushe.com/static/2024/06/28/364c45b49fc86e67aba552c517cf4571_8081300134360968177.png) | 110 × 95 |
| gi-pack-17-11.webp | 原神 | [多莉 · 一闪](https://patchwiki.biligame.com/images/ys/7/70/5lurwcio4hdberrps0d6nafau2dq1sa.png) | 295 × 340 |
| hsr-chibi-1676.webp | 崩坏：星穹铁道 | [符玄 · 算一卦](https://bbs-static.miyoushe.com/static/2023/08/23/2d1135163d42f28c44a882cef81c52db_7816121444361556952.png) | 132 × 141 |
| zzz-chibi-3046.webp | 绝区零 | [希希芙 · 嚣张](https://bbs-static.miyoushe.com/static/2026/06/18/4b1b58f799cd35137e5e2fb27f1ffd64_5757816919103780042.png) | 123 × 123 |
| hi3-chibi-476.webp | 崩坏3 | [菲谢尔 · 这是什么？](https://img-static.mihoyo.com/communityweb/upload/884b6b919deb9055050d07449bdc6592.png) | 113 × 94 |
| gi-pack-18-10.webp | 原神 | [坎蒂丝 · 调皮](https://patchwiki.biligame.com/images/ys/e/ec/6inbifz3gtlgc36rz345oapgdc852n6.png) | 295 × 340 |
| hsr-chibi-2384.webp | 崩坏：星穹铁道 | [星期日 · 讲](https://bbs-static.miyoushe.com/static/2024/12/04/aa5a872696c638173ddd3fe4a47f8239_2657736912141711400.png) | 132 × 131 |
| zzz-chibi-3070.webp | 绝区零 | [奥菲丝&「鬼火」 · 吃吃吃](https://bbs-static.miyoushe.com/static/2026/06/18/ef21daac4fa07cde4b4e7107f7173261_5390371490481587139.png) | 138 × 122 |
| hi3-chibi-2155.webp | 崩坏3 | [「灯」 · 穷](https://bbs-static.miyoushe.com/static/2024/06/28/da03838dd95a950d834f2fbb7fb75258_6545789758486199655.png) | 120 × 93 |
| gi-chibi-1048.webp | 原神 | [鹿野院平藏 · 不愧是我](https://patchwiki.biligame.com/images/ys/3/3d/h5tpqt0ogky6812np8ixmgp6ohsx1sn.png) | 290 × 340 |
| hsr-chibi-2383.webp | 崩坏：星穹铁道 | [星期日 · 光](https://bbs-static.miyoushe.com/static/2024/12/04/23de8249b6b98cf807d306432ac54ed2_5190269587418677806.png) | 135 × 131 |
| zzz-chibi-3204.webp | 绝区零 | [诺姆 · 哄骗](https://bbs-static.miyoushe.com/static/2026/10/26/5eb59b3a3a8b4d2692de6bea6499fe0f_1201279988348600494.png) | 136 × 121 |
| hi3-chibi-2145.webp | 崩坏3 | [松雀 · 吓](https://bbs-static.miyoushe.com/static/2024/06/28/44e692e3ac57a9258f184be7db891f6c_2424955725600529377.png) | 133 × 93 |
| gi-pack-21-14.webp | 原神 | [艾尔海森 · 执笔](https://patchwiki.biligame.com/images/ys/f/ff/asocan4eqi070q7y4yfvb78ik2v3uc9.png) | 278 × 340 |
| hsr-chibi-2376.webp | 崩坏：星穹铁道 | [小星期日 · 灵感](https://bbs-static.miyoushe.com/static/2024/12/04/9e891394a1e380503e05f98e948095de_419735701537982322.png) | 140 × 131 |
| zzz-chibi-3041.webp | 绝区零 | [维琳娜 · 喝茶](https://bbs-static.miyoushe.com/static/2026/06/18/d30972fd30bb170fbd8be295fcc7aa63_3517875513956187936.png) | 120 × 120 |
| hi3-chibi-1036.webp | 崩坏3 | [凯文 · 酷](https://upload-bbs.mihoyo.com/upload/2022/07/29/3b64d8b45442a8f23f63c6eff357c0c6_8258023889648556126.png) | 89 × 135 |
| gi-chibi-1103.webp | 原神 | [多莉 · 坏笑](https://patchwiki.biligame.com/images/ys/8/8c/bkz1a3rrbll9r4gm5xddqvuh559x57z.png) | 274 × 340 |
| hsr-chibi-2214.webp | 崩坏：星穹铁道 | [灵砂 · 阴阳怪气](https://bbs-static.miyoushe.com/static/2024/09/10/a969cd1838d0007dc47c55f6a66d605b_5888182275429413927.png) | 131 × 132 |
| zzz-chibi-3053.webp | 绝区零 | [叶瞬光 · 看书](https://bbs-static.miyoushe.com/static/2026/06/18/2186ce6a7a7c941d862ec16027448b60_7349421752129282874.png) | 123 × 119 |
| hi3-chibi-3079.webp | 崩坏3 | [希娜狄雅 · 祝你好运](https://bbs-static.miyoushe.com/static/2026/07/02/f0269520b920a8597709c94c94b0c6f0_4003370689668072413.png) | 104 × 86 |
| gi-pack-17-06.webp | 原神 | [柯莱 · 香气](https://patchwiki.biligame.com/images/ys/d/d9/jqpfq3gao8kyri2o5adatj69y5ki8ow.png) | 273 × 340 |
| hsr-chibi-2159.webp | 崩坏：星穹铁道 | [云璃 · 威慑](https://bbs-static.miyoushe.com/static/2024/07/31/33f69e7df0fb9d06592379f11d7ba6ba_1797154502027561525.png) | 131 × 132 |
| zzz-chibi-3198.webp | 绝区零 | [克拉蕾·弗林特 · 甜食控](https://bbs-static.miyoushe.com/static/2026/10/26/ca7aa32e0ca5b81a7e67cc29474a73e7_6508165727100425427.png) | 137 × 118 |
| gi-chibi-1262.webp | 原神 | [月桂 · 一帆风顺](https://patchwiki.biligame.com/images/ys/d/d3/rwgbl3xgnqgdcphnborajalb3rqk0ge.png) | 292 × 272 |
| hsr-chibi-1793.webp | 崩坏：星穹铁道 | [桂乃芬 · 惊](https://bbs-static.miyoushe.com/static/2023/11/07/feb46dc482bc621cc68058b0f77478d6_3301492614879353942.png) | 142 × 131 |
| zzz-chibi-3065.webp | 绝区零 | [狛野真斗 · 帅哥挠头](https://bbs-static.miyoushe.com/static/2026/06/18/b4f87f4bd84e90baa932362a0c8e799e_822181054368483696.png) | 118 × 120 |
| gi-chibi-1166.webp | 原神 | [坎蒂丝 · 守护](https://patchwiki.biligame.com/images/ys/e/e7/5ygagdmsov8s9mcz56vtp0ndefinejo.png) | 271 × 340 |
| hsr-chibi-2430.webp | 崩坏：星穹铁道 | [大黑塔 · 自信](https://bbs-static.miyoushe.com/static/2025/01/15/420a64ccd816917e5bd8c48374a39d55_2322216643190036639.png) | 130 × 138 |
| zzz-chibi-3054.webp | 绝区零 | [叶瞬光 · 爱心便当](https://bbs-static.miyoushe.com/static/2026/06/18/a7922c7d8c023f07655623b317a2d455_2186362323717926908.png) | 118 × 124 |
| gi-chibi-1153.webp | 原神 | [赛诺 · 出场](https://patchwiki.biligame.com/images/ys/1/18/o946cc1q0qubcmbuj5zsl4epbl5r8ls.png) | 254 × 340 |
| hsr-chibi-2305.webp | 崩坏：星穹铁道 | [丹恒 · 不猴](https://bbs-static.miyoushe.com/static/2024/10/23/9a950bcc562f8856011f17bb8bf79410_5880325678903825667.png) | 130 × 130 |
| zzz-chibi-1993.webp | 绝区零 | [铃 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/86aed25342a127321aa7a469f111d52d_2959126012583825986.png) | 117 × 136 |
| gi-chibi-2177.webp | 原神 | [妮露 · 告别](https://patchwiki.biligame.com/images/ys/2/27/9tjc7vh8jxspq6t4o7uyyulothumk8c.png) | 254 × 251 |
| hsr-chibi-1919.webp | 崩坏：星穹铁道 | [王下一桶 · 注意](https://bbs-static.miyoushe.com/static/2024/01/31/8ebe812dbd3b3d0a8d41d254eb0a9f48_519576380870141726.png) | 143 × 130 |
| zzz-chibi-2002.webp | 绝区零 | [安东·伊万诺夫 · 漫步](https://bbs-static.miyoushe.com/static/2024/03/21/8fe47df50ba7e17e012e8ba5baaaad49_4838310462379389617.png) | 116 × 142 |
| gi-chibi-2368.webp | 原神 | [恰斯卡 · 放心](https://patchwiki.biligame.com/images/ys/0/05/40jwx4do8wo7lrmdxbac873fizgf841.png) | 250 × 250 |
| hsr-chibi-1554.webp | 崩坏：星穹铁道 | [阿兰 · 抱抱](https://bbs-static.miyoushe.com/static/2023/07/11/2d27bd11a61fb8f53ae00bef8b794fd2_85656851373122952.png) | 140 × 130 |
| zzz-chibi-3196.webp | 绝区零 | [菲欧妮·蕾法爱菈 · 虚弱](https://bbs-static.miyoushe.com/static/2026/10/26/8a8dc79ceefa7e111e0e20b949903a8e_755417333513175665.png) | 133 × 116 |
| gi-chibi-2547.webp | 原神 | [伊安珊 · 时间到了](https://patchwiki.biligame.com/images/ys/e/e2/oc2213l4g4azy4cs2um29rfxuxfu3lo.png) | 254 × 250 |
| hsr-chibi-2649.webp | 崩坏：星穹铁道 | [刻律德菈 · 公平](https://bbs-static.miyoushe.com/static/2025/07/02/9d3aed921ac284aa72809baad2103d4d_2351694711926901256.png) | 129 × 133 |
| zzz-chibi-3061.webp | 绝区零 | [伊德海莉 · 妩媚](https://bbs-static.miyoushe.com/static/2026/06/18/5e7f0662840c03e67044d65a248fd1a1_4165676262547983511.png) | 116 × 128 |
| gi-pack-25-14.webp | 原神 | [流浪者 · 风刃](https://patchwiki.biligame.com/images/ys/4/40/rpt6xlt071anh6ddpeageorsr9fbemy.png) | 250 × 250 |
| hsr-chibi-2379.webp | 崩坏：星穹铁道 | [忘归人 · 捧脸](https://bbs-static.miyoushe.com/static/2024/12/04/f64004b956e681acb8269afaa7d0e171_3006091689348011628.png) | 129 × 135 |
| zzz-chibi-3045.webp | 绝区零 | [星徽·比利 · 爱你](https://bbs-static.miyoushe.com/static/2026/06/18/21f01c659dedcc730b4f23046ab5bd3e_3533835604202824163.png) | 136 × 116 |
| gi-pack-38-07.webp | 原神 | [茜特菈莉 · 毛球](https://patchwiki.biligame.com/images/ys/b/ba/gvzfw5q57zg59yhodcv71rz1oomr12w.png) | 252 × 250 |
| hsr-chibi-2372.webp | 崩坏：星穹铁道 | [希儿 · 我来了](https://bbs-static.miyoushe.com/static/2024/12/04/050788846b73b090fc7f45eb4ae0d150_8945741357609739083.png) | 138 × 129 |
| zzz-chibi-3199.webp | 绝区零 | [蕾米埃尔·丹 · 喝奶茶](https://bbs-static.miyoushe.com/static/2026/10/26/4ff2f5091ab699bb55877db812375e66_4498699491971830658.png) | 116 × 114 |
| gi-pack-42-02.webp | 原神 | [丝柯克 · 哼歌](https://patchwiki.biligame.com/images/ys/9/94/pyp979po4a3da48v2m4redxuacgoikr.png) | 250 × 251 |
| hsr-chibi-2320.webp | 崩坏：星穹铁道 | [乱破 · 什么](https://bbs-static.miyoushe.com/static/2024/10/23/ba2759f4042cb918edec167047d792b8_7628521515923460211.png) | 129 × 132 |
| zzz-chibi-3049.webp | 绝区零 | [南宫羽 · 财运亨通](https://bbs-static.miyoushe.com/static/2026/06/18/3211c3108ee671fe31a23b5fcf09b347_42623151340090206.png) | 126 × 114 |
| gi-chibi-3191.webp | 原神 | [沃雅妮莎 · 唱歌](https://patchwiki.biligame.com/images/ys/d/d2/gn2f3gsjetbfbmn9r48ppupsd9mfzpq.png) | 251 × 249 |
| hsr-chibi-1787.webp | 崩坏：星穹铁道 | [藿藿 · 好痛](https://bbs-static.miyoushe.com/static/2023/11/07/93326ec6a7d99d3b20fa6ba9c70979e5_4473453907417676491.png) | 143 × 129 |
| zzz-chibi-3040.webp | 绝区零 | [维琳娜 · 微笑](https://bbs-static.miyoushe.com/static/2026/06/18/23bf67ce0c8a78928bac341f983432b9_1174739052576733877.png) | 123 × 113 |
| gi-chibi-795.webp | 原神 | [琴 · 点赞](https://patchwiki.biligame.com/images/ys/8/83/i5s27uoxbact2igk9w9hm43efct0pb9.png) | 256 × 249 |
| hsr-chibi-1671.webp | 崩坏：星穹铁道 | [艾丝妲 · 发红包](https://bbs-static.miyoushe.com/static/2023/08/23/31351e7491e6523505d5d1ef85b83430_2386177510293938242.png) | 140 × 129 |
| zzz-chibi-3050.webp | 绝区零 | [千夏 · 听歌](https://bbs-static.miyoushe.com/static/2026/06/18/52401c54cd0aa5d9b50e7667606ee4cb_4341074134766031699.png) | 116 × 112 |
| gi-chibi-1950.webp | 原神 | [刻晴 · 购物](https://patchwiki.biligame.com/images/ys/2/2b/44d3wjlbruncnl8vnzwl1aeqo91ksbs.png) | 249 × 252 |
| hsr-chibi-2307.webp | 崩坏：星穹铁道 | [波提欧 · 热舞](https://bbs-static.miyoushe.com/static/2024/10/23/9a43bab3b668e1623323c67f1d7064ee_639689320587976243.png) | 130 × 128 |
| zzz-chibi-3200.webp | 绝区零 | [蕾米埃尔·丹 · 疏离](https://bbs-static.miyoushe.com/static/2026/10/26/dc052521d839a57051080cad3998e055_8019284337585608871.png) | 128 × 111 |
| gi-chibi-2550.webp | 原神 | [瓦雷莎 · 充满力量](https://patchwiki.biligame.com/images/ys/3/3f/d7ixocqg0exkxzijwl248l5ovzfalv1.png) | 252 × 248 |
| hsr-chibi-2019.webp | 崩坏：星穹铁道 | [小哈努 · 埋伏](https://bbs-static.miyoushe.com/static/2024/03/28/f8307fffc3c8f1905d311ad24fc3d00b_6561272584977498057.png) | 128 × 134 |
| zzz-chibi-3057.webp | 绝区零 | [琉音 · 礼貌微笑](https://bbs-static.miyoushe.com/static/2026/06/18/19d9acb2caf2fd664de20c486e55e7e9_5932093121165666509.png) | 136 × 110 |
| gi-chibi-2032.webp | 原神 | [丽莎 · 休息一会](https://patchwiki.biligame.com/images/ys/f/f2/07ircg1365gunj8reyo129fzw6ugdw7.png) | 248 × 250 |
| hsr-chibi-934.webp | 崩坏：星穹铁道 | [希露瓦 · 放电](https://img-static.mihoyo.com/communityweb/upload/9f49c04a7aeb5324760df769e1d9acbe.png) | 144 × 128 |
| zzz-chibi-3197.webp | 绝区零 | [克拉蕾·弗林特 · 被戳穿](https://bbs-static.miyoushe.com/static/2026/10/26/e1352943b6ef5dddd6a37b25463f3708_9060219318881895736.png) | 134 × 108 |
| gi-chibi-2022.webp | 原神 | [千织 · 装傻](https://patchwiki.biligame.com/images/ys/1/14/pbflg3nvqtebmlxpizyzajxbszhgu4l.png) | 252 × 248 |
| hsr-chibi-925.webp | 崩坏：星穹铁道 | [姬子 · 微笑](https://img-static.mihoyo.com/communityweb/upload/17f60d2d36be5f75d00d88804df4a0c4.png) | 127 × 135 |
| zzz-chibi-2683.webp | 绝区零 | [潘引壶 · 做饭](https://bbs-static.miyoushe.com/static/2025/07/21/e69ed6192a40e1c6731c08c0c2a25441_661385207997950952.png) | 135 × 107 |
| gi-pack-39-01.webp | 原神 | [梦见月瑞希 · 清梦](https://patchwiki.biligame.com/images/ys/7/73/9k9mbo545l4oz9rzdc1bnt41q9mpn28.png) | 248 × 248 |
| hsr-chibi-3000.webp | 崩坏：星穹铁道 | [绯英 · 好累](https://bbs-static.miyoushe.com/static/2026/04/22/e5c440d5937d4feff5b6cf5deaf9d32a_2868733075959085637.png) | 127 × 130 |
| zzz-chibi-3068.webp | 绝区零 | [「席德」 · 浇花](https://bbs-static.miyoushe.com/static/2026/06/18/d396a1f8137160b031298aee183ae0bd_4151382604216765868.png) | 106 × 126 |
| gi-chibi-630.webp | 原神 | [辛焱 · 冲呀](https://patchwiki.biligame.com/images/ys/f/f7/nr4m1ej83xoreizpcw74x41zdk61h09.png) | 250 × 247 |
| hsr-chibi-2767.webp | 崩坏：星穹铁道 | [长夜月 · 去吧](https://bbs-static.miyoushe.com/static/2025/09/24/971ad2ad0b57081a0ce39f2c51e90e0b_3945987974602820885.png) | 132 × 127 |
| zzz-chibi-2915.webp | 绝区零 | [爱芮 · 微笑](https://bbs-static.miyoushe.com/static/2026/02/04/567ebe7cc5d8aacbe4a5811895b2357f_2575798807948282868.png) | 110 × 106 |
| gi-chibi-497.webp | 原神 | [芭芭拉 · 害羞](https://patchwiki.biligame.com/images/ys/b/b9/ghif409tx5lsy4y7gchcrq3nh83ghfj.png) | 256 × 247 |
| hsr-chibi-2167.webp | 崩坏：星穹铁道 | [白露 · 灭火](https://bbs-static.miyoushe.com/static/2024/07/31/213614cd6275ec54d80fe9f84a0edf62_6334766189957723007.png) | 140 × 127 |
| zzz-chibi-2923.webp | 绝区零 | [千夏 · 自信](https://bbs-static.miyoushe.com/static/2026/02/04/8ba9e36870fef6e6f1361e716b96133c_3638859188477930080.png) | 126 × 106 |
| gi-chibi-3091.webp | 原神 | [茜特菈莉 · 睡了](https://patchwiki.biligame.com/images/ys/5/57/7uvrl4x3jsblk00nep9ti7yzjoa2ieq.png) | 246 × 253 |
| hsr-chibi-923.webp | 崩坏：星穹铁道 | [黑塔 · 你说咩啊](https://img-static.mihoyo.com/communityweb/upload/27fb9141bd6d9a72a5ebff8b6ae10a00.png) | 133 × 127 |
| zzz-chibi-3056.webp | 绝区零 | [照 · 裁决](https://bbs-static.miyoushe.com/static/2026/06/18/f2d9db0348ccf2821a982cdeadbef5de_4258722712995270778.png) | 132 × 105 |
| gi-chibi-3009.webp | 原神 | [多莉 · 亏了](https://patchwiki.biligame.com/images/ys/0/09/4drxujsr6bc7awdwsza4b27dkq9v03o.png) | 250 × 246 |
| hsr-chibi-2996.webp | 崩坏：星穹铁道 | [千冶•刃 · 看剑](https://bbs-static.miyoushe.com/static/2026/04/22/350ca9981bf14fa8e0d366fd4b33703e_1904352660124587219.png) | 127 × 126 |
| zzz-chibi-3205.webp | 绝区零 | [佩洛伊斯 · 爱心](https://bbs-static.miyoushe.com/static/2026/10/26/5c88bcf5d3ce4032ca70639fe9ccc7aa_6077466149337753857.png) | 131 × 104 |
| gi-chibi-320.webp | 原神 | [莫娜 · 比心](https://patchwiki.biligame.com/images/ys/e/e6/mmbfl6mnaxb09bmsjpzwi704mzr49tw.png) | 248 × 246 |
| hsr-chibi-2489.webp | 崩坏：星穹铁道 | [万敌 · 健身](https://bbs-static.miyoushe.com/static/2025/02/26/a131c59f56eb720ae2db992a7916ae27_2266879648150960910.png) | 126 × 133 |
| zzz-chibi-3058.webp | 绝区零 | [琉音 · 敷衍](https://bbs-static.miyoushe.com/static/2026/06/18/568e01942a2c228f19e8f3735e760914_1474519127055426290.png) | 122 × 104 |
| gi-chibi-2476.webp | 原神 | [梦见月瑞希 · 难受](https://patchwiki.biligame.com/images/ys/8/87/dof90xidlyd5n331250lhkhdas2wgk4.png) | 254 × 246 |
| hsr-chibi-1350.webp | 崩坏：星穹铁道 | [素裳 · 冲鸭](https://upload-bbs.miyoushe.com/upload/2023/03/09/a785e557e39e100ce93d80508f112615_3814701686582051674.png) | 140 × 126 |
| zzz-chibi-3206.webp | 绝区零 | [佩洛伊斯 · 摸头](https://bbs-static.miyoushe.com/static/2026/10/26/91bc26f6688a9a78e6123861b49220ce_7429406397843987276.png) | 134 × 102 |
| gi-chibi-2031.webp | 原神 | [安柏 · 加密通话](https://patchwiki.biligame.com/images/ys/f/ff/8z5hfr0a3k6plaong1vrxxyu32pza0v.png) | 246 × 250 |
| hsr-chibi-1723.webp | 崩坏：星穹铁道 | [停云 · 扇风](https://bbs-static.miyoushe.com/static/2023/10/07/3f2bced2ab31ea6b4e36881d5415d413_3048389265191318558.png) | 126 × 141 |
| zzz-chibi-3055.webp | 绝区零 | [照 · 舔爪](https://bbs-static.miyoushe.com/static/2026/06/18/d6220581eeb67c7b6de500ec93e432d1_789084461270191139.png) | 101 × 103 |
| gi-chibi-1904.webp | 原神 | [神里绫人 · 无言](https://patchwiki.biligame.com/images/ys/2/29/gfhy928brft7v6o8z3y44yuewegn9h9.png) | 254 × 246 |
| hsr-chibi-2429.webp | 崩坏：星穹铁道 | [阿格莱雅 · 泡澡](https://bbs-static.miyoushe.com/static/2025/01/15/25dc31427be902d7cfb57ea6aae84f7e_581785723496381602.png) | 131 × 125 |
| zzz-chibi-3209.webp | 绝区零 | [希格莉德·德拉叙尔 · 奔跑](https://bbs-static.miyoushe.com/static/2026/10/26/002c332963c15d6847d94b12a7611580_5378896244908961338.png) | 99 × 126 |
| gi-chibi-1589.webp | 原神 | [凯亚 · 偷心大盗](https://patchwiki.biligame.com/images/ys/2/20/mge1hqq6aei6auxhcdevcc43hydxe7y.png) | 246 × 250 |
| hsr-chibi-2319.webp | 崩坏：星穹铁道 | [乱破 · 忍者](https://bbs-static.miyoushe.com/static/2024/10/23/595e1a8b31084cfd642d9e312877b990_7942355470926899698.png) | 125 × 133 |
| zzz-chibi-2259.webp | 绝区零 | [柏妮思 · 登场](https://bbs-static.miyoushe.com/static/2024/09/29/1bcad7c28e7111bb8cc0ff425d5a9193_4344042622126448272.png) | 126 × 98 |
| gi-chibi-1591.webp | 原神 | [柯莱 · 模仿](https://patchwiki.biligame.com/images/ys/3/38/7b7am5e6hsqrihhqdurha79c0qtvmss.png) | 246 × 251 |
| hsr-chibi-2156.webp | 崩坏：星穹铁道 | [云璃 · 期待](https://bbs-static.miyoushe.com/static/2024/07/31/fdc5e0e30e577fb208f29effa93510ed_8442612635207222552.png) | 125 × 134 |
| zzz-chibi-3043.webp | 绝区零 | [普罗米娅 · 淋雨](https://bbs-static.miyoushe.com/static/2026/06/18/8becbc2e97e724f440208f8f8ed8fc28_380916544237028970.png) | 97 × 110 |
| gi-pack-34-10.webp | 原神 | [娜维娅 · 轻快](https://patchwiki.biligame.com/images/ys/2/24/gpbmel6hgjhnu7c4dqi43s18xo64vfq.png) | 246 × 250 |
| hsr-chibi-3178.webp | 崩坏：星穹铁道 | [真珠 · 不能理解](https://bbs-static.miyoushe.com/static/2026/09/28/250941060fcf6560ddbf1a152847bab7_5101728742502868631.png) | 131 × 124 |
| zzz-chibi-2684.webp | 绝区零 | [潘引壶 · 支持](https://bbs-static.miyoushe.com/static/2025/07/21/04f7c7399d8763b5520ad505a9816d69_221798542938701262.png) | 135 × 97 |
| gi-chibi-325.webp | 原神 | [温迪 · 期待](https://patchwiki.biligame.com/images/ys/f/fe/k8s3b272h5fdoynr0a9lmelp3h7x9li.png) | 245 × 246 |
| hsr-chibi-2941.webp | 崩坏：星穹铁道 | [爻光 · 消失](https://bbs-static.miyoushe.com/static/2026/02/13/ab7362d5d6819bf0df0d92b6217aca99_4537458782154740548.png) | 124 × 126 |
| zzz-chibi-1829.webp | 绝区零 | [比利·奇德 · 呜呜呜](https://bbs-static.miyoushe.com/static/2023/11/16/189d73f83e4892766ac8197f2df156d0_3183903856565806928.png) | 144 × 144 |
| gi-chibi-3021.webp | 原神 | [雅珂达 · 不敢相信](https://patchwiki.biligame.com/images/ys/a/af/4yi6542br4o66bj0lnf51bvdsrbv1d6.png) | 253 × 245 |
| hsr-chibi-2945.webp | 崩坏：星穹铁道 | [火花 · 求赞](https://bbs-static.miyoushe.com/static/2026/02/13/a55206e4ab5337c9dbdbe9f48e91222b_4801169524521296524.png) | 124 × 128 |
| gi-chibi-2465.webp | 原神 | [早柚 · 被发现了](https://patchwiki.biligame.com/images/ys/a/af/36pfutzue1qtuxomhnwrb4c8h0cswza.png) | 245 × 248 |
| hsr-chibi-2946.webp | 崩坏：星穹铁道 | [火花 · 挤](https://bbs-static.miyoushe.com/static/2026/02/13/960cbbe72634bc988bb1f1de9b6df911_3199576450501899174.png) | 125 × 124 |
| gi-chibi-457.webp | 原神 | [烟绯 · 得意](https://patchwiki.biligame.com/images/ys/2/24/7dsfsm1yx3a2vjx1u7igd3izg460aav.png) | 245 × 252 |
| hsr-chibi-2771.webp | 崩坏：星穹铁道 | [丹恒•腾荒 · 欲言又止](https://bbs-static.miyoushe.com/static/2025/09/24/974b81f27e89542bd13d6301e5c519b0_8589664780999767219.png) | 124 × 134 |
| gi-chibi-504.webp | 原神 | [琴 · 赞扬](https://patchwiki.biligame.com/images/ys/4/43/emuobicikune8xiepwegwfxxe4y7x29.png) | 256 × 244 |
| hsr-chibi-2308.webp | 崩坏：星穹铁道 | [波提欧 · 捏脸](https://bbs-static.miyoushe.com/static/2024/10/23/2682c429aad6d62261133e5913b7b2bb_6174925062193917619.png) | 131 × 124 |
| gi-chibi-2734.webp | 原神 | [伊涅芙 · 失忆](https://patchwiki.biligame.com/images/ys/b/b1/af6ehpobp1ylzy9dknqvxb9obyeeehf.png) | 250 × 244 |
| hsr-chibi-2211.webp | 崩坏：星穹铁道 | [貊泽 · 无语](https://bbs-static.miyoushe.com/static/2024/09/10/a858892127395d0d8f8cacf42479cacc_3718580379398331753.png) | 124 × 129 |
| gi-pack-06-02.webp | 原神 | [优菈 · 冰舞](https://patchwiki.biligame.com/images/ys/4/4d/hgcm5jls8o87qy12tlytsk2us3q31bv.png) | 244 × 246 |
| hsr-chibi-2119.webp | 崩坏：星穹铁道 | [萨姆 · 出击](https://bbs-static.miyoushe.com/static/2024/06/19/ef939dd02fa4e48c6de1ca2ad661ac88_5558307353343114792.png) | 139 × 124 |
| gi-pack-29-06.webp | 原神 | [夏沃蕾 · 花束](https://patchwiki.biligame.com/images/ys/c/c6/cg7pu3j03iym7qstpsmf4plol6af8xq.png) | 244 × 250 |
| hsr-chibi-928.webp | 崩坏：星穹铁道 | [克拉拉 · 给你心心](https://img-static.mihoyo.com/communityweb/upload/54f6c5f6a4bf851877158b0000e636c5.png) | 128 × 124 |
| gi-pack-33-10.webp | 原神 | [赛索斯 · 晨光](https://patchwiki.biligame.com/images/ys/0/0a/bgmaejwmkpnoppwc8bdy3ctg2i7vyq2.png) | 244 × 250 |
| hsr-chibi-2483.webp | 崩坏：星穹铁道 | [奇美拉 · 点赞](https://bbs-static.miyoushe.com/static/2025/02/26/ef8c86003ce5397d98ecce574ffeed9e_5817017236091018001.png) | 131 × 123 |
| gi-pack-44-11.webp | 原神 | [菈乌玛 · 露珠](https://patchwiki.biligame.com/images/ys/2/21/jsoebew2xzoliv2b525e42qbjdztw24.png) | 252 × 244 |
| hsr-chibi-2561.webp | 崩坏：星穹铁道 | [那刻夏 · 看穿](https://bbs-static.miyoushe.com/static/2025/04/09/5dc609b31f535d645d398dd7f5a7f6ad_8675544968763252323.png) | 123 × 124 |
| gi-chibi-2441.webp | 原神 | [蓝砚 · 打招呼](https://patchwiki.biligame.com/images/ys/0/0f/0juynrq9c40qs5c3zxbuz46xv7fj0ud.png) | 252 × 243 |
| hsr-chibi-1931.webp | 崩坏：星穹铁道 | [黑天鹅 · 比心](https://bbs-static.miyoushe.com/static/2024/01/31/f88460a43c35c65ffe0c70ef55f9183b_6083363424593931680.png) | 142 × 123 |
| gi-chibi-2894.webp | 原神 | [兹白 · 新年快乐](https://patchwiki.biligame.com/images/ys/6/66/1kva9tlhm68h80ttxdp8waidd8ntyoe.png) | 249 × 243 |
| hsr-chibi-1726.webp | 崩坏：星穹铁道 | [青雀 · 自摸](https://bbs-static.miyoushe.com/static/2023/10/07/5544bdda374594956bd665016ae6c315_3206484229771419050.png) | 141 × 123 |
| gi-chibi-3032.webp | 原神 | [洛恩 · 威胁](https://patchwiki.biligame.com/images/ys/3/3d/ruduyjltvjvjv0t7l8ny9botn9idjdf.png) | 254 × 243 |
| hsr-chibi-2999.webp | 崩坏：星穹铁道 | [绯英 · 认可](https://bbs-static.miyoushe.com/static/2026/04/22/fcba4a5173078121a272741c1a28acde_2349871261531432433.png) | 125 × 122 |
| gi-chibi-580.webp | 原神 | [九条裟罗 · 冲锋](https://patchwiki.biligame.com/images/ys/e/e4/rrwd9k3yan7dwtwz3jlo6zqfbrjcyzz.png) | 243 × 254 |
| hsr-chibi-2654.webp | 崩坏：星穹铁道 | [海瑟音 · 忠诚](https://bbs-static.miyoushe.com/static/2025/07/02/6f5934cd99c8177eacffb1ec782178e2_8605926472694942681.png) | 122 × 129 |
| gi-pack-14-03.webp | 原神 | [神里绫人 · 翻阅](https://patchwiki.biligame.com/images/ys/7/70/m2b8ymeqm3bmguslgppqono5il2rmq1.png) | 243 × 252 |
| hsr-chibi-2653.webp | 崩坏：星穹铁道 | [海瑟音 · 嘘](https://bbs-static.miyoushe.com/static/2025/07/02/f290bd217bf0b0fe6b3edc21f70e8067_4537923600744384979.png) | 122 × 130 |
| gi-chibi-2601.webp | 原神 | [伊法 · 惊讶](https://patchwiki.biligame.com/images/ys/d/dc/3lgttcyqut5z7pzinkgn6bc4r0uyfym.png) | 242 × 246 |
| hsr-chibi-2171.webp | 崩坏：星穹铁道 | [椒丘 · 笑](https://bbs-static.miyoushe.com/static/2024/07/31/5e1c8bfa0290aacd867a03e0060c4e7a_8925922660288055766.png) | 122 × 136 |
| gi-chibi-685.webp | 原神 | [五郎 · 星星眼](https://patchwiki.biligame.com/images/ys/2/2b/hrs3l25gmblny1cd5mm4yb22c1spn36.png) | 242 × 248 |
| hsr-chibi-2005.webp | 崩坏：星穹铁道 | [折纸小鸟 · 汗颜](https://bbs-static.miyoushe.com/static/2024/03/28/95aeedaa6a74f8520812f23d7ead97b6_7304572962072013202.png) | 122 × 136 |
| gi-chibi-1365.webp | 原神 | [白术 · 阴沉](https://patchwiki.biligame.com/images/ys/2/26/ak4otkpkxz49c6x9o5s25ox346ub4t1.png) | 242 × 248 |
| hsr-chibi-2480.webp | 崩坏：星穹铁道 | [迷迷 · 心心](https://bbs-static.miyoushe.com/static/2025/02/26/59704af3029f9349ae500970bd781c7c_6406211464958421462.png) | 121 × 126 |
| gi-chibi-1962.webp | 原神 | [闲云 · 相遇即是缘](https://patchwiki.biligame.com/images/ys/8/81/aedislx6mwgyjjmdma6fhg3c8jn5kxr.png) | 242 × 249 |
| hsr-chibi-2478.webp | 崩坏：星穹铁道 | [迷迷 · 抱](https://bbs-static.miyoushe.com/static/2025/02/26/c77ba056be53eb5bb839afa8cc7141ac_6365165822738132296.png) | 121 × 125 |
| gi-pack-37-08.webp | 原神 | [欧洛伦 · 点亮](https://patchwiki.biligame.com/images/ys/2/2f/cclpsnztug5kcz2wn30t2poq93i9ezj.png) | 254 × 242 |
| hsr-chibi-2992.webp | 崩坏：星穹铁道 | [球棒浣熊 · 来了](https://bbs-static.miyoushe.com/static/2026/04/22/369f23590b40f3eebc0122f34cf2a53a_3026562591292413437.png) | 127 × 120 |
| gi-chibi-3085.webp | 原神 | [哥伦比娅 · 耶](https://patchwiki.biligame.com/images/ys/2/2b/7ovnom4knii8ykehvvpfquktl7hhrsn.png) | 241 × 250 |
| hsr-chibi-2661.webp | 崩坏：星穹铁道 | [白厄 · 再见](https://bbs-static.miyoushe.com/static/2025/07/02/814a6e8744d5867d5cb9aadde1702a9d_6655236739132159661.png) | 120 × 133 |
| gi-chibi-3089.webp | 原神 | [七七 · 迷路](https://patchwiki.biligame.com/images/ys/3/31/q17cw29777yrgkulrfbldg16w2gekml.png) | 241 × 252 |
| hsr-chibi-3172.webp | 崩坏：星穹铁道 | [开拓者 · 加油](https://bbs-static.miyoushe.com/static/2026/09/28/ed1372b34dbd82e92836ca55a550c6f3_7292177922225906488.png) | 121 × 119 |
| gi-chibi-2858.webp | 原神 | [雅珂达 · 害羞](https://patchwiki.biligame.com/images/ys/f/fb/3yv02hvmd1pa331niats1eyvpllf56b.png) | 254 × 241 |
| hsr-chibi-3171.webp | 崩坏：星穹铁道 | [开拓者 · 鼓舞](https://bbs-static.miyoushe.com/static/2026/09/28/11a3bedd6e28350631d192631dc47beb_6721849538540041074.png) | 121 × 119 |
| gi-chibi-2960.webp | 原神 | [菲谢尔 · 失败了](https://patchwiki.biligame.com/images/ys/1/1a/8522wypu5xwvj5f3idt3moyrpm4dls7.png) | 243 × 241 |
| hsr-chibi-3113.webp | 崩坏：星穹铁道 | [姬子 · 自信](https://bbs-static.miyoushe.com/static/2026/07/15/c63420cbb3771c55fdb93355174a573e_1340334553565979346.png) | 119 × 120 |
| gi-chibi-3186.webp | 原神 | [薇斯纳 · 得意](https://patchwiki.biligame.com/images/ys/d/d6/5bmnqhacih2viztzag92l12wxrrada6.png) | 240 × 240 |
| hsr-chibi-2949.webp | 崩坏：星穹铁道 | [不死途 · 疲惫](https://bbs-static.miyoushe.com/static/2026/02/13/beb9056dc8b0df3686b1614c4a1bb998_7833446484185293517.png) | 119 × 119 |
| gi-chibi-3194.webp | 原神 | [兹白 · 佳节](https://patchwiki.biligame.com/images/ys/3/3d/k41nikp7lf3y4x22wj8f5qauy1ew73j.png) | 255 × 240 |
| hsr-chibi-2995.webp | 崩坏：星穹铁道 | [千冶•刃 · 蓄势待发](https://bbs-static.miyoushe.com/static/2026/04/22/2c3e3ab9608c6c7cdd79b014115844ad_7644576392853461124.png) | 120 × 118 |
| gi-chibi-2898.webp | 原神 | [那维莱特 · 送礼](https://patchwiki.biligame.com/images/ys/9/99/b3t2k238fw8zej52eoe2e6wra375j8m.png) | 240 × 244 |
| hsr-chibi-2558.webp | 崩坏：星穹铁道 | [风堇 · 试试看](https://bbs-static.miyoushe.com/static/2025/04/09/3d934f108fc02be9847ef0ea9c7f1626_8617054801384912112.png) | 125 × 118 |
| gi-chibi-3017.webp | 原神 | [玛拉妮 · 提问](https://patchwiki.biligame.com/images/ys/b/b6/haxhrtnn9z23wfv44khfqz3cqd7nilt.png) | 240 × 249 |
| hsr-chibi-2552.webp | 崩坏：星穹铁道 | [赛飞儿 · 可爱](https://bbs-static.miyoushe.com/static/2025/04/09/21c53081d1273150ed1ebcfe50bcca0f_4290837416388215185.png) | 120 × 117 |
| gi-chibi-1375.webp | 原神 | [莱依拉 · 加油](https://patchwiki.biligame.com/images/ys/1/17/ld9vgwq6sinemqsm7ke0enr6bw725ja.png) | 240 × 246 |
| hsr-chibi-2879.webp | 崩坏：星穹铁道 | [大丽花 · 满意](https://bbs-static.miyoushe.com/static/2025/12/17/90bec8dd2cbc2eb24c934eac07c0a33f_6309368561975436533.png) | 128 × 116 |
| gi-chibi-2176.webp | 原神 | [妮露 · 祝福](https://patchwiki.biligame.com/images/ys/8/80/ilsbucw4r26m554zyni27znpyfzucea.png) | 240 × 252 |
| hsr-chibi-2614.webp | 崩坏：星穹铁道 | [缇宝 · 可爱](https://bbs-static.miyoushe.com/static/2025/05/26/553f74e02898651ec9b97d5628bd0096_7561953975621558504.png) | 128 × 115 |
| gi-chibi-322.webp | 原神 | [刻晴 · 点赞](https://patchwiki.biligame.com/images/ys/2/27/8ncp1wdz3tpbf0xcrbs6f2i0v03lgxv.png) | 242 × 240 |
| hsr-chibi-3174.webp | 崩坏：星穹铁道 | [叽米 · 晕](https://bbs-static.miyoushe.com/static/2026/09/28/aab10b70fc11e1959cdf61ef33871e89_9002193420853277804.png) | 120 × 112 |
| gi-pack-24-01.webp | 原神 | [绮良良 · 猫爪](https://patchwiki.biligame.com/images/ys/a/ae/87pvha1meb2p741z73t5n1mpzinrcoh.png) | 240 × 250 |
| hsr-chibi-2613.webp | 崩坏：星穹铁道 | [万敌 · 点赞](https://bbs-static.miyoushe.com/static/2025/05/26/d5518bcf9dd9a4d52a2ca1c526f2e1a8_2281348353044740655.png) | 130 × 112 |
| gi-pack-47-02.webp | 原神 | [哥伦比娅 · 轻歌](https://patchwiki.biligame.com/images/ys/3/32/5aqxq0motuwv1f9b3fsa4dz8w547rj4.png) | 240 × 242 |
| hsr-chibi-3166.webp | 崩坏：星穹铁道 | [阿哈 · 笑哭](https://bbs-static.miyoushe.com/static/2026/09/28/3c18f5b560d518a062d2da64a46912b8_7233754095341808541.png) | 127 × 111 |
| gi-chibi-1837.webp | 原神 | [娜维娅 · 自信出发](https://patchwiki.biligame.com/images/ys/4/4a/3mbd0wpb1q3nknrvdaihmfgu0qo22tu.png) | 253 × 239 |
| gi-chibi-2896.webp | 原神 | [嘉明 · 邀请](https://patchwiki.biligame.com/images/ys/2/2c/gf2xv5vh9poclxzz9txu5r38ryiqtbb.png) | 239 × 244 |
| gi-chibi-2889.webp | 原神 | [叶洛亚 · 指挥](https://patchwiki.biligame.com/images/ys/6/6c/qovp5z77u6kqlmqn43qd739u33ngid3.png) | 254 × 239 |
| gi-chibi-2179.webp | 原神 | [绮良良 · 自信](https://patchwiki.biligame.com/images/ys/5/50/68tz8ff2w1zljjsxce260zgr1ekjlee.png) | 239 × 250 |
| gi-chibi-2363.webp | 原神 | [欧洛伦 · 加油](https://patchwiki.biligame.com/images/ys/4/47/5zl4r85rr2cgh7jz5jt4snz7nsttpkg.png) | 239 × 250 |
| gi-chibi-3187.webp | 原神 | [薇斯纳 · 没有](https://patchwiki.biligame.com/images/ys/6/61/baw1erdl7ea57khwdjljz34idhvlppd.png) | 239 × 238 |
| gi-chibi-2740.webp | 原神 | [玛拉妮 · 打卡留念](https://patchwiki.biligame.com/images/ys/9/90/i9zj77nbjocjgra2397crtr0ecubu5z.png) | 238 × 249 |
| gi-chibi-2972.webp | 原神 | [法尔伽 · 写信](https://patchwiki.biligame.com/images/ys/f/fe/st52gtyejuhjwvr7j7krrwjmnvaefd4.png) | 245 × 238 |
| gi-chibi-2751.webp | 原神 | [菈乌玛 · 开会](https://patchwiki.biligame.com/images/ys/5/58/8q04brewosev3mlanuuqzja4jsfnowp.png) | 253 × 238 |
| gi-chibi-2602.webp | 原神 | [伊法 · 无奈](https://patchwiki.biligame.com/images/ys/5/53/ocydskmwbnju5pqr443na1k1ng3kk4n.png) | 238 × 246 |
| gi-chibi-1951.webp | 原神 | [行秋 · 祝福曲](https://patchwiki.biligame.com/images/ys/b/ba/k0poank5064b2ym0tajjjnob85qpo39.png) | 252 × 238 |
| gi-pack-02-14.webp | 原神 | [温迪 · 灵光](https://patchwiki.biligame.com/images/ys/c/cb/atxmq17q42qp56625d8u7zlhhhs5i3w.png) | 238 × 253 |
| gi-pack-38-04.webp | 原神 | [玛薇卡 · 墨镜](https://patchwiki.biligame.com/images/ys/1/10/8ehr9hln4s4bvriqzyi8rh3j0134r7i.png) | 238 × 250 |
| gi-chibi-691.webp | 原神 | [荒泷一斗 · 大笑](https://patchwiki.biligame.com/images/ys/f/f5/h67mkndzfxfft3t1sxxs72q0noa56l5.png) | 237 × 246 |
| gi-chibi-2541.webp | 原神 | [希诺宁 · 不在](https://patchwiki.biligame.com/images/ys/6/63/lpfda3ke3cwurwoo9jy1ginafd956f9.png) | 252 × 237 |
| gi-pack-50-06.webp | 原神 | [莉奈娅 · 邂逅](https://patchwiki.biligame.com/images/ys/9/97/isjlyc8hcfdy2r9zteee3mrilxiqvm5.png) | 240 × 237 |
| gi-chibi-3037.webp | 原神 | [尼可 · 思考](https://patchwiki.biligame.com/images/ys/0/08/qi5m0pkyb4f5ks7ibfogviyd742s32t.png) | 249 × 236 |
| gi-chibi-2542.webp | 原神 | [玛薇卡 · 在嘛](https://patchwiki.biligame.com/images/ys/0/0f/gtountm3jx75iwysqvrof47z3e8g7sv.png) | 251 × 236 |
| gi-chibi-1598.webp | 原神 | [珊瑚宫心海 · 思考](https://patchwiki.biligame.com/images/ys/c/c9/cze6lebu2ukgmv574kl4tljr4qjjyue.png) | 236 × 250 |
| gi-pack-02-03.webp | 原神 | [砂糖 · 疑问](https://patchwiki.biligame.com/images/ys/0/0d/2wt9uwh18ian78dxa50nn23xo6z92fj.png) | 244 × 236 |
| gi-pack-29-02.webp | 原神 | [娜维娅 · 墨镜](https://patchwiki.biligame.com/images/ys/e/ee/r7ahqrrurlhnuz409fo90iiaoaocrhk.png) | 236 × 250 |
| gi-chibi-835.webp | 原神 | [行秋 · 专注](https://patchwiki.biligame.com/images/ys/3/3b/df40li6mm6ku9emtb8e9jryeksda3k6.png) | 256 × 235 |
| gi-chibi-1364.webp | 原神 | [白术 · 关心](https://patchwiki.biligame.com/images/ys/1/1c/d0ffxo3e3gt0ra2xerb9fmfbrzmzdem.png) | 235 × 250 |
| gi-pack-03-09.webp | 原神 | [迪奥娜 · 喵爪](https://patchwiki.biligame.com/images/ys/f/f3/d65wwrpqkk5dy9w36jp0zxfehm344zl.png) | 251 × 235 |
| gi-pack-35-09.webp | 原神 | [基尼奇 · 绿影](https://patchwiki.biligame.com/images/ys/6/68/2hce0v1ycvletv3wgsibpccu26oap2b.png) | 235 × 250 |
| gi-chibi-2549.webp | 原神 | [瓦雷莎 · 晕](https://patchwiki.biligame.com/images/ys/8/8d/jvbjzmm6a6zrbbd6fhnm2c376ooilrb.png) | 234 × 250 |
| gi-chibi-2352.webp | 原神 | [希诺宁 · 哈欠](https://patchwiki.biligame.com/images/ys/7/7d/tlyhvllidl1uzb60ueuk361qh18h2en.png) | 252 × 234 |
| gi-chibi-2090.webp | 原神 | [菲米尼 · 忍住](https://patchwiki.biligame.com/images/ys/c/c9/9iz0baz5yozh6ocxk795fnrei3pom0d.png) | 234 × 250 |
| gi-chibi-450.webp | 原神 | [优菈 · 赞扬](https://patchwiki.biligame.com/images/ys/e/ec/cl6ri7n5jwzhfmn8541u20qsdvsblq0.png) | 234 × 244 |
| gi-pack-26-05.webp | 原神 | [琳妮特 · 猫耳](https://patchwiki.biligame.com/images/ys/6/6c/ctcl4vxnfqujp3q0dgkil1o2juq0oia.png) | 234 × 250 |
| gi-chibi-3182.webp | 原神 | [蓝砚 · 惊讶](https://patchwiki.biligame.com/images/ys/9/93/01xxnmrjzmgke1k4mr9srctovsaag1f.png) | 253 × 233 |
| gi-chibi-2341.webp | 原神 | [赛索斯 · 我？](https://patchwiki.biligame.com/images/ys/0/08/o5ygif7e6tbrq6eozp15rtebnzg9iei.png) | 233 × 244 |
| gi-pack-06-05.webp | 原神 | [烟绯 · 称砣](https://patchwiki.biligame.com/images/ys/d/db/gizv57ci21o0f7puo4wmejm8hhopeys.png) | 233 × 250 |
| gi-pack-17-01.webp | 原神 | [提纳里 · 竖耳](https://patchwiki.biligame.com/images/ys/b/ba/qcts8i09fz3fyfcqg3giwxxg3b6n7w3.png) | 233 × 340 |
| gi-pack-23-07.webp | 原神 | [卡维 · 制图](https://patchwiki.biligame.com/images/ys/a/a1/h0x2h5eb38nwf98sim2fs3jbnos9l6m.png) | 233 × 250 |
| gi-chibi-3038.webp | 原神 | [尼可 · 引导](https://patchwiki.biligame.com/images/ys/5/5b/8yjm4uczzs1ss9uw2a9rm1gd9j6gxlx.png) | 232 × 235 |
| gi-chibi-3007.webp | 原神 | [爱诺 · 懵](https://patchwiki.biligame.com/images/ys/a/a3/8yligiejp5ivmy8qt5qer0bk04aqahp.png) | 254 × 232 |
| gi-chibi-590.webp | 原神 | [香菱 · 星星眼](https://patchwiki.biligame.com/images/ys/1/1b/m5ziw416ekz8x81bhd9qx14fjz3jwp5.png) | 232 × 238 |
| gi-chibi-2104.webp | 原神 | [希格雯 · 打针治疗](https://patchwiki.biligame.com/images/ys/d/db/qh2z3ycrarcm1p528y7b29ye7pccseb.png) | 232 × 250 |
| gi-chibi-2099.webp | 原神 | [久岐忍 · 伸展](https://patchwiki.biligame.com/images/ys/e/e1/7v3ldx7wke0j3ux8ebmimglyjupdhiy.png) | 232 × 250 |
| gi-chibi-2030.webp | 原神 | [罗莎莉亚 · 真没办法](https://patchwiki.biligame.com/images/ys/9/96/ebj345a12gkygteofx1suy4echf211x.png) | 232 × 250 |
| gi-chibi-375.webp | 原神 | [砂糖 · 加油](https://patchwiki.biligame.com/images/ys/a/a2/t2j90o3e35uuokbftjo79tjh2bivy69.png) | 232 × 241 |
| gi-chibi-736.webp | 原神 | [凝光 · 自信](https://patchwiki.biligame.com/images/ys/2/24/e0pdiz23rxambkh9zj4tpp0emxynqwi.png) | 231 × 246 |
| gi-chibi-2174.webp | 原神 | [艾梅莉埃 · 记录](https://patchwiki.biligame.com/images/ys/c/c6/6ao7xwbkutny1zmq8fr2azwj8oifhtr.png) | 231 × 250 |
| gi-chibi-2027.webp | 原神 | [夏沃蕾 · 下不为例](https://patchwiki.biligame.com/images/ys/b/be/kxhr3c6b4spa6ps6qxddk5a082mmf1a.png) | 230 × 250 |
| gi-chibi-2598.webp | 原神 | [欧洛伦 · 请开门](https://patchwiki.biligame.com/images/ys/0/0c/krckd30ux777et7z0cbfeg94bvcsary.png) | 230 × 252 |
| gi-chibi-3033.webp | 原神 | [洛恩 · 兴奋](https://patchwiki.biligame.com/images/ys/f/f6/9ul8j6br5n4bc7f1q4w93zw8mw9vfv3.png) | 229 × 242 |
| gi-chibi-2865.webp | 原神 | [莫娜 · 不耐烦](https://patchwiki.biligame.com/images/ys/2/20/i2uad1j7mxdoiczv5v4bwes1wan17mb.png) | 253 × 228 |
| gi-chibi-2646.webp | 原神 | [丝柯克 · 观察](https://patchwiki.biligame.com/images/ys/d/df/exep0efy1ie92t9b1ckorif7ojd2fdd.png) | 228 × 250 |
| gi-chibi-2632.webp | 原神 | [鹿野院平藏 · 自信](https://patchwiki.biligame.com/images/ys/2/2f/em1jczu7vw8khyrh6uggqy4zu94qgqr.png) | 228 × 243 |
| gi-chibi-1377.webp | 原神 | [珐露珊 · 看我的](https://patchwiki.biligame.com/images/ys/e/ee/6kphd2pomw7wyg9vz4p2ine0ei8wzt2.png) | 250 × 228 |
| gi-chibi-2101.webp | 原神 | [克洛琳德 · 行动开始](https://patchwiki.biligame.com/images/ys/f/fa/7oqswf0xrw329kihfb60gxaax3irtru.png) | 228 × 250 |
| gi-chibi-2028.webp | 原神 | [琳妮特 · 小幸福](https://patchwiki.biligame.com/images/ys/0/0c/ifpc7h34t203z42tl2f6hodzh44cev9.png) | 228 × 250 |
| gi-pack-09-14.webp | 原神 | [刻晴 · 冲锋](https://patchwiki.biligame.com/images/ys/8/8b/9o1e6c8fvgd9hyi0z9ezu8vdjz0m1s2.png) | 228 × 253 |
| gi-pack-28-09.webp | 原神 | [菲米尼 · 低头](https://patchwiki.biligame.com/images/ys/9/92/b525i05q43dqu7vstw7gq5ybu9rrcnp.png) | 228 × 250 |
| gi-chibi-3019.webp | 原神 | [奈芙尔 · 成交](https://patchwiki.biligame.com/images/ys/3/3a/hwkkyla8yy4tubrgpvhqtpurdic5kio.png) | 227 × 245 |
| gi-chibi-3018.webp | 原神 | [娜维娅 · 买这个](https://patchwiki.biligame.com/images/ys/3/39/k500dplvb6fdxsaag9i6p5pvdl8gcqh.png) | 227 × 245 |
| gi-chibi-589.webp | 原神 | [香菱 · 诶嘿嘿](https://patchwiki.biligame.com/images/ys/9/9e/o3ovwzz96j9vhy1utyo118bcbmh0tlk.png) | 227 × 243 |
| gi-chibi-686.webp | 原神 | [五郎 · 开心](https://patchwiki.biligame.com/images/ys/b/b6/bsft6fxkul495ntvz1zs1lrqsaa1qkp.png) | 227 × 249 |
| gi-pack-12-05.webp | 原神 | [云堇 · 开唱](https://patchwiki.biligame.com/images/ys/8/8c/adpxc5a3vyhm3983kbmi5tjg3sex7rs.png) | 227 × 248 |
| gi-chibi-1696.webp | 原神 | [林尼 · 登场](https://patchwiki.biligame.com/images/ys/9/98/kn64tyc5ye08bh79b7zqhis5eljvlbu.png) | 226 × 250 |
| gi-chibi-582.webp | 原神 | [九条裟罗 · 开心](https://patchwiki.biligame.com/images/ys/b/b6/ku49s0fv8vbmq4jzv8wnyz7negtbo50.png) | 226 × 252 |
| gi-chibi-3027.webp | 原神 | [布伦妮 · 遮掩](https://patchwiki.biligame.com/images/ys/0/04/1c3jhdvg07rhs4e1ni0dy39s4grkr4q.png) | 254 × 225 |
| gi-chibi-2854.webp | 原神 | [杜林 · 晚安](https://patchwiki.biligame.com/images/ys/5/50/rg343ji7mg4ltsh1sxjkc9katar9v22.png) | 225 × 244 |
| gi-chibi-2860.webp | 原神 | [流浪者 · 吐槽](https://patchwiki.biligame.com/images/ys/1/11/p201975es2ltrxv7qk5uu2gpf3cn7ck.png) | 253 × 224 |
| gi-chibi-2596.webp | 原神 | [基尼奇 · 脸红](https://patchwiki.biligame.com/images/ys/d/d4/e7yu9uy5mquc94whgk3wlnxy1h49c4i.png) | 224 × 250 |
| gi-chibi-2449.webp | 原神 | [玛薇卡 · 火速前来](https://patchwiki.biligame.com/images/ys/0/04/8eturu35desnjtbq7zoqt696g41b57m.png) | 224 × 252 |
| gi-pack-35-01.webp | 原神 | [玛拉妮 · 海浪](https://patchwiki.biligame.com/images/ys/f/fe/hvpcb34z79jaj6fzqprn22xue0eco3w.png) | 224 × 250 |
| gi-chibi-3145.webp | 原神 | [奥黛塔 · 谢幕](https://patchwiki.biligame.com/images/ys/c/c3/ttrvkqkeqzypsvo5qf94o1lfsdgsfft.png) | 223 × 254 |
| gi-chibi-462.webp | 原神 | [罗莎莉亚 · 嫌弃](https://patchwiki.biligame.com/images/ys/4/4d/77lspelu5z11aqa25ijmcw7vl2ywt1k.png) | 223 × 256 |
| gi-pack-01-16.webp | 原神 | [旅行者 · 荧 · 回眸](https://patchwiki.biligame.com/images/ys/2/28/9vgzaeb8y4b4gi7t084nbvcxfh6ndfy.png) | 223 × 228 |
| gi-chibi-3179.webp | 原神 | [阿罗夏 · 汗](https://patchwiki.biligame.com/images/ys/4/45/gf8rq5qiu78u2hwp3hzmz3pv73fp69m.png) | 221 × 238 |
| gi-chibi-746.webp | 原神 | [云堇 · 偷笑](https://patchwiki.biligame.com/images/ys/1/1c/l96cqebocd09cch6g58qhaa3hmvdxtd.png) | 221 × 246 |
| gi-chibi-3098.webp | 原神 | [夏洛蒂 · 指认](https://patchwiki.biligame.com/images/ys/b/b3/1pd0ip5rb6fqy0j8dqm7gou6x7cpafp.png) | 220 × 244 |
| gi-pack-03-13.webp | 原神 | [刻晴 · 出鞘](https://patchwiki.biligame.com/images/ys/d/d8/ph40y480np6m2023zw1a15zohmz74hm.png) | 220 × 234 |
| gi-pack-08-09.webp | 原神 | [早柚 · 狸猫](https://patchwiki.biligame.com/images/ys/2/2e/8ld1pus6zghhlapn5s332q9gygk4yar.png) | 220 × 248 |
| gi-chibi-3015.webp | 原神 | [莉奈娅 · 展示](https://patchwiki.biligame.com/images/ys/8/83/1ic8mm2d5u6n010bwkr80vp0gwx4odq.png) | 254 × 219 |
| gi-chibi-2339.webp | 原神 | [珐露珊 · 赞！](https://patchwiki.biligame.com/images/ys/b/bb/h9v6o4lclywwypryrdydvczm6rhc9l7.png) | 252 × 219 |
| gi-pack-33-07.webp | 原神 | [希格雯 · 微笑](https://patchwiki.biligame.com/images/ys/b/ba/qalsetyh9fivzw3x5o7z4bq10j4xaft.png) | 218 × 250 |
| gi-pack-01-01.webp | 原神 | [派蒙 · 宝箱](https://patchwiki.biligame.com/images/ys/e/ee/h5oh9i34uxrfqsorycoy2dk2p36da6i.png) | 217 × 239 |
| gi-chibi-3096.webp | 原神 | [桑多涅 · 疑惑](https://patchwiki.biligame.com/images/ys/6/6a/gkbpi3tdzhh0i0sfrvgyc1i4lyw2c0t.png) | 216 × 246 |
| gi-chibi-3023.webp | 原神 | [艾尔海森 · 搞定](https://patchwiki.biligame.com/images/ys/6/6a/rk2v4oex241lp7uziqxrb4qx24fk123.png) | 216 × 236 |
| gi-chibi-2741.webp | 原神 | [恰斯卡 · 松一口气](https://patchwiki.biligame.com/images/ys/1/1f/8ur5qg8vo7kxsaq46hqduye00ws9rat.png) | 216 × 244 |
| gi-chibi-745.webp | 原神 | [云堇 · 期待](https://patchwiki.biligame.com/images/ys/8/81/muyhe4t48cq7ed99ea5e15bf5rpigcx.png) | 216 × 247 |
| gi-pack-04-02.webp | 原神 | [阿贝多 · 画笔](https://patchwiki.biligame.com/images/ys/0/0f/eua68tg3pc1ag5cwpkmuc2dh3nehm5c.png) | 216 × 235 |
| gi-pack-31-04.webp | 原神 | [千织 · 裁剪](https://patchwiki.biligame.com/images/ys/4/49/7ct6slgxlxrqj8747aqdfmdcgftd9ow.png) | 216 × 248 |
| gi-chibi-3020.webp | 原神 | [夏沃蕾 · 抓住](https://patchwiki.biligame.com/images/ys/4/41/fsn5b6uk7x90szujm5n2y500va5vho2.png) | 254 × 214 |
| gi-pack-26-01.webp | 原神 | [林尼 · 魔术](https://patchwiki.biligame.com/images/ys/b/bc/5jyrgwewa119mvved2zjfhy1m0hj8js.png) | 214 × 250 |
| gi-pack-01-13.webp | 原神 | [旅行者 · 空 · 飞行](https://patchwiki.biligame.com/images/ys/a/a2/3nnm2d4o4huho1op52w7pcpjujpjd2y.png) | 247 × 213 |
| gi-pack-05-11.webp | 原神 | [魈 · 降魔](https://patchwiki.biligame.com/images/ys/0/03/9m2943y8alecgs87bsrbs1rki1jdfup.png) | 213 × 251 |
| gi-pack-35-08.webp | 原神 | [卡齐娜 · 欢笑](https://patchwiki.biligame.com/images/ys/8/80/1p5jfa5zmrynsits095nxbxoc7wogvs.png) | 213 × 250 |
| gi-chibi-2175.webp | 原神 | [艾梅莉埃 · 结论](https://patchwiki.biligame.com/images/ys/a/a2/fvbz0msdqzad8np3hg5esxgdureb91r.png) | 212 × 245 |
| gi-chibi-1764.webp | 原神 | [诺艾尔 · 害羞](https://patchwiki.biligame.com/images/ys/c/ca/2i4p49hy98ylsrceeugpnd3cs4ks2z9.png) | 212 × 249 |
| gi-chibi-3014.webp | 原神 | [莉奈娅 · 让我看看](https://patchwiki.biligame.com/images/ys/5/54/1a82uadzg65szqlsjehokil9k6ovpg7.png) | 253 × 210 |
| gi-chibi-3190.webp | 原神 | [沃雅妮莎 · 比心](https://patchwiki.biligame.com/images/ys/6/6e/psr0fn7cuhh1f95tww6ixc63qs68769.png) | 254 × 209 |
| gi-chibi-2631.webp | 原神 | [绮良良 · 难过](https://patchwiki.biligame.com/images/ys/4/44/qtn6g0ud41g9ufkkuxt5i8vj8o1xt44.png) | 209 × 250 |
| gi-chibi-2091.webp | 原神 | [琳妮特 · 盯](https://patchwiki.biligame.com/images/ys/7/7d/pwk32z6nqpmecg3iuei0qqaldtkhrrn.png) | 209 × 250 |
| gi-chibi-1841.webp | 原神 | [菲米尼 · 不可以看](https://patchwiki.biligame.com/images/ys/0/0f/5gya0y3abfu5tbsd7vwbpizzmzu0kqr.png) | 209 × 250 |
| gi-pack-09-06.webp | 原神 | [珊瑚宫心海 · 记录](https://patchwiki.biligame.com/images/ys/c/c9/fheldcjoyzi417jctwu1n8m75amocw0.png) | 209 × 254 |
| gi-chibi-365.webp | 原神 | [阿贝多 · 送花](https://patchwiki.biligame.com/images/ys/5/5f/m9f6kmm46iqazrqgp4pu2p05yosw7eq.png) | 207 × 256 |
| gi-pack-30-11.webp | 原神 | [嘉明 · 舞狮](https://patchwiki.biligame.com/images/ys/d/d3/sjhc9ih5fg3v0zojitoph102mc686bt.png) | 254 × 207 |
| gi-pack-34-02.webp | 原神 | [艾梅莉埃 · 香露](https://patchwiki.biligame.com/images/ys/5/54/i5yp8fm45xavrc4ymiz2yrbm8pqwtal.png) | 207 × 250 |
| gi-chibi-2467.webp | 原神 | [珊瑚宫心海 · 悄悄说](https://patchwiki.biligame.com/images/ys/8/83/prugptccx6uwfm554ctzjkb8wledpi0.png) | 206 × 246 |
| gi-pack-27-01.webp | 原神 | [那维莱特 · 茶点](https://patchwiki.biligame.com/images/ys/e/e7/6ktjks472lddhj5knewlag682e6w7ym.png) | 206 × 250 |
| gi-chibi-1588.webp | 原神 | [凯亚 · 降温](https://patchwiki.biligame.com/images/ys/8/8e/44jt1s7pp3u12klvmnd4i8nqj70uroy.png) | 204 × 250 |
| gi-chibi-2342.webp | 原神 | [坎蒂丝 · 保密哦](https://patchwiki.biligame.com/images/ys/c/ce/r36ta5ewfwtkgfpr64wqglun40vtsnc.png) | 203 × 241 |
| gi-chibi-617.webp | 原神 | [达达利亚 · 冲浪](https://patchwiki.biligame.com/images/ys/8/8d/k8cwoxv4dro4r56j43wb185ntzzf1mx.png) | 202 × 256 |
| gi-chibi-684.webp | 原神 | [阿贝多 · 坏笑](https://patchwiki.biligame.com/images/ys/7/7b/raip1k5q0nsgwhb92nt66vosic86rb8.png) | 201 × 246 |
| gi-pack-45-01.webp | 原神 | [奈芙尔 · 蛇瞳](https://patchwiki.biligame.com/images/ys/2/27/dqbnusppjb2cbje3gzt0ekjsnyirfnu.png) | 199 × 244 |
| gi-chibi-1762.webp | 原神 | [米卡 · 新知识…](https://patchwiki.biligame.com/images/ys/f/f9/qu7ghhszious970y4byukrctvfly0ny.png) | 196 × 252 |
| gi-chibi-2100.webp | 原神 | [克洛琳德 · 对决致意](https://patchwiki.biligame.com/images/ys/5/52/o0j7fzhqeuprsemjnvafpd81velyv7n.png) | 194 × 250 |
| gi-chibi-2105.webp | 原神 | [希格雯 · 好好休息](https://patchwiki.biligame.com/images/ys/2/24/ezb157uen2nvj7ga9b6psji9pj0vcf9.png) | 194 × 252 |
| gi-pack-27-05.webp | 原神 | [莱欧斯利 · 拳套](https://patchwiki.biligame.com/images/ys/b/b4/ge5etxa4la0a0ds2tjd1ydmkmemhrko.png) | 194 × 252 |
| gi-chibi-2641.webp | 原神 | [塔利雅 · 好笑](https://patchwiki.biligame.com/images/ys/1/12/4h1xlbpn87g9ljpn0z4gbh00r6jf272.png) | 190 × 247 |
| gi-chibi-663.webp | 原神 | [派蒙 · 微笑](https://img-static.mihoyo.com/communityweb/upload/b7d2e67f7e1053d9d5b0e39bb4a3df69.png) | 144 × 144 |
| gi-chibi-660.webp | 原神 | [派蒙 · 好耶](https://img-static.mihoyo.com/communityweb/upload/72bcba0ce9244cf25065375504c437b4.png) | 144 × 144 |
| gi-chibi-2577.webp | 原神 | [爱可菲 · 嘲笑](https://bbs-static.miyoushe.com/static/2025/05/08/b8b508e9389f3d9d9f43c0a185fae462_8947899439355800980.png) | 144 × 144 |
| gi-chibi-3276.webp | 原神 | [温迪 · 赞同](https://bbs-static.miyoushe.com/static/2026/11/16/95a766368bd878545d0a22c8e2b2a4ff_5301514650501884284.png) | 142 × 144 |
| gi-chibi-1955.webp | 原神 | [嘉明 · 拜年](https://bbs-static.miyoushe.com/static/2024/02/06/51197771351091f579f664bbf88f3683_316458760816079120.png) | 144 × 142 |
| gi-chibi-2539.webp | 原神 | [卡齐娜 · 主动帮忙](https://bbs-static.miyoushe.com/static/2025/04/01/4afe210566db1b0c492abcefa7285857_3848784807443369437.png) | 144 × 142 |
| gi-chibi-3264.webp | 原神 | [米提亚 · 默契](https://bbs-static.miyoushe.com/static/2026/11/16/9cdb35d6ae7e0b9f6582ac710ceee51f_5297474058357869779.png) | 144 × 141 |
| gi-chibi-1765.webp | 原神 | [重云 · 醉辣](https://bbs-static.miyoushe.com/static/2023/10/18/1080a77133eca4cb25c4f3299256c8c2_8818171561182670514.png) | 141 × 144 |
| gi-chibi-2760.webp | 原神 | [爱诺 · 修理](https://bbs-static.miyoushe.com/static/2025/09/15/dd5a686756a15c580f23f54eecdce004_725501869927516861.png) | 138 × 144 |
| gi-chibi-674.webp | 原神 | [优菈 · 出发](https://img-static.mihoyo.com/communityweb/upload/de1ddf4894ee8c1b457d2c3edb0f3c66.png) | 140 × 138 |
| gi-chibi-2968.webp | 原神 | [雷泽 · 担心](https://bbs-static.miyoushe.com/static/2026/03/10/d3f3420ac90d08449fa8eb45cf942904_257531966166221587.png) | 144 × 137 |
| gi-chibi-2811.webp | 原神 | [赛索斯 · 查询中](https://bbs-static.miyoushe.com/static/2025/11/05/0f820ea7fe9f197f18a6da97e696567c_8659383690614105796.png) | 144 × 136 |
| gi-chibi-3265.webp | 原神 | [米提亚 · 启发](https://bbs-static.miyoushe.com/static/2026/11/16/973b0fc8b669904f2cdbdd0d1c4c6bbb_7498805694153385370.png) | 144 × 134 |
| gi-chibi-3270.webp | 原神 | [凝光 · 开会](https://bbs-static.miyoushe.com/static/2026/11/16/9f5ebf8cc855563fbf9a6d2fb5da1ec1_5686728675765390220.png) | 140 × 134 |
| gi-chibi-3272.webp | 原神 | [瓦列里 · 发现](https://bbs-static.miyoushe.com/static/2026/11/16/deba07f6de8b913d45ee7fdcbb4cd40c_3068926039903329806.png) | 144 × 134 |
| gi-chibi-3268.webp | 原神 | [那维莱特 · 允许](https://bbs-static.miyoushe.com/static/2026/11/16/1a4e5bb693633eab93bccd4e1d84884c_4231700239699641176.png) | 144 × 132 |
| gi-chibi-993.webp | 原神 | [安柏 · 冲呀](https://img-static.mihoyo.com/communityweb/upload/5ec097d8b9ccc8c18e48bfd77f6b4498.png) | 132 × 130 |
| gi-chibi-1418.webp | 原神 | [瑶瑶 · 好耶](https://bbs-static.miyoushe.com/static/2023/05/17/03158d1eb4120d96c799c62dbb5c2536_400440007132196925.png) | 128 × 133 |
| gi-chibi-3273.webp | 原神 | [瓦列里 · 加入日程](https://bbs-static.miyoushe.com/static/2026/11/16/a76844d9b5b848934d68b9d9de4b6326_2946254593422874455.png) | 144 × 127 |
| gi-chibi-1089.webp | 原神 | [神里绫人 · 点赞](https://upload-bbs.mihoyo.com/upload/2022/09/09/1249d8f30ba4e423b92dc25c7d1181d4_8310103929941137807.png) | 132 × 127 |
| gi-chibi-1139.webp | 原神 | [北斗 · 送花](https://upload-bbs.mihoyo.com/upload/2022/09/30/a480ae7255608173454e4e7187bbb876_3317630300023143149.png) | 138 × 126 |
| gi-chibi-1419.webp | 原神 | [瑶瑶 · 冲呀](https://bbs-static.miyoushe.com/static/2023/05/17/fbdcff6cebd3a68456a33bbd9c66ddbf_778675312123762999.png) | 123 × 140 |
| gi-chibi-1162.webp | 原神 | [雷泽 · 憨笑](https://upload-bbs.mihoyo.com/upload/2022/10/19/59bf1115ad62fb75a1c21dba0f087557_2673907282038012943.png) | 122 × 131 |
| gi-chibi-3029.webp | 原神 | [卡维 · 加速](https://bbs-static.miyoushe.com/static/2026/06/11/85ba00daf50bfbbb675223a96167973d_3170797304203891257.png) | 124 × 119 |
| gi-chibi-1093.webp | 原神 | [托马 · 抱抱](https://upload-bbs.mihoyo.com/upload/2022/09/09/714af29d6b94348255c1dc0e3e97dcf9_2880760454298852987.png) | 117 × 137 |
| gi-chibi-1422.webp | 原神 | [提纳里 · 认可](https://bbs-static.miyoushe.com/static/2023/05/29/4d7487264dfe06fe649b4a77085cb0d0_2345957301953741716.png) | 116 × 143 |
| gi-chibi-2395.webp | 原神 | [卡齐娜 · 震惊](https://bbs-static.miyoushe.com/static/2024/12/05/f06c99d73a7d91a439f2abbabc52bfec_7603708096734573101.png) | 114 × 114 |
| gi-chibi-3134.webp | 原神 | [莱欧斯利 · 疑问](https://bbs-static.miyoushe.com/static/2026/07/17/99791abc1cd63d6ffc148e11d432b603_7358528430621562825.png) | 112 × 127 |
| gi-chibi-1491.webp | 原神 | [重云 · 胜券在握](https://bbs-static.miyoushe.com/static/2023/06/14/941747d2606778aa67af471dc8caaec2_3439056450938738399.png) | 112 × 144 |
| gi-chibi-3133.webp | 原神 | [莱欧斯利 · 烦恼](https://bbs-static.miyoushe.com/static/2026/07/17/dc29b6c3cb9b6d5c909c4f850e4f1909_7968994881037576756.png) | 119 × 110 |
| gi-chibi-3121.webp | 原神 | [菲林斯 · 嘘](https://bbs-static.miyoushe.com/static/2026/07/17/b3513fc6a2c7585607ab86d2bbeeea37_8963168815295363277.png) | 111 × 110 |
| gi-chibi-1406.webp | 原神 | [七七 · 加好友](https://bbs-static.miyoushe.com/static/2023/05/17/b54bc4e19b53743c6804cef4291c879a_4004520100807229198.png) | 110 × 140 |
| gi-chibi-874.webp | 原神 | [旅行者 · 荧 · 开心](https://img-static.mihoyo.com/communityweb/upload/0e3eb17f465cd4bd5767b6811872718f.png) | 99 × 116 |
| gi-chibi-3122.webp | 原神 | [菲林斯 · 执灯](https://bbs-static.miyoushe.com/static/2026/07/17/ef1bf195f229f96e83bcd1ca07174fb4_9048325094225125767.png) | 98 × 132 |
| gi-chibi-872.webp | 原神 | [派蒙 · 开心](https://img-static.mihoyo.com/communityweb/upload/7c8c554e03b80eabcd7bd14371f69c3d.png) | 93 × 120 |
| gi-chibi-877.webp | 原神 | [旅行者 · 空 · 开心](https://img-static.mihoyo.com/communityweb/upload/3af2c0c4f64edecfdfbe4ae1107f688e.png) | 89 × 128 |
| gi-chibi-954.webp | 原神 | [久岐忍 · 惊慌](https://patchwiki.biligame.com/images/ys/3/3d/fy47ce3t996by2evpdd6d88b1xzpbzs.png) | 327 × 340 |
| gi-chibi-2853.webp | 原神 | [杜林 · 害怕](https://patchwiki.biligame.com/images/ys/b/b9/8a7tv4dh113lgp0n9cpj0assu34h280.png) | 250 × 248 |
| gi-chibi-2546.webp | 原神 | [伊安珊 · 拒绝](https://patchwiki.biligame.com/images/ys/e/ef/ge46is9kvw2c0qlsj6ccxum82ovx13p.png) | 248 × 250 |
| gi-chibi-498.webp | 原神 | [芭芭拉 · 慌张](https://patchwiki.biligame.com/images/ys/f/fb/r5731zz6wn5meawr2b8bnycipyvwe1i.png) | 256 × 242 |
| gi-chibi-3095.webp | 原神 | [桑多涅 · 生气](https://patchwiki.biligame.com/images/ys/5/5c/8i0rsrmh9g74qwqhcp90u4ujjemyb7b.png) | 254 × 240 |
| gi-chibi-2959.webp | 原神 | [米卡 · 慌张](https://patchwiki.biligame.com/images/ys/6/66/7m3qao47q9viol04g2k07jifqb8euf4.png) | 230 × 244 |
| gi-chibi-2966.webp | 原神 | [迪卢克 · 拒绝](https://patchwiki.biligame.com/images/ys/5/58/1ka6r2i4dqa963u9hzvio4o87s8ik2q.png) | 204 × 237 |
| ak-logo-rhodes.webp | 明日方舟 | [罗德岛 · 徽记](https://media.prts.wiki/4/41/Logo_%E7%BD%97%E5%BE%B7%E5%B2%9B.png) | 458 × 387 |
| ak-logo-penguin.webp | 明日方舟 | [企鹅物流 · 徽记](https://media.prts.wiki/2/2b/Logo_%E4%BC%81%E9%B9%85%E7%89%A9%E6%B5%81.png) | 311 × 436 |
| ak-logo-abyssal.webp | 明日方舟 | [深海猎人 · 徽记](https://media.prts.wiki/c/cf/Logo_%E6%B7%B1%E6%B5%B7%E7%8C%8E%E4%BA%BA.png) | 421 × 375 |
| ak-logo-rhine.webp | 明日方舟 | [莱茵生命 · 徽记](https://media.prts.wiki/b/b4/Logo_%E8%8E%B1%E8%8C%B5%E7%94%9F%E5%91%BD.png) | 451 × 257 |
| ak-logo-babel.webp | 明日方舟 | [巴别塔 · 徽记](https://media.prts.wiki/b/b9/Logo_%E5%B7%B4%E5%88%AB%E5%A1%94.png) | 448 × 389 |
| ef-logo-endfield.webp | 明日方舟：终末地 | [终末地工业 · 徽记](https://media.prts.wiki/8/8d/Logo_%E7%BB%88%E6%9C%AB%E5%9C%B0%E5%B7%A5%E4%B8%9A.png) | 430 × 372 |
| ef-logo-wordmark.webp | 明日方舟：终末地 | [终末地 · 徽记](https://media.prts.wiki/9/9f/Logo_%E6%98%8E%E6%97%A5%E6%96%B9%E8%88%9F%E7%BB%88%E6%9C%AB%E5%9C%B0.png) | 524 × 163 |
| ak-logo-sui.webp | 明日方舟 | [岁 · 徽记](https://media.prts.wiki/a/af/Logo_%E7%82%8E-%E5%B2%81.png) | 456 × 400 |
| ak-logo-lgd.webp | 明日方舟 | [龙门近卫局 · 徽记](https://media.prts.wiki/c/c3/Logo_%E9%BE%99%E9%97%A8%E8%BF%91%E5%8D%AB%E5%B1%80.png) | 260 × 435 |
| ak-logo-siracusa.webp | 明日方舟 | [叙拉古 · 徽记](https://media.prts.wiki/0/03/Logo_%E5%8F%99%E6%8B%89%E5%8F%A4.png) | 391 × 423 |
| ak-logo-laterano.webp | 明日方舟 | [拉特兰 · 徽记](https://media.prts.wiki/e/e9/Logo_%E6%8B%89%E7%89%B9%E5%85%B0.png) | 454 × 436 |
| ak-logo-kazimierz.webp | 明日方舟 | [卡西米尔 · 徽记](https://media.prts.wiki/5/5f/Logo_%E5%8D%A1%E8%A5%BF%E7%B1%B3%E5%B0%94.png) | 260 × 456 |
| ak-logo-egir.webp | 明日方舟 | [阿戈尔 · 徽记](https://media.prts.wiki/5/5e/Logo_%E9%98%BF%E6%88%88%E5%B0%94.png) | 459 × 441 |
| ak-logo-lungmen.webp | 明日方舟 | [龙门 · 徽记](https://media.prts.wiki/f/f8/Logo_%E7%82%8E-%E9%BE%99%E9%97%A8.png) | 382 × 442 |
| ak-logo-ursus.webp | 明日方舟 | [乌萨斯 · 徽记](https://media.prts.wiki/d/d8/Logo_%E4%B9%8C%E8%90%A8%E6%96%AF.png) | 464 × 332 |
| ak-logo-yan.webp | 明日方舟 | [炎 · 徽记](https://media.prts.wiki/0/0c/Logo_%E7%82%8E.png) | 381 × 442 |
| ak-logo-glasgow.webp | 明日方舟 | [格拉斯哥帮 · 徽记](https://media.prts.wiki/7/70/Logo_%E6%A0%BC%E6%8B%89%E6%96%AF%E5%93%A5%E5%B8%AE.png) | 456 × 384 |
| ak-logo-columbia.webp | 明日方舟 | [哥伦比亚 · 徽记](https://media.prts.wiki/3/3c/Logo_%E5%93%A5%E4%BC%A6%E6%AF%94%E4%BA%9A.png) | 441 × 426 |
| ak-logo-victoria.webp | 明日方舟 | [维多利亚 · 徽记](https://media.prts.wiki/1/14/Logo_%E7%BB%B4%E5%A4%9A%E5%88%A9%E4%BA%9A.png) | 456 × 355 |
| ak-logo-iberia.webp | 明日方舟 | [伊比利亚 · 徽记](https://media.prts.wiki/b/b6/Logo_%E4%BC%8A%E6%AF%94%E5%88%A9%E4%BA%9A.png) | 466 × 280 |
| ak-logo-leithanien.webp | 明日方舟 | [莱塔尼亚 · 徽记](https://media.prts.wiki/3/32/Logo_%E8%8E%B1%E5%A1%94%E5%B0%BC%E4%BA%9A.png) | 461 × 366 |
| ak-logo-student.webp | 明日方舟 | [乌萨斯学生自治团 · 徽记](https://media.prts.wiki/3/3a/Logo_%E4%B9%8C%E8%90%A8%E6%96%AF%E5%AD%A6%E7%94%9F%E8%87%AA%E6%B2%BB%E5%9B%A2.png) | 374 × 374 |
| ak-logo-followers.webp | 明日方舟 | [使徒 · 徽记](https://media.prts.wiki/3/38/Logo_%E4%BD%BF%E5%BE%92.png) | 241 × 435 |
| ak-logo-karlan.webp | 明日方舟 | [喀兰贸易 · 徽记](https://media.prts.wiki/a/a0/Logo_%E5%96%80%E5%85%B0%E8%B4%B8%E6%98%93.png) | 392 × 430 |
| ak-logo-tara.webp | 明日方舟 | [塔拉 · 徽记](https://media.prts.wiki/c/cb/Logo_%E5%A1%94%E6%8B%89.png) | 423 × 388 |
| ak-logo-rainbow.webp | 明日方舟 | [彩虹小队 · 徽记](https://media.prts.wiki/7/76/Logo_%E5%BD%A9%E8%99%B9%E5%B0%8F%E9%98%9F.png) | 431 × 431 |
| ak-logo-higashi.webp | 明日方舟 | [东 · 徽记](https://media.prts.wiki/c/c5/Logo_%E4%B8%9C.png) | 294 × 426 |
| ak-logo-sweep.webp | 明日方舟 | [S.W.E.E.P. · 徽记](https://media.prts.wiki/e/e0/Logo_S.W.E.E.P..png) | 391 × 425 |
| ak-logo-siesta.webp | 明日方舟 | [汐斯塔 · 徽记](https://media.prts.wiki/2/2d/Logo_%E6%B1%90%E6%96%AF%E5%A1%94.png) | 433 × 370 |
| ak-logo-bolivar.webp | 明日方舟 | [玻利瓦尔 · 徽记](https://media.prts.wiki/5/5a/Logo_%E7%8E%BB%E5%88%A9%E7%93%A6%E5%B0%94.png) | 462 × 462 |
| ak-logo-minos.webp | 明日方舟 | [米诺斯 · 徽记](https://media.prts.wiki/7/72/Logo_%E7%B1%B3%E8%AF%BA%E6%96%AF.png) | 426 × 401 |
| ak-logo-pinus.webp | 明日方舟 | [红松骑士团 · 徽记](https://media.prts.wiki/7/7b/Logo_%E7%BA%A2%E6%9D%BE%E9%AA%91%E5%A3%AB%E5%9B%A2.png) | 205 × 451 |
| ak-logo-elite.webp | 明日方舟 | [精英干员 · 徽记](https://media.prts.wiki/0/0f/Logo_%E7%BD%97%E5%BE%B7%E5%B2%9B-%E7%B2%BE%E8%8B%B1%E5%B9%B2%E5%91%98.png) | 422 × 424 |
| ak-logo-sargon.webp | 明日方舟 | [萨尔贡 · 徽记](https://media.prts.wiki/8/8e/Logo_%E8%90%A8%E5%B0%94%E8%B4%A1.png) | 461 × 373 |
| ak-logo-sami.webp | 明日方舟 | [萨米 · 徽记](https://media.prts.wiki/6/60/Logo_%E8%90%A8%E7%B1%B3.png) | 418 × 419 |
| ak-logo-action4.webp | 明日方舟 | [行动组A4 · 徽记](https://media.prts.wiki/d/db/Logo_%E8%A1%8C%E5%8A%A8%E7%BB%84A4.png) | 425 × 424 |
| ak-logo-reserve1.webp | 明日方舟 | [行动预备组A1 · 徽记](https://media.prts.wiki/4/4d/Logo_%E8%A1%8C%E5%8A%A8%E9%A2%84%E5%A4%87%E7%BB%84A1.png) | 427 × 384 |
| ak-logo-reserve4.webp | 明日方舟 | [行动预备组A4 · 徽记](https://media.prts.wiki/b/b4/Logo_%E8%A1%8C%E5%8A%A8%E9%A2%84%E5%A4%87%E7%BB%84A4.png) | 426 × 384 |
| ak-logo-reserve6.webp | 明日方舟 | [行动预备组A6 · 徽记](https://media.prts.wiki/4/48/Logo_%E8%A1%8C%E5%8A%A8%E9%A2%84%E5%A4%87%E7%BB%84A6.png) | 426 × 384 |
| ak-logo-rim.webp | 明日方舟 | [雷姆必拓 · 徽记](https://media.prts.wiki/e/ee/Logo_%E9%9B%B7%E5%A7%86%E5%BF%85%E6%8B%93.png) | 449 × 171 |
| ak-logo-lee.webp | 明日方舟 | [鲤氏侦探事务所 · 徽记](https://media.prts.wiki/6/6d/Logo_%E9%B2%A4%E6%B0%8F%E4%BE%A6%E6%8E%A2%E4%BA%8B%E5%8A%A1%E6%89%80.png) | 296 × 384 |
| ak-logo-blacksteel.webp | 明日方舟 | [黑钢国际 · 徽记](https://media.prts.wiki/8/8f/Logo_%E9%BB%91%E9%92%A2%E5%9B%BD%E9%99%85.png) | 430 × 303 |
| ef-logo-vanguard.webp | 明日方舟：终末地 | [先锋 · 职业徽记](https://patchwiki.biligame.com/images/zmd/b/b4/2nw07gabqaxnk16phyrbd2kveua3uni.png) | 244 × 244 |
| ef-logo-guard.webp | 明日方舟：终末地 | [近卫 · 职业徽记](https://patchwiki.biligame.com/images/zmd/9/91/679t4w2hhj85diycxhop4ss5p4q1mru.png) | 204 × 203 |
| ef-logo-caster.webp | 明日方舟：终末地 | [术师 · 职业徽记](https://patchwiki.biligame.com/images/zmd/7/75/c35ak9rff9ge7ws2rx96m43euzliv18.png) | 201 × 204 |
| ef-logo-striker.webp | 明日方舟：终末地 | [突击 · 职业徽记](https://patchwiki.biligame.com/images/zmd/d/dd/0j5ieo9ucjg7f9ilajp36esiotp82ne.png) | 233 × 231 |
| ef-logo-supporter.webp | 明日方舟：终末地 | [辅助 · 职业徽记](https://patchwiki.biligame.com/images/zmd/0/0a/lpah5j724kc2sfiji1xunrbb369bntc.png) | 200 × 201 |
| ef-logo-defender.webp | 明日方舟：终末地 | [重装 · 职业徽记](https://patchwiki.biligame.com/images/zmd/3/39/qlhrypbgeacpc96bigpmo3urhjst1q4.png) | 183 × 193 |
| ak-mini-amiya-97.webp | 明日方舟 | [阿米娅 · 鼓劲](https://media.prts.wiki/6/63/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%B1%B3%E7%B1%B3%E5%AD%90_1.png) | 106 × 113 |
| ak-mini-amiya-98.webp | 明日方舟 | [阿米娅 · 墨镜](https://media.prts.wiki/a/aa/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%B1%B3%E7%B1%B3%E5%AD%90_2.png) | 106 × 113 |
| ak-mini-amiya-100.webp | 明日方舟 | [阿米娅 · 笑颜](https://media.prts.wiki/4/47/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%B1%B3%E7%B1%B3%E5%AD%90_4.png) | 106 × 113 |
| ak-mini-amiya-101.webp | 明日方舟 | [阿米娅 · 生气](https://media.prts.wiki/4/43/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%B1%B3%E7%B1%B3%E5%AD%90_5.png) | 113 × 113 |
| ak-mini-amiya-102.webp | 明日方舟 | [阿米娅 · 调皮](https://media.prts.wiki/f/fd/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%B1%B3%E7%B1%B3%E5%AD%90_6.png) | 106 × 113 |
| ak-mini-w-103.webp | 明日方舟 | [维维美 · 得意](https://media.prts.wiki/e/ec/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%BB%B4%E7%BB%B4%E7%BE%8E_1.png) | 108 × 111 |
| ak-mini-w-104.webp | 明日方舟 | [维维美 · 微笑](https://media.prts.wiki/3/3c/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%BB%B4%E7%BB%B4%E7%BE%8E_2.png) | 108 × 111 |
| ak-mini-w-105.webp | 明日方舟 | [维维美 · 生气](https://media.prts.wiki/d/d3/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%BB%B4%E7%BB%B4%E7%BE%8E_3.png) | 108 × 111 |
| ak-mini-w-106.webp | 明日方舟 | [维维美 · 惊讶](https://media.prts.wiki/3/35/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E7%BB%B4%E7%BB%B4%E7%BE%8E_4.png) | 108 × 111 |
| ak-mini-doctor-72.webp | 明日方舟 | [博士 · 叹气](https://media.prts.wiki/6/67/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E5%8D%9A%E5%A3%AB%E5%A3%AB_1.png) | 110 × 110 |
| ak-mini-doctor-73.webp | 明日方舟 | [博士 · 注意](https://media.prts.wiki/1/1e/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E5%8D%9A%E5%A3%AB%E5%A3%AB_2.png) | 110 × 112 |
| ak-mini-doctor-76.webp | 明日方舟 | [博士 · 心动](https://media.prts.wiki/6/60/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E5%8D%9A%E5%A3%AB%E5%A3%AB_6.png) | 112 × 113 |
| ak-mini-doctor-77.webp | 明日方舟 | [博士 · 疑问](https://media.prts.wiki/5/5c/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E5%8D%9A%E5%A3%AB%E5%A3%AB_8.png) | 111 × 113 |
| ak-mini-cat-91.webp | 明日方舟 | [奇象黑猫 · 出发](https://media.prts.wiki/3/36/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E5%A5%87%E8%B1%A1%E5%B7%A1%E5%B1%95%E4%B8%93%E7%94%A8_battle.png) | 114 × 101 |
| ak-mini-cat-92.webp | 明日方舟 | [奇象黑猫 · 闪亮](https://media.prts.wiki/b/b6/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E5%A5%87%E8%B1%A1%E5%B7%A1%E5%B1%95%E4%B8%93%E7%94%A8_glamour.png) | 113 × 110 |
| ak-mini-cat-94.webp | 明日方舟 | [奇象黑猫 · 探头](https://media.prts.wiki/7/7b/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E5%A5%87%E8%B1%A1%E5%B7%A1%E5%B1%95%E4%B8%93%E7%94%A8_peek.png) | 120 × 90 |
| ak-mini-cat-95.webp | 明日方舟 | [奇象黑猫 · 摸摸](https://media.prts.wiki/0/08/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E5%A5%87%E8%B1%A1%E5%B7%A1%E5%B1%95%E4%B8%93%E7%94%A8_pet_cat.png) | 112 × 117 |
| ak-mini-slug-112.webp | 明日方舟 | [源石虫 · 心动](https://media.prts.wiki/e/e8/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E8%99%AB%E5%8A%A8_%E5%90%88%E4%BD%9C%E6%84%89%E5%BF%AB%EF%BC%81.png) | 99 × 86 |
| ak-mini-slug-114.webp | 明日方舟 | [源石虫 · 加载中](https://media.prts.wiki/4/4b/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E8%99%AB%E5%8A%A8_%E5%BE%88%E5%BF%AB%E5%B0%B1%E5%A5%BD%EF%BC%81.png) | 106 × 82 |
| ak-mini-slug-117.webp | 明日方舟 | [源石虫 · 跳跃](https://media.prts.wiki/b/b4/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E8%99%AB%E5%8A%A8_%E8%A6%81%E4%B8%8A%E5%95%A6%EF%BC%81.png) | 99 × 112 |
| ak-mini-slug-118.webp | 明日方舟 | [源石虫 · 怒火](https://media.prts.wiki/7/72/%E8%A1%A8%E6%83%85%E5%A5%97%E7%BB%84_%E8%99%AB%E5%8A%A8_%E8%AF%B7%E5%BF%AB%E4%BA%9B%EF%BC%81.png) | 111 × 82 |

代码绘制的矢量图案包括 棱镜、极光、电弧、花冠、疾驰、六角网、星轨、方格旗、月下百合、排位赛、汐见、群星航迹、晚樱花筏、雷切、幻棱折光、雪峰等高线、蜂巢装甲、速接回路、银翼、干涉波、六花碎冰、金箔织锦、燎原、重低音、花吹雪、相位、碳链、猫步、桂冠、流云丝带、斜纹碳纤、半调疾影、失真像素、双星环、尾焰、赛道三色、银湾廿七 · 整侧、巷口留声 · 整侧、鸢尾长廊 · 整侧、钛翼切流 · 整侧、汐岬归鹤 · 整侧、蓝晒藏叶 · 整侧、落日环游 · 整侧、都会金阶 · 整侧、银湾廿七 · 前盖、银湾廿七 · 前杠、银湾廿七 · 车尾、银湾廿七 · 车顶、巷口留声 · 前盖、巷口留声 · 前杠、巷口留声 · 车尾、巷口留声 · 车顶、鸢尾长廊 · 前盖、鸢尾长廊 · 前杠、鸢尾长廊 · 车尾、鸢尾长廊 · 车顶、钛翼切流 · 前盖、钛翼切流 · 前杠、钛翼切流 · 车尾、钛翼切流 · 车顶、汐岬归鹤 · 前盖、汐岬归鹤 · 前杠、汐岬归鹤 · 车尾、汐岬归鹤 · 车顶、蓝晒藏叶 · 前盖、蓝晒藏叶 · 前杠、蓝晒藏叶 · 车尾、蓝晒藏叶 · 车顶、落日环游 · 前盖、落日环游 · 前杠、落日环游 · 车尾、落日环游 · 车顶、都会金阶 · 前盖、都会金阶 · 前杠、都会金阶 · 车尾、都会金阶 · 车顶、浮香轻纱、烟紫缎带、晨露百合、百合领针、梦境香水、风过花间、夜幕流苏、绸缎尾纱、初绽晨光、绯绢 · 麻叶与青海波、朝霞 · 鸣神鸟居、金屏 · 胧月、金屏 · 花见圆窗、樱祭 · 五瓣家纹、金屏 · 绘卷流苏、御守 · 绯纹狐面、铭文 · YAE MIKO、樱祭 · 日轮绘卷、祈愿 · 金线花结、夜樱 · 结绳流霞、绯樱 · 三巴团扇与金绳、雾墨远山、飞墨归雁、朱日寒鸦、紫曜流光、飞白签、彼岸花丛、惊鸿断雨、引雷双锋、彼岸暮潮、电光掠影、雨线双弧、忘川浮花、赤潮 · 车侧涌流、双刃尾鳍 · 侧裙、赤潮 · 鲨背回浪、新艾利都 · GT 04 号牌、维多利亚家政 · 车队签名、破浪 · 前盖导流线、维多利亚家政 · 双鳍徽章、赤潮 · 鲨齿前唇、竞速方格 · 终点线、04 号车 · 队尾标、赤潮 · 穿浪鲨影、海盐珠光 · 双层流线、炫彩膜 · 叠翼、萨姆 · 肩甲、掌心 · 点萤、萨姆 · 暮光弧、格拉默蝶徽、萤群 · 逐光轨迹、晴空翼展、前盖 · 翼尖金边、天穹 · 萤轨与翼脉、前唇 · 青色焰流、尾翼 · 返光、萤光蝶、鳞光映月、千山石青、云水回纹、嵌金玉璧、祀 · 白文朱印、青铜苍龙、兽面流云、金箔云雷纹、七曜游龙。

## 软件与字体

首屏题字在本地使用 [马善政毛笔楷书](https://github.com/googlefonts/mashanzheng) 的“祀”字（[许可](./ui/type/ma-shan-zheng-OFL.txt)）与 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 的“八重神子”字形（[许可](./ui/type/noto-serif-sc-OFL.txt)）。字形子集由 Google Fonts 提供，均采用 SIL OFL 1.1。

[运行时依赖和字体的原文许可](./third-party-notices.txt) 随站点提供。
