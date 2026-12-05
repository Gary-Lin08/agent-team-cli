import { Agent } from "@cursor/sdk";
import type { AppConfig } from "../config.js";
import { promptCommand } from "./command-backend.js";

export async function promptBackend(prompt: string, opts: {
  config: AppConfig;
  workspace: string;
  apiKey?: string;
  onLine?: (line: string) => void;
}): Promise<string> {
  const { config, workspace, apiKey, onLine } = opts;
  if (config.runtime.backend === "command") {
    const command = config.runtime.command;
    if (!command) throw new Error("缺少 runtime.command 配置");
    return promptCommand(command, workspace, prompt, onLine);
  }
  if (!apiKey) throw new Error("缺少 CURSOR_API_KEY");
  const result = await Agent.prompt(prompt, {
    apiKey,
    model: { id: config.workers.defaultModel },
    local: { cwd: workspace, settingSources: config.runtime.settingSources as never[] },
  });
  const output = typeof result.result === "string" ? result.result : JSON.stringify(result.result ?? "");
  for (const line of onLine ? output.split("\n") : []) {
    if (line.trim()) onLine?.(line);
  }
  if (result.status === "error") throw new Error(output || "Cursor 请求失败");
  return output;
}
