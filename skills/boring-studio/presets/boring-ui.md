# BoringUI 预设

项目自身设计系统优先。这个预设适用于 BoringUI 页面和新 DSH 页面，React 组件来自官方 registry。原生 HTML 对比外壳使用同样的节制、尺寸和层级原则。

## 五条规则

1. 用官方组件覆盖按钮、输入、选择、开关、表格、标签页和浮层。先读该项的 API 与依赖，再确定交互。
2. 页面根挂 `ShapeProvider defaultShape="pill"`。控件 20px、容器 24px、嵌套 16px、焦点环 22px。把形状留给 provider。
3. 使用 `--surface-1…8`、`--shadow-1…8`、`--hover`、`--active`、`--selected`、`--focus-ring`、`--foreground`、`--muted-foreground`、`--border`。饱和色只表达需要区分的语义。
4. 控件用 36px 默认档和 28px 紧凑档，文字分别用 13/20 和 12/18。键盘焦点和禁用状态采用组件语义与令牌。
5. 主题变量和样式限定在页面根。Tailwind 构建扫描 vendored 源码，并按宿主作用域处理选择器及工具变量。

## 按任务找组件

以下是交接时 112 项 registry 中常用的选择入口。精确项目名与依赖以每项 JSON 和官方索引为准。主题、工具和不同 primitive 版本也会出现在索引中。

| 用途 | 优先看 |
|---|---|
| 主题和上下文 | `tokens`、`surfaces`、`type-scale`、`typography`、`shape-context`、`size-context`、`surface-context`、`surface-classes` |
| 工作台外壳 | `sidebar`、`sidebar-nav`、`breadcrumb`、`tabs`、`tabs-subtle`、`scroll-area` |
| 列表、对账与批量 | `table`、`filter-table`、`records-table`、`diff-table`、`task-rows`、`selection-actions`、`search-list` |
| 表单与筛选 | `button`、`field`、`input`、`input-group`、`input-copy`、`input-otp`、`textarea`、`select`、`combobox`、`checkbox-group`、`radio-group`、`switch`、`slider`、`calendar`、`date-picker` |
| 浮层、反馈与帮助 | `dialog`、`dropdown`、`popup`、`tooltip`、`command-menu`、`badge`、`banner`、`toast`、`accordion`、`loading-state` |
| AI 工作流 | `prompt-bar`、`input-message`、`ask-user-questions`、`context-cards`、`tool-chips`、`thinking-indicator`、`thinking-steps`、`streaming-text`、`code-block` |
| 克制的动效 | `number-flow` 用于数字变更，`progressive-blur` 用于滚动遮挡，`dia-text`、`slot-text` 用于短状态，`shader-sweep`、`gradient-spin` 仅用在有意义的状态反馈并尊重减弱动效设置 |

[官方索引](https://boringui.dev/r/registry.json) · [组件文档](https://boringui.dev/docs/)

用 `boringui-vendor.mjs` 递归定出文件清单，先 `--dry-run` 核对，再落盘并保留 NOTICE.md。按输出的 `npmDependencies` 补齐目标项目已有依赖和构建配置，保留组件源码内的归属声明。默认 registry 为 `https://boringui.dev/r`，需要指定 primitive 源时使用 `--registry-url`。

运行 `boringui-audit.mjs <页面目录> --json` 检查静态规则，随后按实际页面的亮暗外观、键盘焦点、空态和数据密度核对。静态审计匹配约定的 JSX/TSX 入口名，跨文件布局继承和自定义入口由交付证据说明。
