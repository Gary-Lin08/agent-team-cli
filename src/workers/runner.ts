import { Agent, CursorAgentError } from "@cursor/sdk";
import type { AppConfig, RoleId } from "../config.js";
import { ROLE_LABELS, loadRolePrompt } from "../config.js";
import type { EventBus } from "../events/bus.js";
import { sleep } from "../lib/sleep.js";
import {
  buildContextPrompt,
  type TaskResult,
  type WorkerTask,
} from "../boss/task-schema.js";

type WorkerResult = TaskResult & { status: "finished" | "error" };

export interface RunnerOptions {
  config: AppConfig;
  workspace: string;
  bus: EventBus;
  apiKey?: string;
  dryRun?: boolean;
  priorResults: Map<string, TaskResult>;
  /** Multitask 推荐 prompt 模式，避免多 Agent.create 崩溃 */
  workerMode?: "prompt" | "agent";
  maxRetries?: number;
  cooldownMs?: number;
}

export async function runWorkerViaSdk(
  task: WorkerTask,
  options: RunnerOptions,
): Promise<WorkerResult> {
  const {
    config,
    workspace,
    bus,
    apiKey,
    dryRun,
    priorResults,
    workerMode = "agent",
    maxRetries = 0,
    cooldownMs = 0,
  } = options;
  const panelId = task.id;

  bus.emitEvent({ type: "panel:status", id: panelId, status: "running" });
  bus.emitEvent({
    type: "panel:append",
    id: panelId,
    line: `开始: ${task.prompt.slice(0, 80)}...`,
  });

  const fullPrompt = buildContextPrompt(task, priorResults);
  const rolePrompt = loadRolePrompt(task.role);
  const message = `${rolePrompt}\n\n---\n\n${fullPrompt}`;

  if (dryRun || !apiKey) {
    return simulateWorker(task, bus, panelId);
  }

  const attempts = maxRetries + 1;
  let lastResult: WorkerResult | undefined;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (attempt > 1) {
      bus.emitEvent({
        type: "panel:append",
        id: panelId,
        line: `[重试 ${attempt}/${attempts}]`,
      });
      if (cooldownMs > 0) {
        await sleep(cooldownMs);
      }
    }

    lastResult =
      workerMode === "prompt"
        ? await runWorkerViaPrompt(task, message, { config, workspace, apiKey, bus, panelId })
        : await runWorkerViaAgent(task, message, { config, workspace, apiKey, bus, panelId });

    if (lastResult.status === "finished") {
      return lastResult;
    }
  }

  return lastResult!;
}

async function runWorkerViaPrompt(
  task: WorkerTask,
  message: string,
  ctx: {
    config: AppConfig;
    workspace: string;
    apiKey: string;
    bus: EventBus;
    panelId: string;
  },
): Promise<WorkerResult> {
  const { task: workerTask, config, workspace, apiKey, bus, panelId } = {
    task,
    ...ctx,
  };

  try {
    const result = await Agent.prompt(message, {
      apiKey,
      model: { id: config.workers.defaultModel },
      local: {
        cwd: workspace,
        settingSources: config.runtime.settingSources as never[],
      },
    });

    const output =
      typeof result.result === "string"
        ? result.result
        : JSON.stringify(result.result ?? "");

    for (const line of output.split("\n")) {
      if (line.trim()) {
        bus.emitEvent({ type: "panel:append", id: panelId, line });
      }
    }

    if (result.status === "error") {
      bus.emitEvent({ type: "panel:status", id: panelId, status: "error" });
      return {
        taskId: workerTask.id,
        role: workerTask.role,
        status: "error",
        output,
      };
    }

    bus.emitEvent({ type: "panel:status", id: panelId, status: "done" });
    bus.emitEvent({ type: "panel:append", id: panelId, line: "[完成]" });
    return {
      taskId: workerTask.id,
      role: workerTask.role,
      status: "finished",
      output,
    };
  } catch (err) {
    const msg =
      err instanceof CursorAgentError
        ? `启动失败: ${err.message}`
        : err instanceof Error
          ? err.message
          : String(err);
    bus.emitEvent({ type: "panel:status", id: panelId, status: "error" });
    bus.emitEvent({ type: "panel:append", id: panelId, line: `[错误] ${msg}` });
    return {
      taskId: workerTask.id,
      role: workerTask.role,
      status: "error",
      output: msg,
    };
  }
}

async function runWorkerViaAgent(
  task: WorkerTask,
  message: string,
  ctx: {
    config: AppConfig;
    workspace: string;
    apiKey: string;
    bus: EventBus;
    panelId: string;
  },
): Promise<WorkerResult> {
  const { config, workspace, apiKey, bus, panelId } = ctx;

  try {
    await using agent = await Agent.create({
      apiKey,
      name: `${ROLE_LABELS[task.role]}-${task.id}`,
      model: { id: config.workers.defaultModel },
      local: {
        cwd: workspace,
        settingSources: config.runtime.settingSources as never[],
      },
    });

    const run = await agent.send(message);

    for await (const event of run.stream()) {
      if (event.type === "assistant") {
        for (const block of event.message.content) {
          if (block.type === "text" && block.text.trim()) {
            for (const line of block.text.split("\n")) {
              if (line.trim()) {
                bus.emitEvent({ type: "panel:append", id: panelId, line });
              }
            }
          }
        }
      }
    }

    const result = await run.wait();
    const output =
      typeof result.result === "string"
        ? result.result
        : JSON.stringify(result.result ?? "");

    if (result.status === "error") {
      bus.emitEvent({ type: "panel:status", id: panelId, status: "error" });
      bus.emitEvent({
        type: "panel:append",
        id: panelId,
        line: `[错误] 运行失败: ${result.id}`,
      });
      return { taskId: task.id, role: task.role, status: "error", output };
    }

    bus.emitEvent({ type: "panel:status", id: panelId, status: "done" });
    bus.emitEvent({ type: "panel:append", id: panelId, line: "[完成]" });
    return { taskId: task.id, role: task.role, status: "finished", output };
  } catch (err) {
    const msg =
      err instanceof CursorAgentError
        ? `启动失败: ${err.message}`
        : err instanceof Error
          ? err.message
          : String(err);
    bus.emitEvent({ type: "panel:status", id: panelId, status: "error" });
    bus.emitEvent({ type: "panel:append", id: panelId, line: `[错误] ${msg}` });
    return { taskId: task.id, role: task.role, status: "error", output: msg };
  }
}

async function simulateWorker(
  task: WorkerTask,
  bus: EventBus,
  panelId: string,
): Promise<WorkerResult> {
  const lines = [
    `[模拟] ${ROLE_LABELS[task.role]} 正在处理...`,
    `任务 ID: ${task.id}`,
    `[模拟] 完成`,
  ];
  for (const line of lines) {
    bus.emitEvent({ type: "panel:append", id: panelId, line });
    await new Promise((r) => setTimeout(r, 200));
  }
  bus.emitEvent({ type: "panel:status", id: panelId, status: "done" });
  return {
    taskId: task.id,
    role: task.role,
    status: "finished",
    output: `[dry-run] ${task.role} 模拟完成`,
  };
}
