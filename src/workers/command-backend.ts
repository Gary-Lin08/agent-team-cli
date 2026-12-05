import { spawn } from "node:child_process";
import type { CommandBackendConfig } from "../config.js";

const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 30 * 60 * 1000;

export function promptCommand(
  command: CommandBackendConfig,
  workspace: string,
  prompt: string,
  onLine?: (line: string) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const env = Object.fromEntries(Object.entries(process.env)
      .filter(([key]) => key.toUpperCase() !== "CURSOR_API_KEY"));
    const child = spawn(command.executable, command.args ?? [], {
      cwd: workspace,
      env,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    const timeoutMs = command.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    let failure: Error | undefined;
    let stdout = "";
    let stderr = "";
    let pending = "";
    let size = 0;

    const stop = (error: Error) => {
      if (failure) return;
      failure = error;
      child.kill("SIGKILL");
      child.stdin.destroy();
      child.stdout.destroy();
      child.stderr.destroy();
    };
    const timer = setTimeout(() => stop(new Error(`命令后端超时 (${timeoutMs} ms)`)), timeoutMs);
    const withinLimit = (chunk: string) => {
      size += Buffer.byteLength(chunk);
      if (size > MAX_OUTPUT_BYTES) stop(new Error("命令后端输出超过 2 MiB"));
      return !failure;
    };

    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      if (!withinLimit(chunk)) return;
      stdout += chunk;
      if (onLine) {
        const lines = (pending + chunk).split(/\r?\n/);
        pending = lines.pop() ?? "";
        for (const line of lines) if (line.trim()) onLine(line);
      }
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      if (withinLimit(chunk)) stderr += chunk;
    });
    child.on("error", (error) => { failure ??= error; });
    child.stdin.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EPIPE") stop(error);
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      if (failure) return reject(failure);
      if (pending.trim()) onLine?.(pending);
      if (code !== 0) return reject(new Error(`命令后端退出 (${code ?? signal}): ${stderr.trim().slice(0, 2000)}`));
      if (!stdout.trim()) return reject(new Error("命令后端没有返回结果"));
      resolve(stdout.trim());
    });
    child.stdin.end(prompt, "utf8");
  });
}
