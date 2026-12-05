import { stdin, stdout } from "node:process";
import chalk from "chalk";
import type { AppConfig, UiMode } from "../config.js";
import { loadConfig, resolveWorkspace, effectiveDryRun } from "../config.js";
import { executeMultitask, executeRun } from "./run-task.js";
import { routeTask } from "./task-intent.js";
import { parsePositiveInt } from "../lib/positive-integer.js";
import { printSlashMenu, readReplLine } from "./slash-menu.js";

export interface ReplSession {
  parallel: boolean;
  workers: number;
  streams: number;
  dryRun: boolean;
  mode: UiMode;
  workspace: string;
  worktree: boolean;
  isolateStreams: boolean;
  config: AppConfig;
}

function banner(session: ReplSession): void {
  console.log();
  console.log(chalk.bold.cyan("agent-team") + chalk.dim(" · 多 Agent 并行分屏"));
  const dry = effectiveDryRun(session.dryRun, session.config);
  let modeLabel: string;
  if (dry && !session.dryRun) {
    modeLabel = "dry-run（无 Key）";
  } else if (dry) {
    modeLabel = "dry-run（手动开启）";
  } else {
    modeLabel = session.config.runtime.backend === "command" ? "命令后端" : "Cursor API";
  }
  console.log(
    chalk.dim(
      `  ${session.workspace} | workers=${session.workers} | ${session.parallel ? "并行" : "流水线"} | ${modeLabel}`,
    ),
  );
  console.log(chalk.dim("  输入任务后回车运行 · 输入 / 回车打开命令菜单 · 支持粘贴"));
  console.log();
}

export async function startRepl(initial?: Partial<ReplSession>): Promise<void> {
  if (!stdin.isTTY || !stdout.isTTY) {
    console.log(chalk.yellow("非交互终端，请使用: agent-team \"任务描述\""));
    return;
  }

  const config = initial?.config ?? loadConfig();
  const session: ReplSession = {
    parallel: initial?.parallel ?? false,
    workers: initial?.workers ?? config.workers.maxConcurrent,
    streams: initial?.streams ?? config.multitask?.maxStreams ?? 6,
    dryRun: initial?.dryRun ?? false,
    mode: initial?.mode ?? config.ui.mode,
    workspace: initial?.workspace ?? resolveWorkspace(process.cwd()),
    worktree: initial?.worktree ?? false,
    isolateStreams: initial?.isolateStreams ?? false,
    config,
  };

  if (effectiveDryRun(false, config)) {
    console.log(
      chalk.yellow("未设置 CURSOR_API_KEY，将以 dry-run 运行。export 后无需重启即可生效。"),
    );
  }

  banner(session);

  try {
    while (true) {
      let line: string | null;
      try {
        line = await readReplLine(session);
      } catch (err) {
        console.error(
          chalk.red(`输入错误: ${err instanceof Error ? err.message : String(err)}`),
        );
        continue;
      }

      if (line === null) break;
      if (!line) continue;

      if (line.startsWith("/") || line.startsWith(":")) {
        const handled = await handleSlashCommand(line, session);
        if (handled === "quit") break;
        continue;
      }

      if (line.startsWith(":p ")) {
        line = line.slice(3).trim();
        session.parallel = true;
      }

      if (!line) continue;

      console.log();
      console.log(chalk.dim("任务 › ") + chalk.white(line));
      const routing = routeTask(line, session.parallel);
      if (routing.workspace) session.workspace = routing.workspace;
      for (const hint of routing.hints) {
        console.log(chalk.magenta(`  ↳ ${hint}`));
      }
      if (routing.useParallel && !session.parallel) session.parallel = true;

      try {
        if (routing.useParallel) {
          await executeMultitask({
            goal: routing.goal,
            config: session.config,
            workspace: session.workspace,
            worktree: session.worktree,
            isolateStreams: session.isolateStreams,
            maxConcurrent: session.workers,
            maxStreams: session.streams,
            mode: session.mode,
            dryRun: effectiveDryRun(session.dryRun, session.config),
          });
        } else {
          await executeRun({
            task: routing.goal,
            config: session.config,
            workspace: session.workspace,
            worktree: session.worktree,
            maxConcurrent: session.workers,
            mode: session.mode,
            dryRun: effectiveDryRun(session.dryRun, session.config),
          });
        }
      } catch (err) {
        console.error(
          chalk.red(`运行失败: ${err instanceof Error ? err.message : String(err)}`),
        );
      }
      console.log();
      console.log(chalk.dim("继续输入任务，或 / 打开命令菜单"));
      console.log();
    }
  } finally {
    console.log(chalk.dim("\n再见。\n"));
  }
}

type SlashResult = "quit" | "continue";

async function handleSlashCommand(
  line: string,
  session: ReplSession,
): Promise<SlashResult> {
  const body = line.startsWith(":") ? line.slice(1) : line.slice(1);
  const [cmd, ...rest] = body.split(/\s+/);
  const arg = rest.join(" ").trim();

  switch (cmd.toLowerCase()) {
    case "quit":
    case "exit":
    case "q":
      return "quit";

    case "help":
    case "h":
    case "?":
      printSlashMenu();
      return "continue";

    case "parallel":
    case "p":
      session.parallel = true;
      console.log(chalk.green("✓ 已切换：并行模式 (Multitask)"));
      return "continue";

    case "run":
    case "pipeline":
      session.parallel = false;
      console.log(chalk.green("✓ 已切换：流水线模式 (Boss)"));
      return "continue";

    case "workers":
    case "w":
      if (arg) {
        try {
          session.workers = parsePositiveInt(arg, session.workers, "/workers");
          console.log(chalk.green(`✓ workers = ${session.workers}`));
        } catch (err) {
          console.error(chalk.red(String(err)));
        }
      } else {
        console.log(chalk.dim(`workers = ${session.workers}`));
      }
      return "continue";

    case "streams":
    case "s":
      if (arg) {
        try {
          session.streams = parsePositiveInt(arg, session.streams, "/streams");
          console.log(chalk.green(`✓ streams = ${session.streams}`));
        } catch (err) {
          console.error(chalk.red(String(err)));
        }
      } else {
        console.log(chalk.dim(`streams = ${session.streams}`));
      }
      return "continue";

    case "dry-run":
    case "dry":
      session.dryRun = arg ? arg === "on" || arg === "1" : !session.dryRun;
      console.log(chalk.green(`✓ dry-run: ${session.dryRun ? "开" : "关"}`));
      return "continue";

    case "tmux":
      session.mode = "tmux";
      console.log(chalk.green("✓ 界面: tmux 分屏"));
      console.log(
        chalk.dim(
          "  提交任务后会在 tmux 里开分屏（非当前窗口）；macOS 会自动弹新 Terminal",
        ),
      );
      return "continue";

    case "ink":
      session.mode = "ink";
      console.log(chalk.green("✓ 界面: ink 分屏"));
      return "continue";

    case "workspace":
    case "cd":
      if (arg) {
        session.workspace = resolveWorkspace(arg);
        console.log(chalk.green(`✓ workspace = ${session.workspace}`));
      } else {
        console.log(chalk.dim(session.workspace));
      }
      return "continue";

    case "status":
      console.log(chalk.bold("\n当前设置"));
      console.log(chalk.dim(`  模式: ${session.parallel ? "并行 Multitask" : "流水线 Boss"}`));
      console.log(chalk.dim(`  界面: ${session.mode}`));
      console.log(chalk.dim(`  workers: ${session.workers} | streams: ${session.streams}`));
      console.log(chalk.dim(`  dry-run 开关: ${session.dryRun ? "开" : "关"} | 实际: ${effectiveDryRun(session.dryRun, session.config) ? "模拟" : "Agent 后端"}`));
      console.log(chalk.dim(`  workspace: ${session.workspace}\n`));
      if (session.worktree) console.log(chalk.dim("  Git worktree: 开"));
      if (session.isolateStreams) console.log(chalk.dim("  并行任务独立 worktree: 开"));
      return "continue";

    case "clear":
      console.clear();
      banner(session);
      return "continue";

    default:
      console.log(chalk.yellow(`未知命令 /${cmd}，输入 / 查看菜单`));
      return "continue";
  }
}
