# 开发指南

感谢你对 agent-team-cli 的关注！本文说明如何在本地开发、测试和提交改动。

## 环境要求

- **Node.js >= 22.13**（与 `@cursor/sdk` 一致）
- npm 10+
- 可选：`tmux`（`--tmux` 分屏模式）
- 可选：`CURSOR_API_KEY`（真实 Agent 调用；无 Key 时自动 dry-run）

## 快速开始

```bash
git clone https://github.com/Gary-Lin08/agent-team-cli.git
cd agent-team-cli
npm install
npm run build
npm test
```

全局安装（可选）：

```bash
npm run install:global
# 确保 ~/.local/bin 在 PATH 中
export PATH="$HOME/.local/bin:$PATH"
agent-team doctor
```

## 项目结构

```
src/
  cli.ts              # CLI 入口
  config.ts           # 配置与角色加载
  boss/               # Boss 流水线调度
  multitask/          # Multitask 并行协调
  workers/runner.ts   # Cursor SDK Agent 调用
  commands/           # REPL、任务路由、执行
  ui/                 # Ink 分屏 TUI
  tmux/               # tmux 分屏模式
roles/                # 各 Agent 角色 prompt
tests/                # 单元测试 + E2E
```

## 常用命令

| 命令 | 说明 |
|------|------|
| `npm run dev -- "任务"` | 开发模式运行（tsx） |
| `npm run build` | 编译到 `dist/` |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm test` | 全部测试 |
| `npm run test:unit` | 单元测试 |
| `npm run test:e2e` | E2E（dry-run） |

## 配置

默认配置见 `agent-team.config.yaml`。可通过 `--config <path>` 指定自定义配置。

关键字段：

- `workers.defaultModel` — 传给 `@cursor/sdk` 的模型 ID
- `workers.maxConcurrent` — 最大并发 Worker 数
- `multitask.maxStreams` — 并行模式最多 stream 数

## 提交规范

- 保持改动聚焦，遵循现有代码风格
- 新功能请补充单元测试或 E2E
- 提交前运行：`npm run typecheck && npm test`
- Commit message 用中文或英文均可，描述清楚「为什么改」

## 报告问题

提交 Issue 时请附上：

1. `agent-team doctor` 输出
2. Node 版本（`node -v`）
3. 复现命令与期望行为
4. 如有 API 相关错误，请**不要**粘贴完整 API Key

## 安全

- 切勿将 `CURSOR_API_KEY` 提交到仓库
- 使用 `.env.example` 作为模板，真实 Key 放 `.env` 或 shell 配置
