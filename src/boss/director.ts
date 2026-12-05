import { Agent, CursorAgentError } from "@cursor/sdk";
import type { AppConfig } from "../config.js";
import { getApiKey, loadRolePrompt, ROLE_LABELS } from "../config.js";
import type { EventBus } from "../events/bus.js";
import { runWorkerViaSdk } from "../workers/runner.js";
import { validateUserTask } from "../validation/task-validator.js";
import { requirePositiveInteger } from "../lib/positive-integer.js";
import type { CheckpointSession } from "../workflows/checkpoint.js";
import {
  buildDefaultPlan,
  enabledTaskBatches,
  parseTaskPlan,
  type TaskPlan,
  type TaskResult,
  type WorkerTask,
} from "./task-schema.js";

export interface DirectorOptions {
  userTask: string;
  config: AppConfig;
  workspace: string;
  bus: EventBus;
  dryRun?: boolean;
  maxConcurrent?: number;
  plan?: TaskPlan;
  checkpoint?: CheckpointSession;
}

export class Director {
  private results = new Map<string, TaskResult>();

  constructor(private readonly runWorker = runWorkerViaSdk) {}

  async run(options: DirectorOptions): Promise<string> {
    const { userTask, config, workspace, bus, dryRun, checkpoint } = options;
    const results = new Map<string, TaskResult>();
    this.results = results;
    const validation = validateUserTask(userTask);
    if (!validation.ok) {
      const msg = `任务无效（${validation.reason}），已拒绝派发`;
      bus.emitEvent({ type: "boss:status", message: msg });
      bus.emitEvent({ type: "boss:log", line: msg });
      bus.emitEvent({ type: "done", summary: msg, outcome: "failed" });
      return msg;
    }

    const apiKey = getApiKey();
    const maxConcurrent = requirePositiveInteger(
      options.maxConcurrent ?? config.workers.maxConcurrent,
      "workers.maxConcurrent",
    );

    bus.emitEvent({ type: "boss:status", message: "分析任务中..." });
    bus.emitEvent({ type: "boss:log", line: `收到任务: ${userTask}` });

    let plan: TaskPlan;
    if (options.plan) {
      plan = options.plan;
      bus.emitEvent({ type: "boss:log", line: "使用工作流文件中的任务计划" });
    } else if (dryRun || !apiKey) {
      plan = buildDefaultPlan(userTask);
      bus.emitEvent({
        type: "boss:log",
        line: `[dry-run] 使用默认任务计划: ${plan.summary}`,
      });
    } else {
      plan = await this.planWithBoss(userTask, config, workspace, apiKey, bus);
    }

    const enabledRoles = new Set(config.roles.enabled);
    const enabledTasks = plan.tasks.filter((task) => enabledRoles.has(task.role));
    const batches = enabledTaskBatches(plan.tasks, enabledRoles);

    bus.emitEvent({
      type: "boss:log",
      line: `计划 ${enabledTasks.length} 个子任务: ${plan.summary}`,
    });

    for (const task of enabledTasks) {
      bus.emitEvent({
        type: "panel:upsert",
        panel: {
          id: task.id,
          role: task.role,
          label: ROLE_LABELS[task.role],
          status: "waiting",
          lines: [],
          taskId: task.id,
        },
      });
    }

    let completed = 0;
    const total = enabledTasks.length;

    for (const result of checkpoint?.completed ?? []) {
      results.set(result.taskId, result);
      completed++;
      bus.emitEvent({ type: "panel:status", id: result.taskId, status: "done" });
      bus.emitEvent({ type: "boss:log", line: `从检查点恢复任务 ${result.taskId}` });
    }

    bus.emitEvent({ type: "progress", completed, total });
    bus.emitEvent({ type: "boss:status", message: "派发工人中..." });

    for (const batch of batches) {
      const pending = batch.filter((task) => !results.has(task.id));
      if (!pending.length) continue;
      bus.emitEvent({
        type: "boss:log",
        line: `并行执行 ${pending.length} 个任务: ${pending.map((t) => t.id).join(", ")}`,
      });

      await this.runBatch(pending, {
        config,
        workspace,
        bus,
        apiKey,
        dryRun,
        maxConcurrent,
        results,
        onSettled: (task) => {
          const result = results.get(task.id);
          if (result) checkpoint?.record(result);
          completed++;
          bus.emitEvent({ type: "progress", completed, total });
        },
      });
    }

    bus.emitEvent({ type: "boss:status", message: "汇总结果中..." });
    const failed = total === 0 || [...results.values()].some((r) => r.status !== "finished");
    const summary = await this.summarize(
      userTask,
      config,
      workspace,
      apiKey,
      bus,
      results,
      failed,
      dryRun,
    );

    const outcome = failed ? "failed" : "succeeded";
    checkpoint?.finish(outcome);
    bus.emitEvent({ type: "boss:status", message: failed ? "失败" : "完成" });
    bus.emitEvent({ type: "done", summary, outcome });
    return summary;
  }

  private async planWithBoss(
    userTask: string,
    config: AppConfig,
    workspace: string,
    apiKey: string,
    bus: EventBus,
  ): Promise<TaskPlan> {
    const bossPrompt = loadRolePrompt("boss");
    const planningPrompt = `${bossPrompt}

用户任务：${userTask}

请输出任务计划的 JSON 代码块。`;

    try {
      const result = await Agent.prompt(planningPrompt, {
        apiKey,
        model: { id: config.workers.defaultModel },
        local: {
          cwd: workspace,
          settingSources: config.runtime.settingSources as never[],
        },
      });

      const text =
        typeof result.result === "string"
          ? result.result
          : JSON.stringify(result.result);

      bus.emitEvent({ type: "boss:log", line: "Boss 已完成任务拆分" });

      const plan = parseTaskPlan(text);
      if (plan) return plan;

      bus.emitEvent({
        type: "boss:log",
        line: "Boss 输出无法解析，使用默认计划",
      });
      return buildDefaultPlan(userTask);
    } catch (err) {
      const msg =
        err instanceof CursorAgentError
          ? `Boss 启动失败: ${err.message}`
          : `Boss 规划失败: ${err instanceof Error ? err.message : String(err)}`;
      bus.emitEvent({ type: "boss:log", line: msg });
      return buildDefaultPlan(userTask);
    }
  }

  private async runBatch(
    batch: WorkerTask[],
    ctx: {
      config: AppConfig;
      workspace: string;
      bus: EventBus;
      apiKey?: string;
      dryRun?: boolean;
      maxConcurrent: number;
      results: Map<string, TaskResult>;
      onSettled: (task: WorkerTask) => void;
    },
  ): Promise<void> {
    const { maxConcurrent } = ctx;
    const queue = [...batch];
    const running: Promise<void>[] = [];

    const runOne = async (task: WorkerTask): Promise<void> => {
      const unavailable = task.dependsOn.filter((id) => ctx.results.get(id)?.status !== "finished");
      if (unavailable.length > 0) {
        const output = `前置任务未成功: ${unavailable.join(", ")}`;
        ctx.results.set(task.id, { taskId: task.id, role: task.role, status: "blocked", output });
        ctx.bus.emitEvent({ type: "panel:status", id: task.id, status: "blocked" });
        ctx.bus.emitEvent({ type: "panel:append", id: task.id, line: output });
        return;
      }
      let result;
      try {
        result = await this.runWorker(task, {
          config: ctx.config,
          workspace: ctx.workspace,
          bus: ctx.bus,
          apiKey: ctx.apiKey,
          dryRun: ctx.dryRun,
          priorResults: ctx.results,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        ctx.bus.emitEvent({
          type: "panel:status",
          id: task.id,
          status: "error",
        });
        ctx.bus.emitEvent({
          type: "panel:append",
          id: task.id,
          line: `[错误] ${msg}`,
        });
        result = {
          taskId: task.id,
          role: task.role,
          status: "error" as const,
          output: msg,
        };
      }
      ctx.results.set(task.id, result);
    };

    while (queue.length > 0 || running.length > 0) {
      while (queue.length > 0 && running.length < maxConcurrent) {
        const task = queue.shift()!;
        const p = runOne(task).then(() => ctx.onSettled(task)).finally(() => {
          const idx = running.indexOf(p);
          if (idx >= 0) running.splice(idx, 1);
        });
        running.push(p);
      }
      if (running.length > 0) {
        try {
          await Promise.race(running);
        } catch (error) {
          await Promise.allSettled(running);
          throw error;
        }
      }
    }
  }

  private async summarize(
    userTask: string,
    config: AppConfig,
    workspace: string,
    apiKey: string | undefined,
    bus: EventBus,
    results: Map<string, TaskResult>,
    failed: boolean,
    dryRun?: boolean,
  ): Promise<string> {
    const parts = [...results.entries()]
      .map(
        ([id, r]) =>
          `### ${id} (${ROLE_LABELS[r.role]}) — ${r.status}\n${r.output.slice(0, 500)}`,
      )
      .join("\n\n");

    if (failed) {
      return `## 任务失败\n\n${parts || "没有可执行的子任务，请检查已启用角色。"}`;
    }

    if (dryRun || !apiKey) {
      const summary = `## 任务完成（dry-run）\n\n用户需求: ${userTask}\n\n各角色产出:\n${parts}`;
      bus.emitEvent({ type: "boss:log", line: summary.split("\n")[0] ?? "" });
      return summary;
    }

    const summarizePrompt = `${loadRolePrompt("boss")}

用户原始任务：${userTask}

所有工人已完成，以下是各角色产出：

${parts}

请用中文输出最终总结（不需要 JSON）。`;

    try {
      const result = await Agent.prompt(summarizePrompt, {
        apiKey,
        model: { id: config.workers.defaultModel },
        local: {
          cwd: workspace,
          settingSources: config.runtime.settingSources as never[],
        },
      });
      const summary =
        typeof result.result === "string"
          ? result.result
          : JSON.stringify(result.result);
      bus.emitEvent({ type: "boss:log", line: "Boss 已输出最终总结" });
      return summary;
    } catch {
      return `## 任务完成\n\n${parts}`;
    }
  }

  getResults(): Map<string, TaskResult> {
    return this.results;
  }
}
