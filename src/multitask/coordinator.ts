import { CursorAgentError } from "@cursor/sdk";
import type { AppConfig } from "../config.js";
import { effectiveDryRun, getApiKey, loadRolePrompt, ROLE_LABELS } from "../config.js";
import type { EventBus } from "../events/bus.js";
import { runWorkerTask } from "../workers/runner.js";
import { promptBackend } from "../workers/backend.js";
import { sleep } from "../lib/sleep.js";
import { requirePositiveInteger } from "../lib/positive-integer.js";
import { resolveMultitaskWorkerMode } from "./concurrency.js";
import type { WorkerTask } from "../boss/task-schema.js";
import { listWorktreeChanges, type IsolatedWorkspace } from "../workspace/git-worktree.js";
import {
  buildDefaultMultitaskPlan,
  COORDINATOR_PANEL_ID,
  parseMultitaskPlan,
  type MultitaskPlan,
  type StreamResult,
} from "./schema.js";

export interface MultitaskOptions {
  goal: string;
  config: AppConfig;
  workspace: string;
  bus: EventBus;
  dryRun?: boolean;
  maxConcurrent?: number;
  maxStreams?: number;
  createStreamWorkspace?: () => IsolatedWorkspace;
}

interface StreamCheckout {
  worktree: IsolatedWorkspace;
  paths?: string[];
}

export class MultitaskCoordinator {
  private results = new Map<string, StreamResult>();

  async run(options: MultitaskOptions): Promise<string> {
    const { goal, config, workspace, bus } = options;
    const dryRun = effectiveDryRun(options.dryRun, config);
    const results = new Map<string, StreamResult>();
    const worktrees = new Map<string, StreamCheckout>();
    this.results = results;
    const apiKey = getApiKey();
    const maxConcurrent = requirePositiveInteger(
      options.maxConcurrent ?? config.workers.maxConcurrent,
      "并发数",
    );
    const maxStreams = requirePositiveInteger(
      options.maxStreams ?? config.multitask?.maxStreams ?? 6,
      "multitask.maxStreams",
    );

    this.initCoordinatorPanel(bus, goal);

    bus.emitEvent({
      type: "coordinator:status",
      message: "分析目标，规划并行工作流...",
    });
    bus.emitEvent({ type: "coordinator:log", line: `Goal: ${goal}` });

    let plan: MultitaskPlan;
    if (dryRun) {
      plan = buildDefaultMultitaskPlan(goal, maxStreams);
      bus.emitEvent({
        type: "coordinator:log",
        line: `[dry-run] 默认并行计划: ${plan.strategy}`,
      });
    } else {
      plan = await this.planWithCoordinator(
        goal,
        config,
        workspace,
        apiKey,
        bus,
        maxStreams,
      );
    }

    const enabledRoles = new Set(config.roles.enabled);
    plan.streams = plan.streams
      .filter((s) => enabledRoles.has(s.role))
      .slice(0, maxStreams);

    bus.emitEvent({
      type: "coordinator:log",
      line: `策略: ${plan.strategy} | ${plan.streams.length} 条并行 stream`,
    });
    bus.emitEvent({
      type: "coordinator:status",
      message: `扇出 ${plan.streams.length} 路并行`,
    });

    for (const stream of plan.streams) {
      bus.emitEvent({
        type: "panel:upsert",
        panel: {
          id: stream.id,
          role: stream.role,
          label: `${stream.title}`,
          status: "waiting",
          lines: [],
          taskId: stream.id,
        },
      });
    }

    const total = plan.streams.length;
    bus.emitEvent({ type: "progress", completed: 0, total });

    bus.emitEvent({
      type: "coordinator:status",
      message:
        maxConcurrent <= 1
          ? "串行启动 stream（SDK 稳定模式）..."
          : "启动 stream...",
    });
    bus.emitEvent({
      type: "coordinator:log",
      line: `模式: worker=${config.runtime.backend === "command" ? "command" : resolveMultitaskWorkerMode(config)}, 并发=${maxConcurrent}, streams=${plan.streams.length}`,
    });

    await this.runAllParallel(plan.streams, {
      config,
      workspace,
      bus,
      apiKey,
      dryRun,
      maxConcurrent,
      results,
      worktrees,
      createStreamWorkspace: options.createStreamWorkspace,
    });

    bus.emitEvent({ type: "progress", completed: total, total });
    bus.emitEvent({
      type: "coordinator:status",
      message: "汇总各 stream 结果...",
    });

    const failed = total === 0 || [...results.values()].some((r) => r.status === "error");
    const report = await this.summarize(
      goal,
      plan,
      config,
      workspace,
      apiKey,
      bus,
      results,
      failed,
      dryRun,
    );
    const checkouts = [...worktrees].map(([id, { worktree, paths }]) => {
      const checkout = `- ${id}: ${worktree.workspace} (${worktree.branch})`;
      if (!paths) return `${checkout} · 无法读取变更`;
      const preview = paths.slice(0, 5).map((path) => JSON.stringify(path)).join(", ");
      const detail = preview ? ` · ${preview}${paths.length > 5 ? ", …" : ""}` : "";
      return `${checkout} · ${paths.length} 个变更文件${detail}`;
    });
    const summary = checkouts.length ? `${report}\n\n## Git worktrees\n${checkouts.join("\n")}` : report;

    bus.emitEvent({
      type: "coordinator:status",
      message: failed ? "失败" : "完成",
    });
    bus.emitEvent({ type: "done", summary, outcome: failed ? "failed" : "succeeded" });
    return summary;
  }

  private initCoordinatorPanel(bus: EventBus, goal: string): void {
    bus.emitEvent({
      type: "panel:upsert",
      panel: {
        id: COORDINATOR_PANEL_ID,
        role: "multitask-coordinator",
        label: "多任务协调员",
        status: "running",
        lines: [`Goal: ${goal.slice(0, 80)}`],
      },
    });
  }

  private async planWithCoordinator(
    goal: string,
    config: AppConfig,
    workspace: string,
    apiKey: string | undefined,
    bus: EventBus,
    maxStreams: number,
  ): Promise<MultitaskPlan> {
    const prompt = `${loadRolePrompt("multitask-coordinator")}

用户 Goal：${goal}

最多拆成 ${maxStreams} 条并行 stream。请输出 JSON 代码块。`;

    try {
      const text = await promptBackend(prompt, { config, workspace, apiKey });

      bus.emitEvent({
        type: "coordinator:log",
        line: "协调员已完成并行规划",
      });

      for (const line of text.split("\n").slice(0, 5)) {
        if (line.trim()) {
          bus.emitEvent({
            type: "panel:append",
            id: COORDINATOR_PANEL_ID,
            line: line.slice(0, 100),
          });
        }
      }

      const plan = parseMultitaskPlan(text);
      if (plan) return plan;

      bus.emitEvent({
        type: "coordinator:log",
        line: "协调员输出无法解析，使用默认并行计划",
      });
      return buildDefaultMultitaskPlan(goal, maxStreams);
    } catch (err) {
      const msg =
        err instanceof CursorAgentError
          ? `协调员启动失败: ${err.message}`
          : `规划失败: ${err instanceof Error ? err.message : String(err)}`;
      bus.emitEvent({ type: "coordinator:log", line: msg });
      return buildDefaultMultitaskPlan(goal, maxStreams);
    }
  }

  private async runAllParallel(
    streams: MultitaskPlan["streams"],
    ctx: {
      config: AppConfig;
      workspace: string;
      bus: EventBus;
      apiKey?: string;
      dryRun?: boolean;
      maxConcurrent: number;
      results: Map<string, StreamResult>;
      worktrees: Map<string, StreamCheckout>;
      createStreamWorkspace?: () => IsolatedWorkspace;
    },
  ): Promise<void> {
    const { maxConcurrent, config } = ctx;
    const queue = [...streams];
    const running: Promise<void>[] = [];
    let completed = 0;
    const total = streams.length;
    const useCursor = config.runtime.backend !== "command";
    const staggerMs = ctx.dryRun ? 0 : (config.multitask?.staggerMs ?? (useCursor ? 2000 : 0));
    const cooldownMs = config.multitask?.cooldownMs ?? (useCursor ? 3000 : 0);
    const maxRetries = config.multitask?.maxRetries ?? 1;
    const workerMode = resolveMultitaskWorkerMode(config);
    let nextLaunch = Promise.resolve();
    let lastLaunchAt = 0;

    const waitStagger = () => {
      if (staggerMs <= 0) return;
      nextLaunch = nextLaunch.then(async () => {
        const waitFor = lastLaunchAt + staggerMs - Date.now();
        if (waitFor > 0) await sleep(waitFor);
        lastLaunchAt = Date.now();
      });
      return nextLaunch;
    };

    const runOne = async (stream: MultitaskPlan["streams"][0]) => {
      await waitStagger();

      const workerTask: WorkerTask = {
        id: stream.id,
        role: stream.role,
        prompt: stream.prompt,
        dependsOn: [],
      };

      ctx.bus.emitEvent({
        type: "coordinator:log",
        line: `→ 启动 ${stream.id} (${ROLE_LABELS[stream.role]})`,
      });

      let result;
      try {
        const worktree = ctx.createStreamWorkspace?.();
        if (worktree) {
          ctx.worktrees.set(stream.id, { worktree });
          ctx.bus.emitEvent({ type: "stream:workspace", id: stream.id, worktree });
          ctx.bus.emitEvent({
            type: "panel:append", id: stream.id, line: `Git worktree ${worktree.workspace}`,
          });
        }
        result = await runWorkerTask(workerTask, {
          config: ctx.config,
          workspace: worktree?.workspace ?? ctx.workspace,
          bus: ctx.bus,
          apiKey: ctx.apiKey,
          dryRun: ctx.dryRun,
          priorResults: new Map(),
          workerMode,
          maxRetries,
          cooldownMs,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : String(err);
        ctx.bus.emitEvent({
          type: "panel:status",
          id: stream.id,
          status: "error",
        });
        ctx.bus.emitEvent({
          type: "panel:append",
          id: stream.id,
          line: `[错误] ${msg}`,
        });
        result = {
          taskId: stream.id,
          role: stream.role,
          status: "error" as const,
          output: msg,
        };
      }

      const checkout = ctx.worktrees.get(stream.id);
      if (checkout) {
        try {
          checkout.paths = listWorktreeChanges(checkout.worktree);
          ctx.bus.emitEvent({ type: "stream:changes", id: stream.id, paths: checkout.paths });
        } catch {
          ctx.bus.emitEvent({ type: "panel:append", id: stream.id, line: "无法读取 Git worktree 变更" });
        }
      }

      if (cooldownMs > 0 && !ctx.dryRun) {
        ctx.bus.emitEvent({
          type: "coordinator:log",
          line: `冷却 ${cooldownMs}ms 后启动下一路...`,
        });
        await sleep(cooldownMs);
      }

      ctx.results.set(stream.id, {
        streamId: stream.id,
        title: stream.title,
        role: stream.role,
        status: result.status,
        output: result.output,
      });

      completed++;
      ctx.bus.emitEvent({ type: "progress", completed, total });
      ctx.bus.emitEvent({
        type: "coordinator:log",
        line: `✓ ${stream.id} ${result.status === "finished" ? "完成" : "失败"}`,
      });
    };

    while (queue.length > 0 || running.length > 0) {
      while (queue.length > 0 && running.length < maxConcurrent) {
        const stream = queue.shift()!;
        const p = runOne(stream).finally(() => {
          const idx = running.indexOf(p);
          if (idx >= 0) running.splice(idx, 1);
        });
        running.push(p);
      }
      if (running.length > 0) await Promise.race(running);
    }
    await Promise.all(running);
  }

  private async summarize(
    goal: string,
    plan: MultitaskPlan,
    config: AppConfig,
    workspace: string,
    apiKey: string | undefined,
    bus: EventBus,
    results: Map<string, StreamResult>,
    failed: boolean,
    dryRun?: boolean,
  ): Promise<string> {
    const parts = [...results.entries()]
      .map(
        ([id, r]) =>
          `### ${id} (${r.title} / ${ROLE_LABELS[r.role]}) — ${r.status}\n${r.output.slice(0, 500)}`,
      )
      .join("\n\n");

    bus.emitEvent({
      type: "panel:append",
      id: COORDINATOR_PANEL_ID,
      line: "正在汇总...",
    });

    if (failed) {
      bus.emitEvent({ type: "panel:status", id: COORDINATOR_PANEL_ID, status: "error" });
      return `## Multitask 失败\n\n${parts || "没有可执行的 stream，请检查已启用角色。"}`;
    }

    if (dryRun) {
      const summary = `## Multitask 完成（dry-run）\n\nGoal: ${goal}\n策略: ${plan.strategy}\n\n各 stream 产出:\n${parts}`;
      bus.emitEvent({
        type: "coordinator:log",
        line: summary.split("\n")[0] ?? "",
      });
      bus.emitEvent({
        type: "panel:status",
        id: COORDINATOR_PANEL_ID,
        status: "done",
      });
      return summary;
    }

    const summarizePrompt = `${loadRolePrompt("multitask-coordinator")}

用户 Goal：${goal}
并行策略：${plan.strategy}

所有 stream 已完成：

${parts}

请用中文输出最终汇总报告（不需要 JSON）。`;

    try {
      const summary = await promptBackend(summarizePrompt, { config, workspace, apiKey });
      bus.emitEvent({
        type: "coordinator:log",
        line: "协调员已输出最终汇总",
      });
      bus.emitEvent({
        type: "panel:status",
        id: COORDINATOR_PANEL_ID,
        status: "done",
      });
      return summary;
    } catch {
      bus.emitEvent({
        type: "panel:status",
        id: COORDINATOR_PANEL_ID,
        status: "done",
      });
      return `## Multitask 完成\n\nGoal: ${goal}\n\n${parts}`;
    }
  }

  getResults(): Map<string, StreamResult> {
    return this.results;
  }
}
