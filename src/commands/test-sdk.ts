import { Agent, Cursor } from "@cursor/sdk";
import chalk from "chalk";
import { getApiKey, loadConfig, getPackageRoot } from "../config.js";
import { formatError } from "../lib/format-error.js";
import { sleep } from "../lib/sleep.js";

export interface SdkTestOptions {
  count?: number;
  mode?: "prompt" | "agent" | "both";
  delayMs?: number;
}

export async function runSdkTest(opts: SdkTestOptions = {}): Promise<number> {
  const count = opts.count ?? 3;
  const mode = opts.mode ?? "prompt";
  const delayMs = opts.delayMs ?? 3000;
  const apiKey = getApiKey();

  console.log(chalk.bold("\nagent-team test sdk\n"));

  if (!apiKey) {
    console.log(chalk.red("未设置 CURSOR_API_KEY，无法测试真实 SDK。"));
    console.log(chalk.dim("  export CURSOR_API_KEY=..."));
    return 1;
  }

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.log(chalk.red(formatError(err)));
    return 1;
  }

  const model = config.workers.defaultModel;
  const cwd = getPackageRoot();

  try {
    await Cursor.me({ apiKey });
    console.log(chalk.green(`✓ API 连通 (${model})`));
  } catch (err) {
    console.log(chalk.red(`✗ API: ${formatError(err)}`));
    return 1;
  }

  const modes: Array<"prompt" | "agent"> =
    mode === "both" ? ["prompt", "agent"] : [mode];

  for (const m of modes) {
    console.log(chalk.bold(`\n[${m}] 连续 ${count} 次调用\n`));
    for (let i = 1; i <= count; i++) {
      process.stdout.write(`  ${i}/${count} ... `);
      try {
        if (m === "prompt") {
          const r = await Agent.prompt(`Reply with exactly: ok-${i}`, {
            apiKey,
            model: { id: model },
            local: { cwd, settingSources: [] },
          });
          console.log(
            r.status === "finished"
              ? chalk.green("OK")
              : chalk.yellow(`status=${r.status}`),
          );
        } else {
          await using agent = await Agent.create({
            apiKey,
            name: `sdk-test-${i}`,
            model: { id: model },
            local: { cwd, settingSources: [] },
          });
          const run = await agent.send(`Reply with exactly: ok-${i}`);
          for await (const _ of run.stream()) {
            /* drain */
          }
          const r = await run.wait();
          console.log(
            r.status === "finished"
              ? chalk.green("OK")
              : chalk.yellow(`status=${r.status}`),
          );
        }
      } catch (err) {
        console.log(chalk.red(formatError(err)));
        return 1;
      }
      if (i < count && delayMs > 0) {
        await sleep(delayMs);
      }
    }
  }

  console.log(chalk.green("\n全部 SDK 测试通过\n"));
  return 0;
}
