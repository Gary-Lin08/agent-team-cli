import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { homedir } from "node:os";
import {
  wantsParallelMode,
  wantsProjectAnalysis,
  routeTask,
} from "../../src/commands/task-intent.js";

describe("task-intent", () => {
  it("T4-1: 检测并行关键词", () => {
    assert.equal(wantsParallelMode("调用多 agent 并行分析"), true);
    assert.equal(wantsParallelMode("普通任务"), false);
  });

  it("T4-2: 检测项目分析", () => {
    assert.equal(wantsProjectAnalysis("深度读取并分析本地项目"), true);
    assert.equal(wantsProjectAnalysis("加一个按钮"), false);
  });

  it("T4-3: routeTask 自动切换并行", () => {
    const r = routeTask("多 agent 并行分析项目结构", false);
    assert.equal(r.useParallel, true);
    assert.ok(r.hints.some((h) => h.includes("并行")));
  });

  it("T4-4: routeTask 提取 workspace", () => {
    const r = routeTask(
      `分析项目 ${process.cwd()}`,
      false,
    );
    assert.equal(r.workspace, process.cwd());
    assert.equal(r.goal, "分析项目");
  });

  it("展开用户主目录作为 workspace", () => {
    const r = routeTask("分析项目 ~/", false);
    assert.equal(r.workspace, homedir());
    assert.equal(r.goal, "分析项目");
  });
});
