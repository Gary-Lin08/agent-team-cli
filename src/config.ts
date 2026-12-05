import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { z } from "zod";

export type RoleId =
  | "architect"
  | "ui-designer"
  | "developer"
  | "qa"
  | "reviewer";

export type SpecialRoleId = "boss" | "multitask-coordinator";

export type AnyRoleId = RoleId | SpecialRoleId;

export type UiMode = "ink" | "tmux";

const commandBackendSchema = z.object({
  executable: z.string().trim().min(1),
  args: z.array(z.string()).optional(),
  timeoutMs: z.number().int().min(1).max(2_147_483_647).optional(),
}).strict();

export type CommandBackendConfig = z.infer<typeof commandBackendSchema>;

export interface AppConfig {
  workers: {
    maxConcurrent: number;
    defaultModel: string;
  };
  roles: {
    enabled: RoleId[];
  };
  ui: {
    mode: UiMode;
    refreshMs: number;
    logLines: number;
  };
  runtime: {
    cwd: string;
    settingSources: string[];
    backend?: "cursor" | "command";
    command?: CommandBackendConfig;
  };
  multitask?: {
    maxStreams: number;
    /** Multitask 默认并发 Worker 数（建议 1，SDK 高并发不稳定） */
    defaultParallel: number;
    /** 每个 stream 启动前间隔（毫秒） */
    staggerMs?: number;
    /** 每个 stream 结束后冷却（毫秒），等待 SDK 释放资源 */
    cooldownMs?: number;
    /** prompt=一次性调用（稳）；agent=流式 Agent.create */
    workerMode?: "prompt" | "agent";
    /** Worker 失败重试次数 */
    maxRetries?: number;
  };
}

export const ROLE_LABELS: Record<RoleId, string> = {
  architect: "架构师",
  "ui-designer": "UI设计师",
  developer: "开发工程师",
  qa: "测试工程师",
  reviewer: "代码审查员",
};

export const SPECIAL_ROLE_LABELS: Record<SpecialRoleId, string> = {
  boss: "Boss 总指挥",
  "multitask-coordinator": "多任务协调员",
};

const packageRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
);

export function getPackageRoot(): string {
  return packageRoot;
}

export function loadConfig(configPath?: string): AppConfig {
  const path = configPath ?? join(packageRoot, "agent-team.config.yaml");
  if (!existsSync(path)) {
    throw new Error(`配置文件不存在: ${path}`);
  }
  const raw = parseYaml(readFileSync(path, "utf-8")) as AppConfig;
  const backend = raw.runtime?.backend;
  if (backend !== undefined && backend !== "cursor" && backend !== "command") {
    throw new Error(`未知 Agent 后端: ${backend}`);
  }
  if (backend === "command") {
    const command = commandBackendSchema.safeParse(raw.runtime.command);
    if (!command.success) {
      const fields = command.error.issues.map((issue) => issue.path.join(".") || "command");
      throw new Error(`runtime.command 配置无效: ${fields.join(", ")}`);
    }
    raw.runtime.command = command.data;
  }
  return raw;
}

export function loadRolePrompt(role: AnyRoleId): string {
  const path = join(packageRoot, "roles", `${role}.md`);
  if (!existsSync(path)) {
    throw new Error(`角色文件不存在: ${path}`);
  }
  return readFileSync(path, "utf-8");
}

export function listRoleFiles(): string[] {
  return [
    "boss",
    "multitask-coordinator",
    "architect",
    "ui-designer",
    "developer",
    "qa",
    "reviewer",
  ];
}

export function resolveWorkspace(cwd?: string): string {
  return resolve(cwd ?? process.cwd());
}

export function getApiKey(): string | undefined {
  return process.env.CURSOR_API_KEY?.trim() || undefined;
}

/** @cursor/sdk 要求的最低 Node 版本 */
export const MIN_NODE_VERSION = "22.13.0";

export function parseNodeVersion(version: string): number[] {
  return version
    .replace(/^v/, "")
    .split(".")
    .slice(0, 3)
    .map((part) => parseInt(part, 10) || 0);
}

export function isNodeVersionSupported(version = process.version): boolean {
  const current = parseNodeVersion(version);
  const minimum = parseNodeVersion(MIN_NODE_VERSION);
  for (let i = 0; i < 3; i++) {
    if (current[i] > minimum[i]) return true;
    if (current[i] < minimum[i]) return false;
  }
  return true;
}

export function effectiveDryRun(userWantsDryRun = false, config?: AppConfig): boolean {
  return userWantsDryRun || (config?.runtime.backend !== "command" && !getApiKey());
}
