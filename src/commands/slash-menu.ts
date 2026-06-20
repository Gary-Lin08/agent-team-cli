import readline from "node:readline";
import { input, select } from "@inquirer/prompts";
import { ExitPromptError } from "@inquirer/core";
import { stdin, stdout } from "node:process";
import chalk from "chalk";

export interface ReplPromptInfo {
  parallel: boolean;
}

export interface SlashCommandDef {
  id: string;
  label: string;
  description: string;
  category: "模式" | "设置" | "会话";
  needsArg?: "number" | "path";
}

export const SLASH_COMMANDS: SlashCommandDef[] = [
  {
    id: "parallel",
    label: "并行模式",
    description: "Multitask — 多 Agent 同时跑",
    category: "模式",
  },
  {
    id: "run",
    label: "流水线模式",
    description: "Boss — 架构→开发→测试 按顺序",
    category: "模式",
  },
  {
    id: "tmux",
    label: "tmux 分屏",
    description: "每个 Agent 一个终端窗格",
    category: "模式",
  },
  {
    id: "ink",
    label: "ink 分屏",
    description: "单窗口多面板（默认）",
    category: "模式",
  },
  {
    id: "workers",
    label: "workers",
    description: "设置最大并发 Agent 数",
    category: "设置",
    needsArg: "number",
  },
  {
    id: "streams",
    label: "streams",
    description: "并行模式最多拆几条 stream",
    category: "设置",
    needsArg: "number",
  },
  {
    id: "dry-run",
    label: "dry-run",
    description: "开关模拟运行（不消耗 API）",
    category: "设置",
  },
  {
    id: "workspace",
    label: "workspace",
    description: "切换工作目录",
    category: "设置",
    needsArg: "path",
  },
  {
    id: "status",
    label: "status",
    description: "查看当前模式与配置",
    category: "会话",
  },
  {
    id: "clear",
    label: "clear",
    description: "清屏",
    category: "会话",
  },
  {
    id: "help",
    label: "help",
    description: "显示帮助",
    category: "会话",
  },
  {
    id: "quit",
    label: "quit",
    description: "退出 agent-team",
    category: "会话",
  },
];

export function resetStdin(): void {
  if (!stdin.isTTY) return;
  try {
    stdin.setRawMode(false);
  } catch {
    // ignore
  }
  stdin.removeAllListeners("keypress");
  readline.emitKeypressEvents(stdin);
  stdin.resume();
}

export function printSlashMenu(): void {
  console.log();
  let lastCat = "";
  for (const cmd of SLASH_COMMANDS) {
    if (cmd.category !== lastCat) {
      console.log(chalk.bold.dim(`  ${cmd.category}`));
      lastCat = cmd.category;
    }
    console.log(
      "  " +
        chalk.cyan(`/${cmd.id}`.padEnd(18)) +
        chalk.white(cmd.label.padEnd(12)) +
        chalk.dim(cmd.description),
    );
  }
  console.log();
}

function isPromptCancel(err: unknown): boolean {
  return (
    err instanceof ExitPromptError ||
    (err instanceof Error && err.name === "ExitPromptError") ||
    (err instanceof Error && err.name === "CancelPromptError")
  );
}

/** 打开 / 命令菜单，取消返回 null（不退出 REPL） */
export async function openSlashPalette(): Promise<string | null> {
  printSlashMenu();
  resetStdin();

  let picked: string;
  try {
    picked = await select({
      message: "选择命令 (↑↓ 移动，Enter 确认，Ctrl+C 取消)",
      pageSize: 14,
      loop: false,
      choices: SLASH_COMMANDS.map((c) => ({
        value: c.id,
        name: `/${c.id}  ${c.label}`,
        description: c.description,
      })),
    });
  } catch (err) {
    resetStdin();
    if (isPromptCancel(err)) return null;
    throw err;
  }

  const def = SLASH_COMMANDS.find((c) => c.id === picked);
  if (!def) return `/${picked}`;

  try {
    resetStdin();
    if (def.needsArg === "number") {
      const val = await input({
        message: def.id === "workers" ? "并发数" : "stream 数量",
        default: def.id === "workers" ? "3" : "6",
      });
      return `/${def.id} ${val}`;
    }
    if (def.needsArg === "path") {
      const val = await input({ message: "工作目录路径" });
      return `/${def.id} ${val}`;
    }
    return `/${def.id}`;
  } catch (err) {
    if (isPromptCancel(err)) return null;
    throw err;
  } finally {
    resetStdin();
  }
}

function promptLabel(session: ReplPromptInfo): string {
  const mode = session.parallel ? "mt" : "run";
  return chalk.cyan("agent-team") + chalk.dim(` [${mode}]`) + chalk.white(" › ");
}

export async function readReplLine(
  session: ReplPromptInfo,
): Promise<string | null> {
  resetStdin();
  const label = promptLabel(session);

  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: stdin,
      output: stdout,
      terminal: true,
    });

    rl.on("SIGINT", () => {
      rl.close();
      resetStdin();
      resolve(null);
    });

    rl.question(label, async (answer) => {
      rl.close();
      resetStdin();
      const trimmed = answer.trim();

      if (!trimmed) {
        resolve("");
        return;
      }

      // 单独输入 / 后回车 → 打开命令菜单（粘贴整段任务不会被 raw 模式吞掉）
      if (trimmed === "/") {
        try {
          resolve(await openSlashPalette());
        } catch (err) {
          if (isPromptCancel(err)) resolve(null);
          else resolve(null);
        }
        return;
      }

      resolve(trimmed);
    });
  });
}
