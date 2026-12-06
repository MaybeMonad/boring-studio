# 前景深度遮挡层与 BoringUI 无缝嵌景规范

`boring-art-landing` 与普通“AI 美术落地页”最大的区别有两点：
1. **画面有真实的三层物理纵深（Foreground Depth）**，而不是文字硬贴在一张平面背景图上。
2. **艺术外壳里长出来的是真实可用的 BoringUI 产品界面**，而不是一张糊掉的假图，也不是风格断裂的白色 Bootstrap 盒子。

---

## 一、三层前景遮挡结构（Hero Depth Stack）

```html
<section class="art-hero" data-world="w01">
  <!-- Layer 1 (z-index: 1): 背景艺术画板（SVG 滤镜 / Canvas 光影 / 摄影底板） -->
  <div class="art-plate-bg" aria-hidden="true">...</div>

  <!-- Layer 2 (z-index: 2): 核心标题与编辑部信息层（受前景柔和景深交互，但保证可读） -->
  <div class="art-hero-copy">
    <h1>...</h1>
    <p>...</p>
  </div>

  <!-- Layer 3 (z-index: 3): 透明前景遮挡 / 折射 / 雾气 / 标尺层（pointer-events: none） -->
  <div class="art-plate-fg" aria-hidden="true">...</div>

  <!-- Layer 4 (z-index: 4): 必须始终 100% 清晰可点击的顶栏导航与主 CTA -->
  <div class="art-hero-actions">...</div>
</section>
```

**四条物理底线（防止为了炫技毁掉可读性）**：
1. `Layer 3`（前景遮挡）必须设置 `pointer-events: none; user-select: none;`，绝不能挡住按钮、链接或文本选择。
2. 前景层只允许**局部掠过标题笔画下沿或边角（覆盖面积 ≤ 18%）**，核心主动作 CTA 与副标题说明永远放在 `Layer 4` 或无遮挡净区，确保 WCAG 对比度达标。
3. 滚动视差（Parallax）位移幅度克制在 **20px–60px** 之间，优先使用 `transform: translate3d(...)`，并尊重 `@media (prefers-reduced-motion: reduce)`（关闭位移、保留静帧构图）。
4. 移动端（`≤ 480px`）自动收敛前景遮挡面积至 `≤ 8%`，防止窄屏下遮住折行标题。

---

## 二、把 BoringUI 真实产品 UI 无缝嵌进艺术世界

官网中段展示产品时，遵循 **「结构与控件走 BoringUI，色温与表面服从视觉世界」** 原则：

| 维度 | 保持 BoringUI 不变（保住专业与秩序） | 校准到当前艺术世界（保住一以贯之的审美） |
|---|---|---|
| **形状档位** | `ShapeProvider defaultShape="pill"`：控件 20px、主容器 24px、嵌套浮层 16px、状态点整圆 | 仅在 `W13 Cyanotype`、`W15 Newsprint` 等强工程/报刊世界里可显式切换 `shape="rounded"`（8px/12px），其余默认 pill |
| **尺寸与字阶** | 控件 36px（默认）/ 28px（紧凑），正文 13/20 或 12/18，数字强制 `font-variant-numeric: tabular-nums` | 面板外大标题沿用视觉世界衬线/无衬线，面板内部严格回归清晰 UI 字体 |
| **表面层级** | 严格区分 `--surface-1`（框架）→ `--surface-2`（卡片）→ `--surface-3`（浮层），拒绝厚边框堆叠 | 把 `--surface-*` 的中性色温与艺术世界画布同步（例如 `W02 Alabaster` 用暖纸白 `#FBF9F5`，`W07 Prismata` 用深钴面 `#101E33`） |
| **状态信号** | 正常状态保持静默中性，仅需要人介入的异常状态亮起饱和色点（`badge variant="dot"`） | 唯一强调色与焦点环映射到当前世界的强调色（例如 `W01` 冰青、`W11` 孔版钴蓝、`W16` 机械橙） |
| **真实交互** | 至少 1 组可操作的筛选/切换/抽屉展开/参数联动，点击有 80–120ms 清脆反馈 | 禁止用静态图片或死按钮冒充产品演示 |

---

## 三、从首屏到页脚的“同一世界”收口清单

写完页面代码后，自查这 5 处最容易“露馅”的接缝：
1. **Hero 下沿过渡**：用渐隐雾层、细发丝分割线或同源底色融底过渡到第二节，禁止出现生硬的横切纯白断层。
2. **特性区去卡片化**：如果视觉世界靠构图和排版立气氛（如 `W02 Alabaster`、`W12 Letterpress`、`W19 Porcelain`），特性区用开放栏格 + 1px 细线 + 大留白，不要硬塞 3 个厚边框卡片。
3. **产品切片外框**：给真实 BoringUI 产品台包一层极克制的环境托盘（同源细线 + 微弱表面差），让它像“放在美术馆展台上的精密仪器”。
4. **全页材质一致**：如果首屏有细微纸纹或胶片颗粒（SVG `feTurbulence` 极低 opacity `0.03–0.06`），延续到整页画布，避免中段突然变塑料光滑。
5. **页脚呼应首屏**：页脚复用首屏的标志性细线、编号语法与超大克制字标，不写成随便拼凑的灰色 4 列链接表。
