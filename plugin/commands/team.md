---
name: team
description: 用 agent-team Boss 五角色流水线执行任务
---

# /team — Boss 流水线

使用 `agent-team` CLI 运行 Boss 五角色流水线：架构师 → UI → 开发 → QA → 审查。

## 用户输入

$ARGUMENTS

## 步骤

1. 若参数为空，询问用户要完成什么任务
2. 确认工作目录（默认当前项目根）
3. 优先调用 MCP 工具 `run_pipeline`；若 MCP 不可用，在 Shell 中执行：

```bash
agent-team "$ARGUMENTS" --workspace "$(pwd)"
```

4. 将各阶段摘要与审查结论用中文汇报给用户

## 约束

- 不要在本会话内手动扮演五个角色，交给 `agent-team` 编排
- 无 `CURSOR_API_KEY` 时可加 `--dry-run` 演示流程
