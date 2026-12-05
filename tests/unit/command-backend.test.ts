import assert from "node:assert/strict";
import { test } from "node:test";
import { promptCommand } from "../../src/workers/command-backend.js";

test("命令后端通过 stdin 接收提示，并按行传递 stdout", async () => {
  const lines: string[] = [];
  const output = await promptCommand({
    executable: process.execPath,
    args: ["-e", "process.stdin.pipe(process.stdout)"],
  }, process.cwd(), "first line\n第二行", (line) => lines.push(line));
  assert.equal(output, "first line\n第二行");
  assert.deepEqual(lines, ["first line", "第二行"]);
});

test("命令后端超过超时限制后结束", { timeout: 5000 }, async () => {
  await assert.rejects(promptCommand({
    executable: process.execPath,
    args: ["-e", "setTimeout(() => process.stdout.write('late'), 10000)"],
    timeoutMs: 50,
  }, process.cwd(), "fixture prompt"), /超时 \(50 ms\)/);
});
