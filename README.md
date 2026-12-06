中文 · [English](README.en.md)

# Boring Studio

> **BoringUI 家族的全开源 AI UI 设计工作台：通用设计 Skill + 20 套原创艺术官网视觉世界 + 零依赖真实浏览器验收工具链 + DeepSeek Harness 原生插件。**

[![License: MIT](https://img.shields.io/badge/License-MIT-141413?style=flat-square)](LICENSE) [![Node 22+](https://img.shields.io/badge/Node-22%2B-3b7a57?style=flat-square)](package.json) [![Zero Runtime Deps](https://img.shields.io/badge/Runtime_Deps-0-1a4ce0?style=flat-square)](package.json)

![Boring Studio 6 套活代码艺术官网样板](assets/readme/showcase.png)

---

## 为什么做 Boring Studio

**BoringUI**（`boringui.dev`）解决了「组件与设计令牌怎么克制、一致地落地」；**Boring Studio** 作为 BoringUI 产品家族的开源子产品，解决 **「从存量改造、真实组件进仓映射、艺术官网视觉指导，到真实浏览器截图与隔离盲审交付」** 的全链路问题。

两者**理念同源（Quiet Craft / Fluid Functionalism），架构彻底解耦**：
- 决策优先级固定为：**业务约束 → 目标项目现有规范与组件 → 显式启用的预设（DSH 新页默认 BoringUI）→ 按需补缺**。
- 改造存量老项目时，先锁死 API、路由与表单校验不变量，绝不强行把 BoringUI 塞进已有设计系统；新建工作台或 DSH 插件时，一键拉取 `boringui.dev` 112 项官方组件并执行 4 条静态铁律审计。

---

## 三大模块

| 模块 | 路径 | 职责 | 兼容宿主 |
|---|---|---|---|
| **1. `boring-studio`（通用设计 Skill）** | [`skills/boring-studio/`](skills/boring-studio/SKILL.md) | 存量项目安全改造、原型→工程组件映射、`list-detail` 骨架、单轮隔离盲审、标准交付清单与 BoringUI 一号预设 | Claude Code / Codex / Cursor / Antigravity / DSH / 任意 `SKILL.md` Agent |
| **2. `boring-art-landing`（20 套艺术官网 Skill）** | [`skills/boring-art-landing/`](skills/boring-art-landing/SKILL.md) | 20 套原创艺术视觉世界（W01–W20）、6 维派生语法、三层前景遮挡与 BoringUI 真实产品切片嵌景 | 同上；离线交互图鉴见 [`examples/art-landing/gallery.html`](examples/art-landing/gallery.html) |
| **3. `dsh-boring-studio`（DSH 原生插件）** | [`packages/dsh-boring-studio/`](packages/dsh-boring-studio/README.md) | 薄 Host Cordis 插件：自动注册双 Skill + 5 个原生工具 + 会话级交付清单追踪 | DeepSeek Harness (`>=0.2.1-rc.2 <0.3.0-0`) |

---

## 20 套原创艺术视觉世界与 8 套活代码官网

![20 套原创艺术官网视觉世界交互图鉴](assets/readme/gallery.png)

直接用浏览器打开 [`examples/art-landing/gallery.html`](examples/art-landing/gallery.html) 可按四大门类筛选全部 20 套世界、点击复制精确 HEX 与派生提示词；仓库内置 **8 套完整可离线运行的活代码艺术官网**（覆盖全部 4 大门类，每套均带真实前景深度层与可交互 BoringUI 产品切片）：

- **I. 自然与地貌**：[`W01 Solitude`](examples/art-landing/w01-solitude.html)（极地清算账本）、[`W02 Alabaster`](examples/art-landing/w02-alabaster.html)（石膏暖光空间预约）、`W03 Caldera`、`W04 Tidal`、`W05 Mossline`
- **II. 光学与暗房**：`W06 Vermilion`、[`W07 Prismata`](examples/art-landing/w07-prismata.html)（实时 Canvas 光学折射台）、`W08 Radiography`、`W09 Aerochrome`、`W10 Nocturne`
- **III. 纸本与印艺**：[`W11 Risograph`](examples/art-landing/w11-risograph.html)（双专色排期票务台）、`W12 Letterpress`、`W13 Cyanotype`、[`W14 Archival`](examples/art-landing/w14-archival.html)（ShapeProvider 实时演练台）、`W15 Newsprint`
- **IV. 材质与器物**：[`W16 Anodized`](examples/art-landing/w16-anodized.html)（阳极氧化钛 AI 仪器台）、[`W17 Fluted`](examples/art-landing/w17-fluted.html)（长虹玻璃温室气候台）、`W18 Kiln`、[`W19 Porcelain`](examples/art-landing/w19-porcelain.html)（影青瓷私人资产托管）、`W20 Mercury`

---

## 快速上手（零第三方运行时依赖）

要求 Node.js 22+（截图需本机 Chrome/Chromium；缺失时自动降级并写出 `manual-verification-required` 报告）：

```bash
# 1) 递归拉取 BoringUI 官方组件（支持 boringui.dev 完整 URL 依赖）并自动重写 @/ 别名
node tools/boringui-vendor.mjs --components button,select,table,dialog --out vendor/boringui

# 2) 运行 4 条 BoringUI 静态铁律审计
node tools/boringui-audit.mjs ./src

# 3) 无头 Chrome 1440×900 & 390×844 双端截图 + 8 项自动视觉 lint
node tools/shoot.mjs examples/art-landing/w01-solitude.html --size desktop,mobile --out .boring-studio/shots

# 4) 打包多方向离线单文件对比页（iframe srcdoc 严格隔离）
node tools/build-explorer.mjs --input ./explore --out style-explorer.html

# 5) 运行全套测试（含真机 Chrome 冒烟）
npm test
```

### 安装为全局 Agent Skill

```bash
ln -s "$(pwd)/skills/boring-studio" ~/.agents/skills/boring-studio
ln -s "$(pwd)/skills/boring-art-landing" ~/.agents/skills/boring-art-landing
```

### 安装 DeepSeek Harness 插件

详见 [`packages/dsh-boring-studio/README.md`](packages/dsh-boring-studio/README.md)。插件零云端绑定，向会话暴露 5 个工具：`boring_studio_status`、`boring_studio_vendor`、`boring_studio_audit`、`boring_studio_shoot`、`boring_studio_delivery`。

---

## 许可协议

全部原创代码、文档与视觉世界样例采用 **[MIT License](LICENSE)** 开源发布。第三方组件归属说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
