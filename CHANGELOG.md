# Changelog

## 0.1.0 (2026-12-07)

### Added
- **Universal Skill (`skills/boring-studio/`)**：轻量主入口（< 4 KB）、存量老项目安全改造 SOP、原型→工程组件映射协议、`list-detail` 对象驱动骨架、单轮隔离盲审手册、轻量 `DESIGN.md` 协议、标准化共享交付清单，以及 `BoringUI` 一号设计预设。
- **Art-Directed Landing Skill (`skills/boring-art-landing/`)**：20 套原创艺术官网视觉世界（W01–W20，覆盖自然与地貌、光学与暗房、纸本与印艺、材质与器物）、6 维业务派生语法、三层前景遮挡深度层与 BoringUI 嵌景规范。
- **Interactive Gallery & 8 Live Showcases (`examples/art-landing/`)**：全部 20 套视觉世界交互图鉴 `gallery.html` + 8 套完整可离线运行的活代码艺术官网样板（`W01 Solitude`、`W02 Alabaster`、`W07 Prismata`、`W11 Risograph`、`W14 Archival`、`W16 Anodized`、`W17 Fluted`、`W19 Porcelain`）。
- **Zero-Dependency Node Toolchain (`tools/`)**：`boringui-vendor.mjs`（支持 `boringui.dev` 线上完整 URL 依赖递归解析与 `@/` 自动重写）、`boringui-audit.mjs`、`shoot.mjs`（无头 Chrome CDP 双端截图 + 8 项自动 lint + 缺浏览器优雅降级）、`build-explorer.mjs`、`delivery.mjs`。
- **DeepSeek Harness Plugin (`packages/dsh-boring-studio/`)**：薄 Host Cordis 插件，自动注册双 Skill，提供 5 个原生工具（`boring_studio_status/vendor/audit/shoot/delivery`）。
