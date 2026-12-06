---
name: boring-art-landing
description: "Art-directed landing page design skill from Boring Studio: 20 curated visual worlds (Atmosphere & Terrain, Optics & Darkroom, Print & Monograph, Tactile & Material) with a 6-axis derivation grammar, foreground-occlusion depth layers, and native BoringUI product UI embedding. 为品牌官网、产品发布页与落地页提供 20 套原创艺术视觉世界、6 维业务派生语法、前景遮挡深度层次与真实 BoringUI 产品界面的无缝嵌景方案，彻底摆脱紫黑渐变与套娃 SaaS 模板。仅用于说服型品牌官网与发布页，不用于纯内部后台或日常业务微调。"
license: MIT
metadata:
  version: "0.1.0"
  suite: "boring-studio"
  compatibility: "Host-neutral SKILL.md workflow; pairs with boring-studio and boring-ui."
---

# boring-art-landing

> **One visual world from hero to footer — paired with quiet typography and real BoringUI product surfaces.**
>
> 把艺术指导级的视觉世界、克制的编辑部排印，以及真实可用的 BoringUI 产品界面融成同一个整体。不是贴一张好看的 Hero 背景图，然后下面接回普通白色卡片模板。

## 什么时候用本 Skill

- **适用**：品牌官网、旗舰产品发布页、硬件/AI/金融/开源基础设施落地页、移动 App 官网、创意与设计工具首屏与完整落地页。
- **不适用**：纯内部操作后台、复杂业务工作台、存量老项目修流程（交给主 Skill `boring-studio`）。

## 五条审美铁律（Boring Studio × Art Landing）

1. **视觉世界贯穿全页，禁止“头重脚轻”**：Hero 确立的色温、纸感/光感、字体配对、线条粗细与圆角气质，必须锁死并延续到特性区、实时产品预览区、客户证言与页脚。绝不在惊艳首屏下面突然切回默认灰白四栏卡片。
2. **克制排印，拒绝 AI 塑料装饰**：禁止无意义的紫色霓虹渐变、发光毛玻璃边框、眉标小胶囊堆砌、左侧 4px 彩条和编造的“99.99% 客户好评 / 10M+ 用户”假数字。留白、比例与真实材质就是最大的奢华。
3. **前景深度遮挡（Foreground Occlusion）**：有实体或光影主视觉的首屏，采用三层物理纵深——`Layer 1 背景艺术画板` → `Layer 2 标题与核心信息（克制字重与行距）` → `Layer 3 透明前景遮挡/光影扫掠层`（含随滚动的细腻视差，不遮死可读性）。
4. **产品 UI 必须真实入景，遵循 BoringUI 秩序**：当官网中需要展示产品界面（控制台、聊天窗、表格、配置器）时，不要贴糊掉的假截图，也不要画五颜六色的假组件——把真实 **BoringUI 语义表面（pill 20/24px、干净 `--surface` 层次、精准 `tabular-nums`、高信号克制态）** 按当前视觉世界的明暗与主强调色校准后，自然嵌进场景中。
5. **三方向必须真正换世界，禁止换皮**：探索阶段给用户看 3 个方向时，必须来自**不同视觉门类或不同构图骨架**，遮住产品名与配色后，主视觉语法、字体气质与首屏结构依然一眼可辨。

## 标准工作流（4 步）

### 第 1 步：读品类、选世界或派生 3 方向
按需读取：
- [20 套原创艺术视觉世界图鉴](references/worlds-catalog.md)（W01–W20，四大门类 × 各 5 套）
- [6 维派生与方向查重语法](references/derivation-grammar.md)

从产品所属行业、气质与核心对象出发：
- **默认单方向**：锁定最契合的一套视觉世界（如 `W01 Solitude` 或 `W11 Risograph`），用 6 维派生语法替换为该产品独有的意象、色温微调、字体与首屏主角，写出 5 行方向卡确认。
- **用户要求对比 3 个方向**：从至少 **2 个不同门类** 挑出 3 套锚点世界，分别派生，先给文字方向卡；若用户要看实景，用 `boring-studio` 的 `build-explorer.mjs`（或 `boring_studio_delivery` 的 `explorer` 动作）生成单文件离线对比页。

### 第 2 步：构图、前景层次与 BoringUI 嵌景
动手写代码前按需读取：
- [前景深度层与 BoringUI 无缝嵌景规范](references/foreground-depth-and-bui.md)

落地要点：
- **双轨视觉介质**：
  - **代码原生艺术画板**（零外链、离线即开、100% 开源可控）：用多层高精 SVG 滤镜（`feTurbulence` 纸纹/胶片颗粒/焦散折射/等高线/蓝晒网格）+ Canvas/CSS 光影层生成物理级质感，确保不靠外部版权图库也能出极致成品。
  - **摄影/版画生图画板**（宿主有生图能力时可选）：按 `worlds-catalog.md` 中的摄影光学参数生成纯净背景板与透明前景遮挡层，严禁在图里生成乱码 UI 文字。
- **一段滚动叙事**：长落地页必须包含至少一段随滚动平滑演进的视觉叙事（如前景景深推移、产品 UI 从艺术框架中聚焦展开、指标/光影随视口进度变化），严禁全页千篇一律的 `fade-up`。
- **真实交互产品切片**：页面中段必须放一块可点击、可切换状态、符合 BoringUI 秩序的真实产品切片（如实时账单切换、工作台过滤器、配置器参数联动），而不是静态占位框。

### 第 3 步：双端真实浏览器截图与视觉验收
调用 `boring-studio` 工具链：
```sh
node tools/shoot.mjs path/to/landing.html --size desktop,mobile --out .boring-studio/shots
```
（DSH 内直接调用 `boring_studio_shoot`。）

核查底线：
- **先过机器 lint**：零控制台错误、零横向溢出、零坏图、正文对比度达标、移动端输入框 ≥ 16px、无首屏透明滞留。
- **再亲自看图（1440×900 + 390×844）**：
  1. 缩到 480px 宽看 3 秒：第一眼看到什么？像不像千篇一律的 AI 模板？
  2. Hero 到中段产品切片到 Footer：色温、字体、边线与圆角是不是同一个世界？
  3. 手机 390px 端：大标题是否优雅折行不撑破？主 CTA 是否在首屏可见？前景层是否遮挡关键文字？

### 第 4 步：单轮隔离盲审与交付
- 交付前交由无制作历史的评审者按 `boring-studio/references/blind-review.md` 做一轮隔离盲审，修完阻断与高优问题后复截验证。
- 若需把原型落进真实 React/Next.js/Tailwind 工程，切回 `boring-studio/references/component-mapping.md` 并调用 `boringui-vendor.mjs` 落真实 BoringUI 组件。

## 20 套视觉世界速查索引

| 门类 | 编号与代号 | 视觉母题 | 典型适配领域 |
|---|---|---|---|
| **I. 自然与地貌** | `W01 Solitude` | 冰岛黑曜石玄武岩与极地冰雾 | 企业财务 / 金融基建 / 清算 |
| | `W02 Alabaster` | 托斯卡纳雪花石膏与正午暖光影 | 建筑空间 / 高端消费 / 生活品牌 |
| | `W03 Caldera` | 冷却熔岩裂隙与余烬炭黑 | GPU 算力 / 基础设施 / 数据库 |
| | `W04 Tidal` | 潮间带镜面盐滩与晴雾天光 | 清洁能源 / 实时物流 / 调度 |
| | `W05 Mossline` | 京都湿润青苔石阶与晨雾 | 专注工具 / 笔记 / 个人知识库 |
| **II. 光学与暗房** | `W06 Vermilion` | 银盐暗房安全灯与胶片微粒 | AI 研究实验室 / 模型观测 |
| | `W07 Prismata` | 普鲁士蓝光学棱镜与焦散折射 | 视觉 AI / 图形渲染 / 创意引擎 |
| | `W08 Radiography` | 植物与贝壳 X 光透视底片 | 生物科技 / 医疗影像 / 精密分析 |
| | `W09 Aerochrome` | 红外航空摄影绯红林冠与冷蓝水系 | 全球边缘网络 / 地理空间 / 安全 |
| | `W10 Nocturne` | 午夜天文台黄铜星图与深靛夜空 | 长周期风控 / 航天 / 预测系统 |
| **III. 纸本与印艺** | `W11 Risograph` | 瑞士双专色孔版套印与粗网点 | 创意协作 / 社区 / 团队工具 |
| | `W12 Letterpress` | 600g 棉纸压凹与铅字墨韵 | 法律科技 / 财务审计 / 深度出版 |
| | `W13 Cyanotype` | 19 世纪普鲁士蓝晒建筑工程图纸 | CAD / 工业制造 / 硬件工程 |
| | `W14 Archival` | 博物馆策展图录与编目索引卡 | 设计系统 / 文档平台 / 资产库 |
| | `W15 Newsprint` | 国际金融大报极密栏格与暖灰新闻纸 | 实时行情 / 财报终端 / 情报系统 |
| **IV. 材质与器物** | `W16 Anodized` | 阳极氧化钛灰与精密 CNC 倒角 | 开发者硬件 / IDE / 系统底层 |
| | `W17 Fluted` | 长虹压花玻璃与柔焦日光温室 | 健康消费 / 智能家居 / 声学 |
| | `W18 Kiln` | 手工柴烧陶土釉面与原色亚麻 | 独立电商 / 饮食器物 / 品牌零售 |
| | `W19 Porcelain` | 景德镇影青瓷釉与极细钴蓝边线 | 私人财富 / 精品服务 / 会员制 |
| | `W20 Mercury` | 液态水银镜面与冷白实验室光 | 音频合成器 / 空间计算 / 前沿硬件 |

完整参数见 [references/worlds-catalog.md](references/worlds-catalog.md)，在线交互图鉴见仓库 `examples/art-landing/gallery.html`。
