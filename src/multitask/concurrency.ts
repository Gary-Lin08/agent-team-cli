import type { AppConfig } from "../config.js";

/** Multitask 默认串行，避免 @cursor/sdk 多 Agent 并发崩溃 */
export function resolveMultitaskConcurrency(
  config: AppConfig,
  workersFlag?: string,
): number {
  if (workersFlag) {
    const n = parseInt(workersFlag, 10);
    if (!Number.isNaN(n) && n >= 1) return n;
  }
  return config.multitask?.defaultParallel ?? 1;
}

export function resolveMultitaskWorkerMode(
  config: AppConfig,
): "prompt" | "agent" {
  return config.multitask?.workerMode ?? "prompt";
}
