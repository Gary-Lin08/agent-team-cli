import type { AppConfig } from "../config.js";
import { parsePositiveInt } from "../lib/positive-integer.js";

/** Multitask 默认串行，避免 @cursor/sdk 多 Agent 并发崩溃 */
export function resolveMultitaskConcurrency(
  config: AppConfig,
  workersFlag?: string,
): number {
  return parsePositiveInt(
    workersFlag,
    config.multitask?.defaultParallel ?? 1,
    "--workers",
  );
}

export function resolveMultitaskWorkerMode(
  config: AppConfig,
): "prompt" | "agent" {
  return config.multitask?.workerMode ?? "prompt";
}
