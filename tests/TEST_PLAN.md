# agent-team-cli 测试计划

## 测试目标

| ID | 目标 | 验收标准 |
|----|------|----------|
| T1 | CLI 可安装、可执行 | `doctor`、`roles list` 正常退出 |
| T2 | 流水线模式 (Boss) | dry-run 完成 4 阶段任务，无崩溃 |
| T3 | Multitask 并行模式 | dry-run 多 stream 同时调度 |
| T4 | 任务意图识别 | 「并行」「分析项目」自动路由 + 路径提取 |
| T5 | 任务计划解析 | JSON 计划解析、拓扑分批正确 |
| T6 | 事件总线 | 面板状态、日志推送不丢事件 |
| T7 | 配置与角色 | yaml 加载、6+ 角色文件存在 |
| T8 | Slash 命令定义 | 12 条命令齐全，含模式/设置/会话 |

## 测试功能范围

### 单元测试 (`tests/unit/`)

- `task-intent` — 并行检测、项目分析检测、路径提取、routeTask
- `task-schema` — parseTaskPlan、topologicalBatches、buildDefaultPlan
- `multitask-schema` — buildDefaultMultitaskPlan（含项目分析扇出）
- `config` — loadConfig、listRoleFiles、loadRolePrompt
- `event-bus` — emitEvent、panel 更新
- `slash-menu` — SLASH_COMMANDS 完整性

### E2E 测试 (`tests/e2e/`)

- `doctor` 环境检查
- `roles list` 输出
- `run --dry-run` 流水线端到端
- `multitask --dry-run` 并行端到端
- 默认命令 `agent-team "任务" --dry-run`（省略 run）

## 运行方式

```bash
npm test              # 全部
npm run test:unit     # 单元
npm run test:e2e      # E2E
```

## 不在范围

- 真实 CURSOR_API_KEY 调用（需人工 / 集成环境）
- Ink TUI 像素级 UI 测试
- tmux 窗格交互（仅 doctor 检测 tmux 存在）
