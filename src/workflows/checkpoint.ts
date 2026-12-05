import { createHash, randomUUID } from "node:crypto";
import { linkSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { taskPlanSchema, type TaskPlan, type TaskResult } from "../boss/task-schema.js";
import type { AppConfig } from "../config.js";
import type { RunOutcome } from "../events/bus.js";
import { gitAt, type IsolatedWorkspace } from "../workspace/git-worktree.js";

const checkpointSchema = z.object({
  version: z.literal(1),
  fingerprint: z.string(),
  pid: z.number().int().positive(),
  state: z.enum(["running", "succeeded", "failed"]),
  workspace: z.string(),
  identity: z.string(),
  resumedFrom: z.string().optional(),
  git: z.object({
    commit: z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/),
    ref: z.string().min(1),
  }).optional(),
  worktree: z.object({
    root: z.string(), workspace: z.string(), branch: z.string(), baseCommit: z.string(),
  }).optional(),
  completed: z.array(z.object({
    taskId: z.string(),
    role: taskPlanSchema.shape.tasks.element.shape.role,
    status: z.literal("finished"),
    output: z.string(),
  })),
});

type Snapshot = z.infer<typeof checkpointSchema>;

export interface CheckpointSession {
  path: string;
  resumedFrom?: string;
  completed: readonly TaskResult[];
  record(result: TaskResult): void;
  finish(outcome: RunOutcome): void;
}

export function checkpointFingerprint(plan: TaskPlan, config: AppConfig, dryRun: boolean): string {
  return createHash("sha256").update(JSON.stringify({
    plan,
    roles: config.roles.enabled,
    model: config.workers.defaultModel,
    runtime: config.runtime,
    dryRun,
  })).digest("hex");
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

function workspaceIdentity(path: string): string {
  const stats = statSync(path, { bigint: true });
  if (!stats.isDirectory()) throw new Error(`检查点工作目录不可用: ${path}`);
  return `${stats.dev}/${stats.ino}`;
}

function gitPosition(workspace: string): Snapshot["git"] {
  try {
    return {
      ref: gitAt(workspace, "rev-parse", "--abbrev-ref", "HEAD"),
      commit: gitAt(workspace, "rev-parse", "--verify", "HEAD^{commit}"),
    };
  } catch {
    return undefined;
  }
}

export function readCheckpoint(path: string, fingerprint: string, plan: TaskPlan): Snapshot {
  const state = checkpointSchema.parse(JSON.parse(readFileSync(path, "utf-8")));
  if (state.fingerprint !== fingerprint) {
    throw new Error("检查点与当前工作流、配置或 dry-run 模式不匹配");
  }
  if (state.state === "running" && isRunning(state.pid)) {
    throw new Error(`工作流仍在运行（PID ${state.pid}）`);
  }
  const tasks = new Map(plan.tasks.map((task) => [task.id, task]));
  const completed = new Set(state.completed.map((task) => task.taskId));
  if (completed.size !== state.completed.length || state.completed.some((result) => {
    const task = tasks.get(result.taskId);
    return !task || task.role !== result.role || task.dependsOn.some((id) => !completed.has(id));
  })) {
    throw new Error("检查点任务结果与工作流依赖不匹配");
  }
  if (realpathSync(state.workspace) !== state.workspace || workspaceIdentity(state.workspace) !== state.identity) {
    throw new Error(`检查点工作目录已改变: ${state.workspace}`);
  }
  if (state.git) {
    const current = gitPosition(state.workspace);
    if (current?.ref !== state.git.ref) throw new Error("检查点的 Git 分支已改变");
    try {
      gitAt(state.workspace, "merge-base", "--is-ancestor", state.git.commit, current.commit);
    } catch {
      throw new Error("当前 Git 历史不包含检查点提交");
    }
  }
  return state;
}

function save(path: string, state: Snapshot, first: boolean): void {
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, JSON.stringify(state), { flag: "wx", mode: 0o600, flush: true });
    if (first) {
      linkSync(temporary, path);
    } else {
      renameSync(temporary, path);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new Error(`检查点已存在: ${path}`);
    }
    throw error;
  } finally {
    rmSync(temporary, { force: true });
  }
}

export function startCheckpoint(opts: {
  path: string;
  workspace: string;
  fingerprint: string;
  worktree?: IsolatedWorkspace;
  resumedFrom?: string;
  previous?: Snapshot;
}): CheckpointSession {
  const path = resolve(opts.path);
  const completed = [...(opts.previous?.completed ?? [])];
  const workspace = realpathSync(opts.workspace);
  const state: Snapshot = {
    version: 1,
    pid: process.pid,
    state: "running",
    fingerprint: opts.fingerprint,
    workspace,
    identity: workspaceIdentity(workspace),
    resumedFrom: opts.resumedFrom,
    git: gitPosition(workspace),
    worktree: opts.worktree,
    completed: [...completed],
  };
  save(path, state, true);
  return {
    path,
    resumedFrom: opts.resumedFrom,
    completed,
    record(result) {
      if (result.status !== "finished") return;
      state.completed.push({ ...result, status: "finished" });
      if (state.git) {
        const current = gitPosition(workspace);
        if (current?.ref === state.git.ref) state.git = current;
      }
      save(path, state, false);
    },
    finish(outcome) {
      state.state = outcome;
      save(path, state, false);
    },
  };
}
