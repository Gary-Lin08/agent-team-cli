import { Agent, CursorAgentError } from "@cursor/sdk";
import type { AppConfig } from "../config.js";
import { getApiKey, loadRolePrompt, ROLE_LABELS } from "../config.js";
import type { EventBus } from "../events/bus.js";
import { runWorkerViaSdk } from "../workers/runner.js";
import { validateUserTask } from "../validation/task-validator.js";
import { requirePositiveInteger } from "../lib/positive-integer.js";
import {
  buildDefaultPlan,
  parseTaskPlan,
  topologicalBatches,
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
}

export class Director {
  private results = new Map<string, TaskResult>();

  async run(options: DirectorOptions): Promise<string> {
    const { userTask, config, workspace, bus, dryRun } = options;
    const validation = validateUserTask(userTask);
    if (!validation.ok) {
      const msg = `任务无效（${validation.reason}），已拒绝派发`;
      bus.emitEvent({ type: "boss:status", message: msg });
      bus.emitEvent({ type: "boss:log", line: msg });
      bus.emitEvent({ type: "done", summary: msg });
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
    if (dryRun || !apiKey) {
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
    const batches = topologicalBatches(plan.tasks)
      .map((batch) => batch.filter((task) => enabledRoles.has(task.role)))
      .filter((batch) => batch.length > 0);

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

    bus.emitEvent({ type: "progress", completed, total });
    bus.emitEvent({ type: "boss:status", message: "派发工人中..." });

    for (const batch of batches) {
      bus.emitEvent({
        type: "boss:log",
        line: `并行执行 ${batch.length} 个任务: ${batch.map((t) => t.id).join(", ")}`,
      });

      await this.runBatch(batch, {
        config,
        workspace,
        bus,
        apiKey,
        dryRun,
        maxConcurrent,
      });

      for (const task of batch) {
        completed++;
        bus.emitEvent({ type: "progress", completed, total });
      }
    }

    bus.emitEvent({ type: "boss:status", message: "汇总结果中..." });
    const summary = await this.summarize(
      userTask,
      config,
      workspace,
      apiKey,
      bus,
      dryRun,
    );

    bus.emitEvent({ type: "done", summary });
    bus.emitEvent({ type: "boss:status", message: "完成" });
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
    },
  ): Promise<void> {
    const { maxConcurrent } = ctx;
    const queue = [...batch];
    const running: Promise<void>[] = [];

    const runOne = async (task: WorkerTask): Promise<void> => {
      let result;
      try {
        result = await runWorkerViaSdk(task, {
          config: ctx.config,
          workspace: ctx.workspace,
          bus: ctx.bus,
          apiKey: ctx.apiKey,
          dryRun: ctx.dryRun,
          priorResults: this.results,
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
      this.results.set(task.id, result);
    };

    while (queue.length > 0 || running.length > 0) {
      while (queue.length > 0 && running.length < maxConcurrent) {
        const task = queue.shift()!;
        const p = runOne(task).finally(() => {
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
    userTask: string,
    config: AppConfig,
    workspace: string,
    apiKey: string | undefined,
    bus: EventBus,
    dryRun?: boolean,
  ): Promise<string> {
    const parts = [...this.results.entries()]
      .map(
        ([id, r]) =>
          `### ${id} (${ROLE_LABELS[r.role]}) — ${r.status}\n${r.output.slice(0, 500)}`,
      )
      .join("\n\n");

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
