import chalk from "chalk";
import { render } from "ink";
import React from "react";
import type { AppConfig, UiMode } from "../config.js";
import { getApiKey } from "../config.js";
import { EventBus, type RunOutcome } from "../events/bus.js";
import { Director } from "../boss/director.js";
import { MultitaskCoordinator } from "../multitask/coordinator.js";
import { App } from "../ui/App.js";
import { MultitaskApp } from "../ui/MultitaskApp.js";
import { runTmuxMode, runMultitaskTmuxMode } from "../tmux/launcher.js";
import { attachTextMode, isInteractiveTTY } from "../ui/text-mode.js";

export interface RunOptions {
  task: string;
  config: AppConfig;
  workspace: string;
  maxConcurrent: number;
  mode: UiMode;
  dryRun: boolean;
}

export async function executeRun(opts: RunOptions): Promise<RunOutcome> {
  const { task, config, workspace, maxConcurrent, mode, dryRun } = opts;

  if (!getApiKey() && !dryRun) {
    console.warn(
      chalk.yellow(
        "未设置 CURSOR_API_KEY，将以 dry-run 模式运行。设置 API Key 后可调用真实 Agent。",
      ),
    );
  }

  config.workers.maxConcurrent = maxConcurrent;
  config.ui.mode = mode;

  const bus = new EventBus();

  if (mode === "tmux") {
    const summary = await runTmuxMode({
      userTask: task,
      config,
      workspace,
      bus,
      dryRun,
      maxConcurrent,
    });
    console.log(summary.slice(0, 1000));
    return bus.getOutcome();
  }

  const director = new Director();

  if (!isInteractiveTTY()) {
    const detach = attachTextMode(bus);
    try {
      await director.run({
        userTask: task,
        config,
        workspace,
        bus,
        dryRun,
        maxConcurrent,
      });
    } finally {
      detach();
    }
    return bus.getOutcome();
  }

  const { waitUntilExit } = render(
    React.createElement(App, {
      bus,
      taskTitle: task,
      logLines: config.ui.logLines,
    }),
  );

  await Promise.all([
    director.run({
      userTask: task,
      config,
      workspace,
      bus,
      dryRun,
      maxConcurrent,
    }),
    waitUntilExit(),
  ]);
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
}

export async function executeMultitask(opts: MultitaskRunOptions): Promise<RunOutcome> {
  const { goal, config, workspace, maxConcurrent, maxStreams, mode, dryRun } =
    opts;

  if (!getApiKey() && !dryRun) {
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
  };

  if (mode === "tmux") {
    const summary = await runMultitaskTmuxMode({
      goal,
      config,
      workspace,
      bus,
      dryRun,
      maxConcurrent,
      maxStreams,
    });
    console.log(summary.slice(0, 1000));
    return bus.getOutcome();
  }

  if (!isInteractiveTTY()) {
    const detach = attachTextMode(bus, "multitask");
    try {
      await coordinator.run(runOpts);
    } finally {
      detach();
    }
    return bus.getOutcome();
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
