import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { z } from "zod";
import type { AppConfig } from "../config.js";
import { taskPlanSchema, topologicalBatches } from "../boss/task-schema.js";
import { validateUserTask } from "../validation/task-validator.js";

const workflowSchema = taskPlanSchema.extend({
  version: z.literal(1),
  goal: z.string().trim(),
  tasks: z.array(taskPlanSchema.shape.tasks.element.strict()).min(1),
}).strict();

export type Workflow = z.infer<typeof workflowSchema>;

export function loadWorkflow(path: string, config: AppConfig): Workflow {
  try {
    const data: unknown = parse(readFileSync(path, "utf-8"));
    const parsed = workflowSchema.safeParse(data);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) =>
        `${issue.path.join(".") || "workflow"}: ${issue.message}`,
      );
      throw new Error(issues.join("\n"));
    }

    const workflow = parsed.data;
    const validation = validateUserTask(workflow.goal);
    if (!validation.ok) throw new Error(`goal 无效 (${validation.reason})`);

    topologicalBatches(workflow.tasks);
    const enabledRoles = new Set(config.roles.enabled);
    const disabled = workflow.tasks.filter((task) => !enabledRoles.has(task.role));
    if (disabled.length > 0) {
      const blocked = disabled.map((task) => `${task.id} (${task.role})`).join(", ");
      throw new Error(`工作流使用了未启用的角色: ${blocked}`);
    }
    return workflow;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`无法加载工作流 ${path}\n${message}`);
  }
}
