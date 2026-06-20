# Agent Team 插件指南

本仓库的 `plugin/` 目录是 **一份内容、三端 manifest** 的跨宿主插件包，可接入 Cursor、Claude Code、Codex 等 CLI/IDE。

## 架构

```
plugin/
├── .cursor-plugin/plugin.json   # Cursor manifest
├── .claude-plugin/plugin.json   # Claude Code manifest
├── .codex-plugin/plugin.json    # Codex manifest（含 interface 元数据）
├── .mcp.json                    # MCP：agent-team mcp
├── skills/                      # 共享 Skill（三端通用）
├── commands/                    # Claude/Cursor 斜杠命令
├── agents/                      # 五角色 Subagent
└── roles/                       # 安装时从 CLI 同步
```

**编排层**仍是 `agent-team` CLI（Ink/tmux、真并行、Cursor SDK）。插件通过 Skill、Command、Agent 指引宿主调用 CLI 或 MCP，而不是在宿主内重写流水线。

## 安装

```bash
npm run build
agent-team plugin install              # Cursor + Claude + Codex
agent-team plugin install -t cursor    # 仅 Cursor
agent-team plugin install -t claude    # 仅 Claude Code
agent-team plugin install -t codex     # 仅 Codex
agent-team plugin install --force      # 覆盖已有 symlink/目录
```

| 宿主 | 安装路径 |
|------|----------|
| Cursor | `~/.cursor/plugins/local/agent-team` |
| Claude | `~/.claude/plugins/agent-team` |
| Codex | `~/plugins/agent-team` |

Codex 还会写入 `~/.agents/plugins/marketplace.json`。Cursor/Claude 会更新 `~/.claude/plugins/installed_plugins.json` 与 `enabledPlugins`（Cursor 与 Claude Code 共享部分注册表）。

## 各宿主用法

### Cursor

1. `agent-team plugin install -t cursor`
2. 重启 Cursor 或 **Developer: Reload Window**
3. Skills `agent-team` / `agent-team-parallel` 自动可用
4. CLI：`agent --plugin-dir ~/.cursor/plugins/local/agent-team`

### Claude Code

```bash
claude --plugin-dir ~/.claude/plugins/agent-team
```

斜杠命令：

- `/agent-team:team <任务>` — Boss 流水线
- `/agent-team:team-parallel <目标>` — Multitask 并行

Agents：`architect`、`ui-designer`、`developer`、`qa`、`reviewer`

### Codex

1. `agent-team plugin install -t codex`
2. 在 Codex `/plugin` 从 personal marketplace 启用 **agent-team**
3. Skills + MCP 自动加载

## MCP 工具

插件 `.mcp.json` 指向：

```json
{
  "mcpServers": {
    "agent-team": {
      "command": "agent-team",
      "args": ["mcp"]
    }
  }
}
```

| 工具 | 说明 |
|------|------|
| `run_pipeline` | Boss 五角色流水线 |
| `run_parallel` | Multitask 并行 |
| `doctor` | 环境检查 |
| `list_roles` | 角色列表 |

本地调试：

```bash
agent-team mcp
```

## 开发插件

1. 修改 `plugin/skills/`、`commands/`、`agents/` 或 `roles/*.md`
2. `agent-team plugin install --force` 重新同步
3. 重启宿主或 reload window

修改 TypeScript 编排逻辑后需 `npm run build`。

## 发布

npm 包 `files` 已包含 `plugin/`。用户 `npm i -g agent-team-cli` 后执行 `agent-team plugin install` 即可。

## 故障排除

| 问题 | 处理 |
|------|------|
| MCP 找不到 `agent-team` | 运行 `npm run install:global`，确保 `~/.local/bin` 在 PATH |
| Cursor 未加载插件 | 确认路径在 `~/.cursor/plugins/local/agent-team`，并 reload |
| Claude 斜杠命令无命名空间 | 确认 `installed_plugins.json` 含 `agent-team@local` |
| Codex 看不到插件 | 检查 `~/.agents/plugins/marketplace.json` 与 `~/plugins/agent-team` |
