import { CursorAgentError } from "@cursor/sdk";

/** 将 SDK / 运行时错误格式化为简短可读信息，避免打印整段 bundle 源码 */
export function formatError(err: unknown): string {
  if (err instanceof CursorAgentError) {
    return `Cursor Agent 错误: ${err.message}`;
  }
  if (err instanceof Error) {
    const msg = err.message.trim();
    if (msg.length > 500) {
      return `${err.name}: ${msg.slice(0, 500)}…`;
    }
    return msg || err.name;
  }
  return String(err);
}
