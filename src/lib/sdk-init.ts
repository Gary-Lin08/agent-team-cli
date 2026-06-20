import { resolveRipgrepPath } from "./resolve-ripgrep.js";

let configuredPath: string | null | undefined;

/** 在首次 import @cursor/sdk 之前调用，设置 SDK 所需的 ripgrep 绝对路径 */
export function initCursorSdkRuntime(): string | null {
  if (configuredPath !== undefined) {
    return configuredPath;
  }

  const rgPath = resolveRipgrepPath();
  configuredPath = rgPath;

  if (rgPath) {
    process.env.CURSOR_RIPGREP_PATH = rgPath;
  }

  return rgPath;
}

export function getConfiguredRipgrepPath(): string | null {
  if (configuredPath === undefined) {
    return initCursorSdkRuntime();
  }
  return configuredPath;
}

initCursorSdkRuntime();
