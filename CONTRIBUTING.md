# Contributing to Boring Studio

感谢关注并参与 **Boring Studio**（BoringUI 家族的开源 AI 设计工作台）。

## 核心原则

1. **零运行时重依赖**：`tools/` 与 `packages/dsh-boring-studio/` 坚持纯 Node.js 22+ 原生模块实现。
2. **设计体系与工作流解耦**：任何改动都必须遵守决策优先级「业务约束 → 仓内规范与组件 → 显式启用的预设 → 按需补缺」，不得把 BoringUI 强塞进非 BoringUI 存量项目。
3. **100% 原创与 MIT 合规**：新增视觉世界或组件映射样例必须是原创实现，不得引入版权不明的图片、字体或闭源内容。
4. **控制 Skill 上下文预算**：`skills/boring-studio/SKILL.md` 必须小于 12 KB，长规范放进 `references/` 按需读取。

## 提交前检查

```bash
npm test
npm run audit:self
for f in tools/*.mjs packages/dsh-boring-studio/*.js tests/*.mjs; do node --check "$f"; done
```
