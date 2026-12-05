import { z } from "zod";
import { ROLE_LABELS, type RoleId } from "../config.js";

export interface WorkerTask {
  id: string;
  role: RoleId;
  prompt: string;
  dependsOn: string[];
}

export interface TaskPlan {
  tasks: WorkerTask[];
  summary: string;
}

const TASK_JSON_RE = /```(?:json)?\s*([\s\S]*?)```/;
const nonEmptyText = z.string().trim().min(1);
export const taskPlanSchema = z.object({
  tasks: z.array(z.object({
    id: nonEmptyText,
    role: z.custom<RoleId>(
      (role) => typeof role === "string" && Object.hasOwn(ROLE_LABELS, role),
    ),
    prompt: z.string().refine((prompt) => prompt.trim().length > 0),
    dependsOn: z.array(nonEmptyText).nullish().transform((value) => value ?? []),
  })).min(1),
  summary: z.string().nullish().transform((value) => value ?? ""),
});

export function parseTaskPlan(text: string): TaskPlan | null {
  const match = text.match(TASK_JSON_RE);
  const jsonStr = match?.[1]?.trim() ?? text.trim();

  try {
    const parsed = taskPlanSchema.safeParse(JSON.parse(jsonStr));
    if (!parsed.success) return null;
    topologicalBatches(parsed.data.tasks);
    return parsed.data;
  } catch {
    return null;
  }
}

export function topologicalBatches(tasks: WorkerTask[]): WorkerTask[][] {
  const remaining = new Map(tasks.map((t) => [t.id, t]));
  if (remaining.size !== tasks.length) {
    throw new Error("任务 ID 重复，无法调度");
  }
  for (const task of tasks) {
    for (const dep of task.dependsOn) {
      if (!remaining.has(dep)) {
        throw new Error(`任务 ${task.id} 依赖未定义的任务 ${dep}`);
      }
    }
  }
  const completed = new Set<string>();
  const batches: WorkerTask[][] = [];

  while (remaining.size > 0) {
    const batch: WorkerTask[] = [];
    for (const [id, task] of remaining) {
      const ready = task.dependsOn.every((dep) => completed.has(dep));
      if (ready) batch.push(task);
    }
    if (batch.length === 0) {
      throw new Error("任务依赖存在循环，无法调度");
    }
    for (const task of batch) {
      remaining.delete(task.id);
      completed.add(task.id);
    }
    batches.push(batch);
  }
  return batches;
}

export function enabledTaskBatches(
  tasks: WorkerTask[],
  enabledRoles: ReadonlySet<RoleId>,
): WorkerTask[][] {
  const bypassed = new Map<string, string[]>();
  return topologicalBatches(tasks)
    .map((batch) => batch.flatMap((task) => {
      const dependsOn = [...new Set(
        task.dependsOn.flatMap((id) => bypassed.get(id) ?? [id]),
      )];
      if (!enabledRoles.has(task.role)) {
        bypassed.set(task.id, dependsOn);
        return [];
      }
      return [{ ...task, dependsOn }];
    }))
    .filter((batch) => batch.length > 0);
}

export function buildDefaultPlan(userTask: string): TaskPlan {
  const needsUi = /页面|UI|前端|组件|界面|登录页|dashboard/i.test(userTask);
  const tasks: WorkerTask[] = [
    {
      id: "task-architect",
      role: "architect",
      prompt: `用户需求：${userTask}\n\n请分析需求并输出技术方案和实现计划。`,
      dependsOn: [],
    },
  ];

  if (needsUi) {
    tasks.push({
      id: "task-ui",
      role: "ui-designer",
      prompt: `用户需求：${userTask}\n\n请输出 UI 组件规范和视觉规范。`,
      dependsOn: [],
    });
  }

  tasks.push({
    id: "task-dev",
    role: "developer",
    prompt: `用户需求：${userTask}\n\n请参考架构师和 UI 设计师的产出实现代码。`,
    dependsOn: needsUi
      ? ["task-architect", "task-ui"]
      : ["task-architect"],
  });

  tasks.push(
    {
      id: "task-qa",
      role: "qa",
      prompt: `用户需求：${userTask}\n\n请为已实现的功能编写并运行测试。`,
      dependsOn: ["task-dev"],
    },
    {
      id: "task-review",
      role: "reviewer",
      prompt: `用户需求：${userTask}\n\n请审查代码质量和安全性，输出审查报告。`,
      dependsOn: ["task-dev"],
    },
  );

  return {
    tasks,
    summary: "默认流水线：架构 → 开发 → 测试+审查",
  };
}

export interface TaskResult {
  taskId: string;
  role: RoleId;
  status: "finished" | "error" | "blocked";
  output: string;
}

export function buildContextPrompt(
  task: WorkerTask,
  priorResults: Map<string, TaskResult>,
): string {
  const deps = task.dependsOn
    .map((id) => {
      const r = priorResults.get(id);
      if (!r) return null;
      return `### ${id} (${r.role})\n${r.output}`;
    })
    .filter(Boolean)
    .join("\n\n");

  if (!deps) return task.prompt;
  return `${task.prompt}\n\n## 前置任务产出\n\n${deps}`;
}
