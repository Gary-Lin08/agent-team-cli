# agent-team-cli

[![CI](https://github.com/Gary-Lin08/agent-team-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/Gary-Lin08/agent-team-cli/actions/workflows/ci.yml)

多 Agent 并行 CLI 分屏工具，基于 [Cursor SDK](https://github.com/cursor/cursor) 驱动。用法类似 Cursor 的 `agent`：输入任务即可运行，支持 **Boss 流水线** 与 **Multitask 真并行** 两种模式。

## Demo

### Ink 分屏 TUI（默认）

Boss 流水线按阶段派发多个 Agent，终端内实时分屏显示各角色输出：

![Ink 分屏 TUI — Boss 流水线多面板实时输出](./docs/assets/demo-ink-tui.png)

```bash
agent-team "给项目加一个登录页"
# 或 dry-run 体验（无需 API Key）
agent-team "给项目加一个登录页" --dry-run
```

### 交互 REPL + 命令菜单

进入 REPL 后输入 `/` 回车打开菜单，切换并行模式、tmux、workspace 等：

![REPL 交互模式与斜杠命令菜单](./docs/assets/demo-repl-menu.png)

```bash
agent-team
# agent-team [run] › /
# 选择 /parallel、/tmux、/workspace ...
# agent-team [mt] › 并行分析 backend 和 web 模块
```

### tmux 分屏

每个 Agent 独立窗格，`tail -f` 实时跟踪日志（macOS 会自动弹出新 Terminal 窗口）：

![tmux 分屏 — Multitask 多路 stream 并行](./docs/assets/demo-tmux-split.png)

```bash
agent-team -p --tmux "并行分析 backend、web、api 三个模块"
# 手动 attach：tmux attach -t agent-team-xxxxxx
```

### 一行命令示例

```bash
# Boss 流水线（架构 → UI → 开发 → QA → 审查）
agent-team "给项目加一个登录页"

# Multitask 真并行
agent-team -p "并行分析整个 monorepo"

# 指定工作目录 + dry-run
agent-team "分析项目结构" --workspace ./my-app --dry-run
```

<details>
<summary>dry-run 终端输出示例（点击展开）</summary>

```text
[Boss] 收到任务: 给项目加一个登录页
[Boss] 计划 5 个子任务: 默认流水线：架构 → 开发 → 测试+审查
[Boss] 并行执行 2 个任务: task-architect, task-ui
[task-architect] [模拟] 架构师 正在处理...
[task-ui]       [模拟] UI设计师 正在处理...
[task-dev]      [模拟] 开发工程师 正在处理...
[Boss] 汇总结果中...
```

</details>

## 特性

- **Boss 流水线** — 架构师 → UI → 开发 → QA → 审查，按依赖分阶段派发
- **Multitask 并行** — 协调员将大目标拆成多路 stream，同时分析/执行
- **Ink 分屏 TUI** — 终端内多面板实时输出（默认）
- **tmux 分屏** — 每个 Worker 独立窗格（`--tmux`）
- **交互 REPL** — 输入 `/` 打开命令菜单，像 Cursor CLI 一样用
- **dry-run** — 无 API Key 也能跑通流程（模拟输出）
- **跨宿主插件** — 一份 `plugin/` 包接入 Cursor、Claude Code、Codex（Skill + MCP + 斜杠命令）

## 快速开始

### 1. 克隆并安装

```bash
git clone https://github.com/Gary-Lin08/agent-team-cli.git
cd agent-team-cli
npm install
npm run build
npm run install:global
```

确保 `~/.local/bin` 在 PATH 中（加入 `~/.zshrc` 或 `~/.bashrc`）：

```bash
export PATH="$HOME/.local/bin:$PATH"
```

### 2. 配置 API Key（可选）

从 [Cursor Settings](https://cursor.com/settings) 获取 API Key：

```bash
export CURSOR_API_KEY="your_key_here"
# 或复制 .env.example 为 .env 后 source
```

> 未设置 Key 时自动以 **dry-run** 运行，适合本地体验流程。

### 3. 检查环境

```bash
agent-team doctor
```

### 5. 安装插件（Cursor / Claude / Codex）

```bash
agent-team plugin install
# 或仅安装到某一宿主：
# agent-team plugin install -t cursor
# agent-team plugin install -t claude
# agent-team plugin install -t codex
```

详见 [PLUGIN.md](./PLUGIN.md)。

### 6. 运行

```bash
# 交互模式（推荐）
agent-team

# 一行命令 — Boss 流水线
agent-team "给项目加一个登录页"

# 并行模式 — Multitask 多路同时跑
agent-team -p "并行分析 backend 和 web 模块"

# 指定工作目录
agent-team "分析项目结构" --workspace /path/to/project
```

## 命令参考

| 命令 | 说明 |
|------|------|
| `agent-team` | 进入交互 REPL |
| `agent-team "任务"` | 运行任务（默认 Boss 流水线） |
| `agent-team -p "目标"` | Multitask 并行模式 |
| `agent-team multitask "目标"` | 同上（`mt` 为别名） |
| `agent-team doctor` | 环境检查 |
| `agent-team install` | 安装到 `~/.local/bin` |
| `agent-team roles list` | 列出 Agent 角色 |
| `agent-team roles show architect` | 查看角色 prompt |

### 无效任务

过短或占位任务会在进入流水线前被拒绝（退出码 `2`）：

```bash
agent-team run "q"
# ❌ 任务描述过短或无效（"q"）
# exit code: 2
```

有效任务至少需要 3 个字符，且不能仅为 `q` / `test` / `hello` 等占位输入。

### 常用参数

| 参数 | 说明 |
|------|------|
| `-w, --workers <n>` | 最大并发 Worker 数（默认 3） |
| `-s, --streams <n>` | Multitask 最多几条 stream（默认 6） |
| `-p, --parallel` | 启用并行 Multitask 模式 |
| `--workspace <path>` | 工作目录 |
| `--config <path>` | 自定义配置文件 |
| `--dry-run` | 强制模拟（有 Key 时也跳过真实 API） |
| `--tmux` | 使用 tmux 分屏（需安装 tmux） |
| `-m, --mode ink\|tmux` | 界面模式 |

## 两种运行模式

| 模式 | 触发方式 | 说明 |
|------|----------|------|
| **Boss 流水线** | 默认 / `agent-team "任务"` | 五角色按依赖顺序推进，适合功能开发 |
| **Multitask 并行** | `-p` / 任务含「并行」「分析项目」等 | 协调员扇出多路 stream 同时执行，适合大项目分析 |

## REPL 交互

```bash
agent-team
# › /                    ← 输入 / 回车打开命令菜单
# › 给项目加登录页        ← 直接输入任务后回车
```

REPL 内 `/` 命令：

| 命令 | 说明 |
|------|------|
| `/parallel` | 切换并行模式 |
| `/run` | 切换流水线模式 |
| `/workers 4` | 设置并发数 |
| `/streams 8` | 设置 stream 数 |
| `/dry-run` | 开关模拟模式 |
| `/workspace /path` | 切换工作目录 |
| `/status` | 查看当前设置 |
| `/quit` | 退出 |

## 配置

默认配置：`agent-team.config.yaml`

```yaml
workers:
  maxConcurrent: 3
  defaultModel: composer-2.5   # Cursor SDK 模型 ID

ui:
  mode: ink                    # ink | tmux
  refreshMs: 100
  logLines: 30

multitask:
  maxStreams: 6
  defaultParallel: 4

roles:
  enabled:
    - architect
    - ui-designer
    - developer
    - qa
    - reviewer
```

可通过 `--config` 指定项目级配置，或在项目根目录放置 `agent-team.config.yaml`。

## Agent 角色

| 角色 ID | 名称 | 职责 |
|---------|------|------|
| `boss` | Boss 总指挥 | 拆任务、排依赖、派发 Worker |
| `multitask-coordinator` | 多任务协调员 | 规划并行 stream、汇总结果 |
| `architect` | 架构师 | 技术方案与模块划分 |
| `ui-designer` | UI 设计师 | 组件规范与视觉结构 |
| `developer` | 开发工程师 | 实现代码 |
| `qa` | 测试工程师 | 测试与边界验证 |
| `reviewer` | 代码审查员 | 安全与质量审查 |

角色 prompt 位于 `roles/*.md`，可按需修改。

## 环境要求

| 依赖 | 版本 | 必需 |
|------|------|------|
| Node.js | >= 22.13 | 是 |
| CURSOR_API_KEY | — | 否（无则 dry-run） |
| tmux | 任意 | 否（`--tmux` 时需要） |
| Cursor agent CLI | — | 否（可选） |

## 开发

```bash
npm install
npm run dev -- "测试任务"      # tsx 直接运行
npm run build                 # 编译
npm run typecheck             # 类型检查
npm test                      # 全部测试
```

详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 故障排除

### `command not found: agent-team`

```bash
npm run install:global
export PATH="$HOME/.local/bin:$PATH"
```

### 顶部显示 dry-run 但已设置 Key

REPL 内执行 `/status` 确认；若手动开了 `/dry-run`，再执行一次关闭，或 `/quit` 重进。

### Agent 启动失败 / ConfigurationError

确认 `agent-team.config.yaml` 中 `defaultModel` 有效，且 `CURSOR_API_KEY` 已 export。运行 `agent-team doctor` 检查 API 连通性。

### Node ExperimentalWarning: SQLite

来自 `@cursor/sdk` 本地 runtime，不影响功能，可忽略。

## 架构概览

```
用户输入 → routeTask（意图路由）
              ├─ Boss 流水线 → Director → Worker × N
              └─ Multitask   → Coordinator → Stream × N
                                    ↓
                          runWorkerViaSdk (@cursor/sdk)
                                    ↓
                          EventBus → Ink / tmux / text-mode
```

## License

[MIT](./LICENSE)
