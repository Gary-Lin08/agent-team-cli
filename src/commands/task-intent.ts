import { statSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

/** 任务里是否暗示要用 Multitask 并行模式 */
export function wantsParallelMode(text: string): boolean {
  return /并行|parallel|多\s*agent|不同板块|分模块|扇出|multitask|同时分析|分别分析|多路/i.test(
    text,
  );
}

/** 是否是「分析/读取整个项目」类任务 */
export function wantsProjectAnalysis(text: string): boolean {
  return (
    /分析|读取|深度|扫描|explore|analyze|review/i.test(text) &&
    /项目|代码库|目录|repo|project|本地/i.test(text)
  );
}

/** 从任务文本里提取绝对路径作为 workspace */
export function extractWorkspaceFromPrompt(text: string): {
  cleaned: string;
  workspace?: string;
} {
  const patterns = [
    /(\/Users\/[^\n,，;；]+)/,
    /(\/home\/[^\n,，;；]+)/,
    /(\/(?:opt|var|tmp|Volumes|mnt|workspace|projects)\/[^\n,，;；]+)/,
    /(~[\\/][^\n,，;；]*)/,
  ];
  if (process.platform === "win32") {
    patterns.unshift(/((?:[a-z]:[\\/]|\\\\)[^\n,，;；]*)/i);
  }

  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    const path = m[1].trim();
    const workspace = path.startsWith("~")
      ? resolve(homedir(), path.slice(2))
      : resolve(path);
    try {
      if (statSync(workspace, { throwIfNoEntry: false })?.isDirectory()) {
        const cleaned = text.replace(m[0], "").replace(/\s+/g, " ").trim();
        return { cleaned, workspace };
      }
    } catch {
      // 路径不可访问时，保留原始任务文本。
    }
  }

  return { cleaned: text };
}

export interface TaskRouting {
  useParallel: boolean;
  goal: string;
  workspace?: string;
  hints: string[];
}

/** 根据用户输入决定走流水线还是 Multitask，并提取路径 */
export function routeTask(
  text: string,
  sessionParallel: boolean,
): TaskRouting {
  const hints: string[] = [];
  const { cleaned, workspace } = extractWorkspaceFromPrompt(text);
  let useParallel = sessionParallel;

  if (!sessionParallel && wantsParallelMode(text)) {
    useParallel = true;
    hints.push("检测到「并行」→ 自动使用 Multitask 模式");
  }

  if (wantsProjectAnalysis(text) && !sessionParallel) {
    useParallel = true;
    hints.push("检测到「项目分析」→ 自动 Multitask 多路读取");
  }

  if (workspace) {
    hints.push(`工作目录 → ${workspace}`);
  }

  return {
    useParallel,
    goal: cleaned || text,
    workspace,
    hints,
  };
}
