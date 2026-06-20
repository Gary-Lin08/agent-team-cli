---
name: agent-team
description: >-
  用 agent-team CLI 跑 Boss 五角色流水线（架构师→UI→开发→QA→审查）。
  在用户要按团队流程实现功能、需要分阶段交付、或提到 agent-team / Boss 流水线时使用。
---

# Agent Team — Boss 流水线

通过 `agent-team` CLI 调用 Cursor SDK 多 Agent 编排，按依赖顺序执行五角色流水线。

## 前置条件

1. 已安装 CLI：`npm run install:global` 或 `agent-team install`
2. 可选：`export CURSOR_API_KEY=...`（无 Key 时自动 dry-run）
3. 检查环境：`agent-team doctor`

## 何时用 Boss 流水线

- 实现新功能（需要方案 → UI → 代码 → 测试 → 审查）
- 用户明确说「按团队流程」「五角色」「Boss 模式」
- 任务可拆成顺序阶段，不需要多路同时分析

## 执行方式（优先 MCP，其次 Shell）

### 方式 A — MCP 工具（插件已启用时）

调用 MCP 工具 `run_pipeline`：

- `task`：用户任务描述（必填）
- `workspace`：工作目录（可选，默认当前项目）
- `workers`：最大并发 Worker 数（可选）
- `dry_run`：是否模拟（可选）

### 方式 B — Shell

```bash
agent-team "给项目加一个登录页"
agent-team "实现用户注册" --workspace /path/to/project --workers 2
agent-team "实现设置页" --dry-run
```

## 工作流

1. 确认任务范围与工作目录
2. 运行 Boss 流水线（MCP 或 Shell）
3. 向用户汇报各阶段摘要与最终审查结论
4. 若某阶段失败，说明失败角色并建议重试或缩小范围

## 角色说明

| 角色 | 职责 |
|------|------|
| 架构师 | 方案、步骤、文件结构 |
| UI 设计师 | 组件与交互规范 |
| 开发工程师 | 实现代码 |
| 测试工程师 | 测试与边界验证 |
| 代码审查员 | 安全与质量审查 |

角色 prompt 位于插件 `roles/` 目录，也可用 `agent-team roles show <role>` 查看。

## 注意

- 不要在宿主内手动模拟五角色；应交给 `agent-team` 编排
- 大项目「分析架构」类任务优先用 `agent-team-parallel` skill
- 并行崩溃时可加 `--streams 2 --workers 1` 降低并发
