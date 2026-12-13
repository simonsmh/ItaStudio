# Tesla Paint Shop 车衣模板来源与校准

12 款分区掩模来自 Tesla, Inc. 发布的 [Custom Wrap Images for Tesla Vehicles](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce)。本工作室使用该版本各车型目录的 `template.png` 识别可填色区域。Tesla 名称、车型名称和模板图形归各自权利人所有。ItaStudio 独立制作投影和校样功能，未经 Tesla 官方认证。

| 官方模板目录 | 原始像素尺寸 | 独立分区 |
| --- | --- | --- |
| [model3](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/model3) | 1024 × 1024 | 16 |
| [model3-2024-base](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/model3-2024-base) | 1024 × 1024 | 17 |
| [model3-2024-performance](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/model3-2024-performance) | 1024 × 1024 | 17 |
| [modely](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/modely) | 1024 × 1024 | 16 |
| [modely-2025-base](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/modely-2025-base) | 1024 × 1024 | 18 |
| [modely-2025-premium](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/modely-2025-premium) | 1024 × 1024 | 20 |
| [modely-2025-performance](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/modely-2025-performance) | 1024 × 1024 | 22 |
| [modely-l](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/modely-l) | 1024 × 1024 | 20 |
| [models-2021](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/models-2021) | 1024 × 1024 | 19 |
| [models-2025-plaid](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/models-2025-plaid) | 1024 × 1024 | 19 |
| [modelx-2021](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/modelx-2021) | 1024 × 1024 | 19 |
| [cybertruck](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/cybertruck) | 1024 × 768 | 5 |

## 配准依据

- [Model 3 官方示例](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/model3/example) 中的 Sketch 标出了门把手、前翼子板转向灯和保险杠分界。Divide 与 Vintage_Stripes 用于核对左右车身、前盖和尾部的方向。Ani 上的文字用于核对正读方向。
- 常规模板车头向上。从模板中提取左侧后逆时针旋转 90° 可正读，右侧顺时针旋转 90°。从正前方看，前盖和前杠须相对模板旋转 180°。车尾保持正向。
- [Cybertruck 官方示例](https://github.com/teslamotors/custom-wraps/tree/86c7d31454caf0f20af6f6af105f577643f13bce/cybertruck/example) 的 Rc_prototype 采用横向模板。车头向左，左侧车身位于下半部分，右侧车身位于上半部分且需旋转 180° 后正读。
- 工作室的旧款 Model 3 参照 [David_Holiday 的车辆模型](https://sketchfab.com/3d-models/tesla-model-3-bcecd9bf5ffe43d7bac744332fc12d82)，授权为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。通过模型的正投影和上述示例中的六个地标校准门缝、门把手与转向灯。下表列出配准时使用的坐标。素材和坐标均以图像左上角为原点。

| 旧款 Model 3 地标 | 原模板像素 x, y | 工作室对应侧面坐标 u, v |
| --- | --- | --- |
| 左前门把手 | 187.11, 569.91 | 0.48822, 0.31632 |
| 左后门把手 | 178.35, 778.69 | 0.70641, 0.28385 |
| 右前门把手 | 843.14, 569.16 | 0.51178, 0.31632 |
| 右后门把手 | 851.35, 777.02 | 0.29359, 0.28385 |
| 左前翼子板转向灯 | 172.01, 337.57 | 0.24953, 0.41262 |
| 右前翼子板转向灯 | 855.51, 336.48 | 0.75047, 0.41262 |

## 适用范围

工作室提供适用于 Tesla 车机可视化的 PNG。官方仓库提供的是可填色的二维轮廓，车辆实际使用的三维 UV 网格未随模板提供。工作室根据可见模板、官方示例和库内模型推算映射，曲面和接缝处可能存在偏差。不同年份与配置的门线和保险杠也有区别。请按实车版本选择模板，导入后在车机上确认。侧面校样直接裁自最终 PNG，保留各分片在原模板中的相对位置。实体车衣施工请另行测量实车。

`tools/teslaMasks.ts` 保存了原始文件的 SHA-256 和生成命令。当前 12 个 `.deflate` 文件共包含 208 个白色连通区域。模板外的透明区域不承载画面，导出时延伸 3 像素邻近颜色，减少缩小时边缘漏色。浏览器生成车衣无需向 Tesla 或 GitHub 传输设计文件。官方示例图只用于校准，应用中未附带这些示例的图像文件。
