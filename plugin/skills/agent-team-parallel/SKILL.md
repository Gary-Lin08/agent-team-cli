---
name: agent-team-parallel
description: >-
  用 agent-team CLI 的 Multitask 模式真并行分析或执行大目标。
  在用户要分析整个项目、多模块并行、或提到 Multitask / 并行 agent-team 时使用。
---

# Agent Team — Multitask 并行

协调员将大目标拆成多路 stream，通过 Cursor SDK 同时运行多个 Worker。

## 前置条件

同 `agent-team` skill：CLI 已安装，`agent-team doctor` 通过。

## 何时用并行模式

- 「分析这个项目」「梳理架构」「多模块同时看」
- 大仓库探索（frontend / backend / infra 等分路）
- 用户明确要求 `-p` / `--parallel` / Multitask

## 执行方式

### 方式 A — MCP 工具

调用 `run_parallel`：

- `goal`：并行总目标（必填）
- `workspace`：工作目录（可选）
- `streams`：最多几条 stream（可选，默认 6）
- `workers`：并发 Worker 数（可选）
- `dry_run`：是否模拟（可选）

### 方式 B — Shell

```bash
agent-team -p "分析 ~/Desktop/my-app 的架构与改进点" --workspace ~/Desktop/my-app
agent-team -p "并行审查安全与性能" --streams 3 --workers 1
agent-team -p "分析项目" --dry-run
```

含「分析项目」等关键词时，CLI 会自动路由到 Multitask（无需手动 `-p`）。

## 稳定性建议

真实 API 高并发可能不稳定，建议：

```bash
agent-team -p "目标" --streams 2 --workers 1 --workspace /path
```

## 输出

向用户汇总各 stream 结论，标注完成/失败的路，并给出整合建议。
