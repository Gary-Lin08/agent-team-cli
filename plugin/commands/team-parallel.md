---
name: team-parallel
description: 用 agent-team Multitask 模式并行分析或执行
---

# /team-parallel — Multitask 并行

使用 `agent-team -p` 启动 Multitask 协调员，多路 stream 真并行。

## 用户输入

$ARGUMENTS

## 步骤

1. 若参数为空，询问并行目标（例如「分析整个项目架构」）
2. 确认 `--workspace` 路径
3. 优先调用 MCP 工具 `run_parallel`；否则执行：

```bash
agent-team -p "$ARGUMENTS" --workspace "$(pwd)" --streams 2 --workers 1
```

4. 汇总各 stream 输出，标注失败项

## 提示

高并发可能不稳定，默认使用 `--streams 2 --workers 1`，用户要求再提高。
