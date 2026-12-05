import chalk from "chalk";
import { render } from "ink";
import React from "react";
import type { AppConfig, UiMode } from "../config.js";
import { effectiveDryRun } from "../config.js";
import { EventBus, type RunOutcome } from "../events/bus.js";
import { Director } from "../boss/director.js";
import type { TaskPlan } from "../boss/task-schema.js";
import { MultitaskCoordinator } from "../multitask/coordinator.js";
import { App } from "../ui/App.js";
import { MultitaskApp } from "../ui/MultitaskApp.js";
import { runTmuxMode, runMultitaskTmuxMode } from "../tmux/launcher.js";
import { attachTextMode, isInteractiveTTY } from "../ui/text-mode.js";
import { attachJsonlMode, type RunMetadata } from "../ui/jsonl-mode.js";
import { formatError } from "../lib/format-error.js";
import { worktreeFactory } from "../workspace/git-worktree.js";
import { checkpointFingerprint, readCheckpoint, startCheckpoint } from "../workflows/checkpoint.js";
import { resolve } from "node:path";

function prepareWorkspace(opts: { workspace: string; worktree?: boolean; jsonl?: boolean; isolateStreams?: boolean }) {
  const create = opts.worktree || opts.isolateStreams ? worktreeFactory(opts.workspace) : undefined;
  const worktree = create?.();
  if (worktree && !opts.jsonl) {
    console.log(`Git worktree ${worktree.root} (${worktree.branch})`);
  }
  return {
    workspace: worktree?.workspace ?? opts.workspace,
    worktree,
    createStreamWorkspace: opts.isolateStreams ? create : undefined,
  };
}

async function runHeadless(
  bus: EventBus,
  metadata: RunMetadata,
  run: () => Promise<string>,
  jsonl = false,
): Promise<RunOutcome> {
  const detach = jsonl ? attachJsonlMode(bus, metadata) : attachTextMode(bus, metadata.mode);
  try {
    await run();
    return bus.getOutcome();
  } catch (err) {
    if (!jsonl) throw err;
    const message = formatError(err);
    bus.emitEvent({ type: "error", message });
    bus.emitEvent({ type: "done", outcome: "failed", summary: message });
    return "failed";
  } finally {
    detach();
  }
}

export interface RunOptions {
  task: string;
  config: AppConfig;
  workspace: string;
  maxConcurrent: number;
  mode: UiMode;
  dryRun: boolean;
  plan?: TaskPlan;
  textOnly?: boolean;
  jsonl?: boolean;
  worktree?: boolean;
  checkpoint?: string;
  resume?: string;
}

export async function executeRun(opts: RunOptions): Promise<RunOutcome> {
  const { task, config, maxConcurrent, mode } = opts;
  const dryRun = effectiveDryRun(opts.dryRun, config);
  const checkpointPath = opts.resume ? `${resolve(opts.resume)}.next` : opts.checkpoint;
  const plan = opts.plan;
  if (checkpointPath && !plan) throw new Error("检查点需要显式 YAML 工作流");
  const fingerprint = checkpointPath && plan
    ? checkpointFingerprint(plan, config, dryRun)
    : undefined;
  const previous = opts.resume && plan && fingerprint
    ? readCheckpoint(resolve(opts.resume), fingerprint, plan)
    : undefined;
  const { workspace, worktree } = previous ?? prepareWorkspace(opts);
  const checkpoint = checkpointPath && fingerprint ? startCheckpoint({
    path: checkpointPath, workspace, worktree, fingerprint,
    previous, resumedFrom: opts.resume ? resolve(opts.resume) : undefined,
  }) : undefined;
  if (checkpoint && !opts.jsonl) console.log(`检查点 ${checkpoint.path}`);

  if (dryRun && !opts.dryRun) {
    console.warn(
      chalk.yellow(
        "未设置 CURSOR_API_KEY，将以 dry-run 模式运行。设置 API Key 后可调用真实 Agent。",
      ),
    );
  }

  config.workers.maxConcurrent = maxConcurrent;
  config.ui.mode = mode;

  const bus = new EventBus();
  const runOpts = {
    userTask: task,
    config,
    workspace,
    bus,
    dryRun,
    maxConcurrent,
    plan,
    checkpoint,
  };

  if (mode === "tmux" && !opts.jsonl) {
    const summary = await runTmuxMode(runOpts);
    console.log(summary.slice(0, 1000));
    return bus.getOutcome();
  }

  const director = new Director();

  if (opts.jsonl || opts.textOnly || !isInteractiveTTY()) {
    return runHeadless(bus, {
      mode: "pipeline", workspace, worktree, dryRun, backend: config.runtime.backend ?? "cursor",
      checkpoint: checkpoint && { path: checkpoint.path, resumedFrom: checkpoint.resumedFrom },
    }, () => director.run(runOpts), opts.jsonl);
  }

  const { waitUntilExit } = render(
    React.createElement(App, {
      bus,
      taskTitle: task,
      logLines: config.ui.logLines,
    }),
  );

  await Promise.all([director.run(runOpts), waitUntilExit()]);
  return bus.getOutcome();
}

export interface MultitaskRunOptions {
  goal: string;
  config: AppConfig;
  workspace: string;
  maxConcurrent: number;
  maxStreams: number;
  mode: UiMode;
  dryRun: boolean;
  jsonl?: boolean;
  worktree?: boolean;
  isolateStreams?: boolean;
}

export async function executeMultitask(opts: MultitaskRunOptions): Promise<RunOutcome> {
  const { goal, config, maxConcurrent, maxStreams, mode } =
    opts;
  const dryRun = effectiveDryRun(opts.dryRun, config);
  const { workspace, worktree, createStreamWorkspace } = prepareWorkspace(opts);

  if (dryRun && !opts.dryRun) {
    console.warn(
      chalk.yellow("未设置 CURSOR_API_KEY，将以 dry-run 模式运行。"),
    );
  }

  config.workers.maxConcurrent = maxConcurrent;
  config.ui.mode = mode;
  if (!config.multitask) {
    config.multitask = { maxStreams, defaultParallel: maxConcurrent };
  } else {
    config.multitask.maxStreams = maxStreams;
  }

  const bus = new EventBus();
  const coordinator = new MultitaskCoordinator();
  const runOpts = {
    goal,
    config,
    workspace,
    bus,
    dryRun,
    maxConcurrent,
    maxStreams,
    createStreamWorkspace,
  };

  if (mode === "tmux" && !opts.jsonl) {
    const summary = await runMultitaskTmuxMode(runOpts);
    console.log(summary);
    return bus.getOutcome();
  }

  if (opts.jsonl || !isInteractiveTTY()) {
    return runHeadless(bus, {
      mode: "multitask", workspace, worktree, dryRun, backend: config.runtime.backend ?? "cursor",
    }, () => coordinator.run(runOpts), opts.jsonl);
  }

  const { waitUntilExit } = render(
    React.createElement(MultitaskApp, {
      bus,
      goal,
      logLines: config.ui.logLines,
    }),
  );

  await Promise.all([coordinator.run(runOpts), waitUntilExit()]);
  return bus.getOutcome();
}

export function showQuickHelp(): void {
  console.log(chalk.bold("\nagent-team — 多 Agent 并行分屏\n"));
  console.log("  进入交互模式（推荐）：");
  console.log(chalk.cyan("  agent-team"));
  console.log();
  console.log("  或一行命令：");
  console.log(chalk.cyan('  agent-team "给项目加一个登录页"'));
  console.log(chalk.cyan('  agent-team -p "大目标"'));
  console.log();
}

/** 从 [task...] 参数拼成字符串 */
export function joinPrompt(parts: string[]): string {
  return parts.join(" ").trim();
}
