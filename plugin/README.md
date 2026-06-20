# Agent Team Plugin

跨 **Cursor**、**Claude Code**、**Codex** 的统一插件包，与 [agent-team-cli](https://github.com/M1stake/agent-team-cli) 配套使用。

## 包含内容

| 组件 | 说明 |
|------|------|
| `skills/agent-team` | Boss 五角色流水线 Skill |
| `skills/agent-team-parallel` | Multitask 并行 Skill |
| `commands/team.md` | Claude/Cursor 斜杠命令：Boss 流水线 |
| `commands/team-parallel.md` | 斜杠命令：并行模式 |
| `agents/*.md` | 五角色 Subagent 定义 |
| `.mcp.json` | MCP 服务器（`agent-team mcp`） |
| `roles/` | 角色 prompt（安装时从 CLI 同步） |

## 一键安装

在 agent-team-cli 仓库根目录：

```bash
npm run build
agent-team plugin install          # 安装到 Cursor + Claude + Codex
agent-team plugin install --target cursor
agent-team plugin install --target claude
agent-team plugin install --target codex
agent-team plugin install --force  # 覆盖已有安装
```

## 安装位置

| 宿主 | 路径 |
|------|------|
| Cursor | `~/.cursor/plugins/local/agent-team` |
| Claude Code | `~/.claude/plugins/agent-team` |
| Codex | `~/plugins/agent-team` + `~/.agents/plugins/marketplace.json` |

## 各宿主启用方式

### Cursor

1. 运行 `agent-team plugin install --target cursor`
2. 重启 Cursor 或 **Developer: Reload Window**
3. 可选：Cursor CLI 加载插件目录  
   `agent --plugin-dir ~/.cursor/plugins/local/agent-team`

### Claude Code

```bash
agent-team plugin install --target claude
claude --plugin-dir ~/.claude/plugins/agent-team
# 或在 Claude Code 内 /plugin 启用 agent-team@local
```

斜杠命令：`/agent-team:team`、`/agent-team:team-parallel`

### Codex

```bash
agent-team plugin install --target codex
# 在 Codex 中 /plugin 或 marketplace 启用 agent-team
```

MCP 工具：`run_pipeline`、`run_parallel`、`doctor`、`list_roles`

## 手动安装（不跑 install 命令）

将本 `plugin/` 目录复制或 symlink 到上述路径，并确保 `agent-team` 在 PATH 中。

## 开发

修改 `roles/*.md` 后重新安装插件以同步：

```bash
agent-team plugin install --force
```

详见仓库根目录 [PLUGIN.md](../PLUGIN.md)。
