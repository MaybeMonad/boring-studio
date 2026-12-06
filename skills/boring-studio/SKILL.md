---
name: boring-studio
description: "Design, refine, compare and ship interfaces using the target project's components. 界面设计、存量工作台改造、后台与仪表盘、原型转工程代码、多方向对比、界面盲审。"
license: MIT
metadata:
  version: "0.1.0"
---

# Boring Studio

决策优先级固定为 **业务约束 → 仓内规范与组件 → 显式启用的预设 → 按需补缺**。DSH 新页默认启用 [BoringUI](presets/boring-ui.md)，仍优先采用项目已有规范。其他宿主按任务显式选预设。先核对业务目的、规则、现有入口和组件，再决定是否需要额外资产。没有 CLI 或 Host 工具时继续可执行步骤，在交付单标出待人工验证的证据。

## 任务分流

| 任务 | 打开 | 完成时提供 |
|---|---|---|
| 微调文案、间距、单个状态 | 直接读相邻组件和约定 | 局部修改与相关检查 |
| 新建界面 | [轻路径](references/light-path.md) | 六行决策、实现、证据和交付单 |
| 存量项目改造 | [存量 SOP](references/existing-project.md) | 业务不变量、基线、所选改造路径及回归 |
| 原型转工程代码 | [组件映射](references/component-mapping.md) | 映射表和真实路由上的实现 |
| 对比多个方向 | [轻路径](references/light-path.md)和 explorer 工具 | 同一任务与数据下的对比页、选择和反馈 |
| 艺术品牌官网、发布页 | 配套 Skill `boring-art-landing` | 按其原创艺术方向和资产协议交付 |
| 单轮只读盲审 | [盲审手册](references/blind-review.md) | 按严重程度排列的问题和可复核证据 |

对象列表加详情优先读 [list-detail 骨架](references/workspace-list-detail.md)。表单、浮层和跨端改动读[可用性状态](references/usability-states.md)。项目有设计文档时按 [DESIGN.md 轻量协议](references/design-md-light.md)核对适用范围。

## 工具

以目标项目为当前目录，用 `<studio>` 表示 Boring Studio 仓库绝对路径。Node CLI 需要 Node 22+。DSH 参数中的本地路径基于该会话的 cwd 解析。

| 操作 | Node CLI 或 ESM | DSH 原生工具 |
|---|---|---|
| 工作区探测 | 核对 package.json、Tailwind 配置、vendor、components.json、DESIGN.md，调用 `findChrome()` | `boring_studio_status {}` |
| 获取组件 | `node <studio>/tools/boringui-vendor.mjs --components button,select,table --out vendor/boringui` | `boring_studio_vendor {components:["button","select","table"],out:"vendor/boringui",dryRun:false}`。离线可传 `fixtureDir`（CLI `--fixture-dir`） |
| 静态规则 | `node <studio>/tools/boringui-audit.mjs src --json` | `boring_studio_audit {targetDir:"src"}`。只在启用预设的范围运行 |
| 截图与 lint | `node <studio>/tools/shoot.mjs ./preview.html --out .boring-studio/shots --size desktop,mobile` | `boring_studio_shoot {input:"./preview.html",out:".boring-studio/shots",size:["desktop","mobile"]}`。可传 `steps`、`full`、`mask`、`selector` |
| 多方向对比 | `node <studio>/tools/build-explorer.mjs --input candidates --out style-explorer.html` | `boring_studio_delivery {action:"explorer",input:"candidates",out:"style-explorer.html"}`。可传 `title`、`brief` |
| 保存或恢复交付单 | 从 `tools/delivery.mjs` 导入 `createDelivery(cwd,data)`、`readDelivery(cwd,id)`、`listDeliveries(cwd)`、`updateDelivery(cwd,id,patch)` | `boring_studio_delivery` 的 `create`、`get`、`list`、`update`，分别传 `data`、`id`、空参数、`id` 与 `patch` |

截图默认检查 1440×900 和 390×844。用 `report.json` 定位问题并按项目意图判断，静态 lint 和截图各自只证明实际观察到的范围。Chrome 不可用时记录 `manual-verification-required` 和待核验入口。

交付按[共享清单](references/delivery-manifest.md)记录已执行检查、证据位置、盲审意见如何处理和接续步骤。涉及真实业务数据的截图按用户授权范围保存或送审。
