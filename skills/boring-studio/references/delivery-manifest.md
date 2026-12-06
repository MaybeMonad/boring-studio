# Delivery manifest v1

通用 CLI 工作流和 DSH 使用同一 JSON 文件，存放于
`<cwd>/.boring-studio/deliveries/<id>/manifest.json`。运行时验证 schemaVersion 和顶层字段类型。证据字段按任务填，记录路径优先使用相对 cwd 的可移植形式。

| 字段 | 类型 | 用途 |
|---|---|---|
| `schemaVersion` | 数字 `1` | 格式版本 |
| `id` | 字符串 | 1–80 位字母、数字、下划线或连字符，首位为字母或数字。默认 UUID |
| `sessionId` | 字符串或 null | DSH 会话 ID，CLI 单独运行可填 null |
| `cwd` | 绝对路径字符串 | 实际工作区，创建时由工具确定 |
| `mode` | 非空字符串 | 如 new、existing-visual、existing-flow、existing-feature、prototype、compare、review |
| `preset` | 字符串或 null | 采用的预设，例如 boring-ui |
| `invariants` | 数组 | 业务规则、来源、验证方式 |
| `componentMap` | 数组 | 元素、用途、来源、状态和偏离 |
| `shots` | 数组 | 文件、视口、步骤和数据环境 |
| `lint` / `audit` / `review` | 对象或 null | 实际结果或链接，未执行填 null |
| `decisions` | 数组 | 选择、依据、接受或驳回记录 |
| `unverified` | 数组 | 待验证边界与复核入口 |
| `nextSteps` | 数组 | 当前接续动作 |

`createDelivery(cwd, data)` 创建后返回 manifest。相同 ID 创建会报冲突。
`readDelivery(cwd, id)` 与 `listDeliveries(cwd)` 读取工作区记录。
`updateDelivery(cwd, id, patch)` 顶层替换指定字段，身份字段固定。DSH 更新校验会话归属。
同一 ID 正在更新时稍后重试。若进程中断留下 `.update.lock`，确认对应进程已退出后移除残留锁，再读取并更新清单。
