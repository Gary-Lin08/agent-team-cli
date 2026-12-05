#!/usr/bin/env node
import "./lib/sdk-init.js";
import { Command } from "commander";
import chalk from "chalk";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getApiKey,
  getPackageRoot,
  loadConfig,
  loadRolePrompt,
  listRoleFiles,
  resolveWorkspace,
  effectiveDryRun,
  isNodeVersionSupported,
  MIN_NODE_VERSION,
  ROLE_LABELS,
  SPECIAL_ROLE_LABELS,
  type UiMode,
  type AnyRoleId,
} from "./config.js";
import {
  executeMultitask,
  executeRun,
  joinPrompt,
} from "./commands/run-task.js";
import { resolveMultitaskConcurrency } from "./multitask/concurrency.js";
import { startRepl } from "./commands/repl.js";
import { routeTask } from "./commands/task-intent.js";
import { findAgentCli, findTmux } from "./tmux/launcher.js";
import { formatError } from "./lib/format-error.js";
import { parsePositiveInt } from "./lib/positive-integer.js";
import { getConfiguredRipgrepPath } from "./lib/sdk-init.js";
import { printClarifyAndExit } from "./validation/clarify-template.js";
import { validateUserTask } from "./validation/task-validator.js";
import { topologicalBatches } from "./boss/task-schema.js";
import { loadWorkflow } from "./workflows/workflow-file.js";

const packageJson = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"),
    "utf-8",
  ),
) as { version: string };

const program = new Command();

function sharedOpts(cmd: Command) {
  return cmd
    .option("-w, --workers <n>", "最大并发数")
    .option("-s, --streams <n>", "Multitask 最多几条 stream")
    .option("-m, --mode <mode>", "界面: ink | tmux")
    .option("--tmux", "tmux 分屏")
    .option("-p, --parallel", "Multitask 并行模式")
    .option("--workspace <path>", "工作目录")
    .option("--worktree", "在独立 Git worktree 中运行")
    .option("--isolate-streams", "为每个并行任务创建独立 Git worktree")
    .option("--config <path>", "配置文件")
    .option("--jsonl", "以 JSON Lines 输出运行事件")
    .option("--dry-run", "模拟运行", false);
}

async function handleTask(
  promptParts: string[],
  opts: {
    workers?: string;
    mode?: string;
    tmux?: boolean;
    parallel?: boolean;
    workspace?: string;
    worktree?: boolean;
    isolateStreams?: boolean;
    config?: string;
    dryRun?: boolean;
    streams?: string;
    jsonl?: boolean;
  },
  requireText: boolean,
): Promise<void> {
  const text = joinPrompt(promptParts);
  if (!text) {
    if (requireText || opts.jsonl) {
      console.error(chalk.red('请写任务，例如: agent-team "加登录页"'));
      process.exit(1);
    }
    const config = loadConfig(opts.config);
    await startRepl({
      config,
      worktree: opts.worktree,
      isolateStreams: opts.isolateStreams,
      parallel: opts.parallel || opts.isolateStreams,
      workers: opts.workers
        ? parsePositiveInt(opts.workers, config.workers.maxConcurrent, "--workers")
        : undefined,
      streams: opts.streams
        ? parsePositiveInt(
            opts.streams,
            config.multitask?.maxStreams ?? 6,
            "--streams",
          )
        : undefined,
      dryRun: opts.dryRun ?? false,
      mode: opts.tmux ? "tmux" : (opts.mode as UiMode | undefined),
      workspace: opts.workspace
        ? resolveWorkspace(opts.workspace)
        : undefined,
    });
    return;
  }

  const validation = validateUserTask(text);
  if (!validation.ok) {
    printClarifyAndExit(validation);
  }
  const taskText = validation.normalizedTask;

  const config = loadConfig(opts.config);
  const workspace = resolveWorkspace(opts.workspace ?? process.cwd());
  const routing = routeTask(taskText, Boolean(opts.parallel || opts.isolateStreams));
  const useParallel = routing.useParallel;
  const maxConcurrent = useParallel
    ? resolveMultitaskConcurrency(config, opts.workers)
    : parsePositiveInt(opts.workers, config.workers.maxConcurrent, "--workers");
  const mode: UiMode = opts.tmux ? "tmux" : ((opts.mode as UiMode) ?? config.ui.mode);
  const dryRun = effectiveDryRun(opts.dryRun, config);

  const runWorkspace = routing.workspace ?? workspace;

  for (const hint of opts.jsonl ? [] : routing.hints) {
    console.log(chalk.magenta(`↳ ${hint}`));
  }

  if (useParallel) {
    const outcome = await executeMultitask({
      goal: routing.goal,
      config,
      workspace: runWorkspace,
      maxConcurrent,
      maxStreams: parsePositiveInt(
        opts.streams,
        config.multitask?.maxStreams ?? 6,
        "--streams",
      ),
      mode,
      dryRun,
      jsonl: opts.jsonl,
      worktree: opts.worktree,
      isolateStreams: opts.isolateStreams,
    });
    if (outcome === "failed") process.exitCode = 1;
    return;
  }

  const outcome = await executeRun({
    task: routing.goal,
    config,
    workspace: runWorkspace,
    maxConcurrent,
    mode,
    dryRun,
    jsonl: opts.jsonl,
    worktree: opts.worktree,
  });
  if (outcome === "failed") process.exitCode = 1;
}

async function runDoctor(configPath?: string): Promise<void> {
  let ok = true;
  const checks: Array<{ name: string; pass: boolean; detail: string }> = [];

  const nodeOk = isNodeVersionSupported();
  checks.push({
    name: "Node.js",
    pass: nodeOk,
    detail: `${process.version}${nodeOk ? "" : ` (需要 >= ${MIN_NODE_VERSION})`}`,
  });
  if (!nodeOk) ok = false;

  const apiKey = getApiKey();
  checks.push({
    name: "CURSOR_API_KEY",
    pass: !!apiKey,
    detail: apiKey ? "已设置" : "未设置（Cursor 后端使用 dry-run）",
  });

  const tmux = findTmux();
  checks.push({
    name: "tmux",
    pass: !!tmux,
    detail: tmux ?? "未安装（--tmux 时需要）",
  });
  const agentCli = findAgentCli();
  checks.push({
    name: "agent CLI",
    pass: !!agentCli,
    detail: agentCli ?? "未安装（可选）",
  });

  const rgPath = getConfiguredRipgrepPath();
  checks.push({
    name: "ripgrep (rg)",
    pass: !!rgPath,
    detail: rgPath ?? "未找到（本地 Agent 需要，用于 .gitignore 扫描）",
  });
  if (!rgPath) ok = false;

  const binPath = join(getPackageRoot(), "dist/cli.js");
  checks.push({
    name: "agent-team",
    pass: existsSync(binPath),
    detail: existsSync(binPath)
      ? `v${packageJson.version} — 已构建`
      : "请先 npm run build",
  });
  if (!existsSync(binPath)) ok = false;

  let config;
  try {
    config = loadConfig(configPath);
    checks.push({
      name: "配置文件",
      pass: true,
      detail: config.runtime.backend === "command"
        ? `backend=command (${config.runtime.command?.executable})`
        : `backend=cursor · defaultModel=${config.workers.defaultModel}`,
    });
  } catch (err) {
    ok = false;
    checks.push({
      name: "配置文件",
      pass: false,
      detail: formatError(err),
    });
  }

  for (const role of listRoleFiles()) {
    const rolePath = join(getPackageRoot(), "roles", `${role}.md`);
    if (!existsSync(rolePath)) ok = false;
    checks.push({
      name: `角色: ${role}`,
      pass: existsSync(rolePath),
      detail: existsSync(rolePath) ? "OK" : "缺失",
    });
  }

  console.log(chalk.bold("\nagent-team doctor\n"));
  for (const c of checks) {
    console.log(
      `  ${c.pass ? chalk.green("✓") : chalk.yellow("!")} ${c.name}: ${c.detail}`,
    );
  }

  if (apiKey && config?.runtime.backend !== "command") {
    try {
      const { Cursor } = await import("@cursor/sdk");
      await Cursor.me({ apiKey });
      console.log(chalk.green("  ✓ API: 正常"));
    } catch (err) {
      console.log(chalk.yellow(`  ! API: ${formatError(err)}`));
    }
  }

  console.log(
    ok ? chalk.green("\n通过\n") : chalk.yellow("\n部分检查未通过\n"),
  );
  process.exit(ok ? 0 : 1);
}

function setupProgram(): void {
  program
    .name("agent-team")
    .description("多 Agent 并行 CLI — 像 Cursor agent 一样输入任务即可运行")
    .version(packageJson.version);

  sharedOpts(
    program
      .command("run", { isDefault: true })
      .argument("[prompt...]", "任务描述")
      .description("运行任务（默认命令，通常可省略 run）"),
  ).action(async (promptParts: string[], opts) => {
    await handleTask(promptParts, opts, false);
  });

  sharedOpts(
    program
      .command("multitask")
      .alias("mt")
      .argument("[goal...]", "总目标")
      .description("Multitask 并行模式"),
  ).action(async (goalParts: string[], opts) => {
    await handleTask(goalParts, { ...opts, parallel: true }, true);
  });

  program
    .command("workflow")
    .description("验证及运行版本化 YAML 工作流")
    .addCommand(
      new Command("validate")
        .argument("<file>", "YAML 工作流")
        .option("--config <path>", "配置文件")
        .action((file: string, opts: { config?: string }) => {
          const workflow = loadWorkflow(file, loadConfig(opts.config));
          console.log(`工作流有效 · ${workflow.goal}`);
          for (const batch of topologicalBatches(workflow.tasks)) {
            console.log(`  ${batch.map((task) => `${task.id} (${task.role})`).join(", ")}`);
          }
        }),
    )
    .addCommand(
      new Command("run")
        .argument("<file>", "YAML 工作流")
        .option("--config <path>", "配置文件")
        .option("--workspace <path>", "工作目录")
        .option("--worktree", "在独立 Git worktree 中运行")
        .option("--checkpoint <path>", "保存任务检查点")
        .option("--resume <path>", "从已保存的任务检查点继续")
        .option("-w, --workers <n>", "最大并发数")
        .option("--dry-run", "模拟运行")
        .option("--jsonl", "以 JSON Lines 输出运行事件")
        .action(async (file: string, opts: {
          config?: string;
          workspace?: string;
          worktree?: boolean;
          checkpoint?: string;
          resume?: string;
          workers?: string;
          dryRun?: boolean;
          jsonl?: boolean;
        }) => {
          if (opts.resume && (opts.checkpoint || opts.workspace || opts.worktree)) {
            throw new Error("--resume 使用原工作目录，并将新检查点写入 <path>.next");
          }
          const config = loadConfig(opts.config);
          const workflow = loadWorkflow(file, config);
          const outcome = await executeRun({
            task: workflow.goal,
            plan: workflow,
            config,
            workspace: resolveWorkspace(opts.workspace),
            maxConcurrent: parsePositiveInt(opts.workers, config.workers.maxConcurrent, "--workers"),
            mode: "ink",
            textOnly: true,
            jsonl: opts.jsonl,
            worktree: opts.worktree,
            checkpoint: opts.checkpoint,
            resume: opts.resume,
            dryRun: effectiveDryRun(opts.dryRun, config),
          });
          if (outcome === "failed") process.exitCode = 1;
        }),
    );

  program
    .command("doctor")
    .description("检查环境")
    .option("--config <path>", "配置文件")
    .action(async (opts: { config?: string }) => {
      await runDoctor(opts.config);
    });

  const testCmd = program.command("test").description("运行内置测试");

  testCmd
    .command("sdk")
    .description("测试 Cursor SDK 连续调用是否稳定")
    .option("-n, --count <n>", "连续调用次数", "3")
    .option(
      "-m, --mode <mode>",
      "prompt | agent | both",
      "prompt",
    )
    .option("--delay <ms>", "每次调用间隔（毫秒）", "3000")
    .action(async (opts: { count: string; mode: string; delay: string }) => {
      const { runSdkTest } = await import("./commands/test-sdk.js");
      const allowed = new Set(["prompt", "agent", "both"]);
      if (!allowed.has(opts.mode)) {
        console.error(chalk.red(`无效 mode: ${opts.mode}`));
        process.exit(1);
      }
      const code = await runSdkTest({
        count: parsePositiveInt(opts.count, 3, "--count"),
        mode: opts.mode as "prompt" | "agent" | "both",
        delayMs: parsePositiveInt(opts.delay, 3000, "--delay"),
      });
      process.exit(code);
    });

  program
    .command("mcp")
    .description("启动 MCP 服务器（stdio，供 Cursor/Codex 插件调用）")
    .action(async () => {
      const { startMcpServer } = await import("./mcp/server.js");
      await startMcpServer();
    });

  const pluginCmd = program
    .command("plugin")
    .description("跨宿主插件（Cursor / Claude / Codex）");

  pluginCmd
    .command("install")
    .description("安装插件到本地宿主目录")
    .option(
      "-t, --target <target>",
      "cursor | claude | codex | all",
      "all",
    )
    .option("-f, --force", "覆盖已有安装", false)
    .action(async (opts: { target: string; force?: boolean }) => {
      const allowed = new Set(["cursor", "claude", "codex", "all"]);
      if (!allowed.has(opts.target)) {
        console.error(
          chalk.red(`无效 target: ${opts.target}（可用: cursor, claude, codex, all）`),
        );
        process.exit(1);
      }
      const {
        installPlugin,
        printPluginInstallResult,
      } = await import("./commands/plugin-install.js");
      try {
        const { paths } = installPlugin(
          opts.target as "cursor" | "claude" | "codex" | "all",
          { force: opts.force },
        );
        printPluginInstallResult(
          opts.target as "cursor" | "claude" | "codex" | "all",
          paths,
        );
      } catch (err) {
        console.error(chalk.red(formatError(err)));
        process.exit(1);
      }
    });

  program
    .command("install")
    .description("安装到 ~/.local/bin")
    .action(async () => {
      const { execSync } = await import("node:child_process");
      const { mkdirSync, symlinkSync, unlinkSync, existsSync: exists } =
        await import("node:fs");
      const { homedir } = await import("node:os");

      console.log(chalk.bold("\n安装 agent-team...\n"));
      execSync("npm run build", { cwd: getPackageRoot(), stdio: "inherit" });

      const target = join(getPackageRoot(), "dist/cli.js");
      const localBin = join(homedir(), ".local/bin");
      const linkPath = join(localBin, "agent-team");

      mkdirSync(localBin, { recursive: true });
      if (exists(linkPath)) unlinkSync(linkPath);
      symlinkSync(target, linkPath);
      const { chmodSync } = await import("node:fs");
      chmodSync(target, 0o755);

      console.log(chalk.green(`✓ ${linkPath}`));
      console.log();
      console.log("试试：");
      console.log(chalk.cyan('  agent-team "给项目加一个登录页"'));
      console.log(chalk.cyan("  agent-team doctor"));
      console.log();
    });

  const rolesCmd = program.command("roles").description("角色");
  rolesCmd.command("list").action(() => {
    console.log(chalk.bold("\n角色列表:\n"));
    for (const role of listRoleFiles()) {
      const label =
        role in SPECIAL_ROLE_LABELS
          ? SPECIAL_ROLE_LABELS[role as keyof typeof SPECIAL_ROLE_LABELS]
          : ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role;
      console.log(`  ${chalk.cyan(role.padEnd(22))} ${label}`);
    }
    console.log();
  });
  rolesCmd.command("show").argument("<role>").action((role: string) => {
    try {
      console.log(loadRolePrompt(role as AnyRoleId));
    } catch (err) {
      console.error(chalk.red(formatError(err)));
      process.exit(1);
    }
  });
}

async function main(): Promise<void> {
  setupProgram();
  await program.parseAsync(process.argv);
}

process.on("unhandledRejection", (reason) => {
  console.error(chalk.red(`\n未处理的错误: ${formatError(reason)}\n`));
  process.exit(1);
});

main().catch((err) => {
  console.error(chalk.red(`\n${formatError(err)}\n`));
  process.exit(1);
});
