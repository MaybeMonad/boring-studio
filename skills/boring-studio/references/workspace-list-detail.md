# List-detail 工作台

围绕业务对象建立列表，行里优先显示识别信息、比较字段和需要处理的状态。工具栏留搜索、总数和高频筛选。排序、分页和选中回到列表时可恢复。

| 区域 | 通用结构 | BoringUI 映射 |
|---|---|---|
| 表格 | 语义表格和一个可滚动容器，表头在容器内吸顶 | `table`、`scroll-area`，形态合适时复用 `filter-table` 或 `records-table` |
| 数据 | 数字列右对齐并用 `tabular-nums`，异常才用饱和色，含义也用字说明 | `table`、`badge` |
| 次级详情 | 行内可聚焦入口，右侧抽屉有标题、关闭和焦点归还。窄屏可用全屏详情 | 项目 Drawer 优先，或基于 official `dialog` 组合抽屉 |
| 批量 | 选中时出现底部浮动条，显示数量、主操作和清除。给最后一行留底部空间 | `checkbox-group` / `checkbox`（按 registry），`selection-actions`、`button` |
| 筛选 | 即时显示范围、保留已选项，区分空库和筛选无结果 | `input`、`select`、`tabs-subtle` |

明确「全选」作用于本页、已加载集还是全查询。部分成功后保留失败项及其原因。抽屉里的编辑状态应随对象稳定 ID 绑定。
