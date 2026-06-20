import chalk from "chalk";
import type { ValidationResult } from "./task-validator.js";

function reasonTitle(result: Extract<ValidationResult, { ok: false }>): string {
  const quoted = chalk.yellow(`"${result.hint}"`);
  switch (result.reason) {
    case "too_short":
      return `任务描述过短或无效（${quoted}）`;
    case "quit_key":
      return `任务描述像是退出快捷键，而非真实任务（${quoted}）`;
    case "placeholder":
      return `任务描述像是占位输入（${quoted}）`;
    case "ambiguous":
      return `任务描述无法识别（${quoted || "空"}）`;
  }
}

export function formatClarifyMessage(
  result: Extract<ValidationResult, { ok: false }>,
): string {
  const lines = [
    chalk.red(`❌ ${reasonTitle(result)}`),
    "",
    "可能原因：",
    "  - 误触 / 占位输入",
    "  - 与 Ink 界面「按 q 退出」混淆（那是运行时快捷键，不是任务内容）",
    "",
    "请补充任务描述，例如：",
    chalk.cyan('  agent-team run "为 agent-team-cli 增加任务校验模块"'),
    "",
    "若需澄清需求，请说明：",
    "  1. 具体要做什么（功能目标与边界）",
    "  2. 目标平台（Web / CLI / API 等）",
    "  3. 代码仓库路径与技术栈",
  ];
  return lines.join("\n");
}

export function printClarifyAndExit(
  result: Extract<ValidationResult, { ok: false }>,
): never {
  console.error(formatClarifyMessage(result));
  process.exit(2);
}
