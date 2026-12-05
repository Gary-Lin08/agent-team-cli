import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseTaskPlan,
  topologicalBatches,
  buildDefaultPlan,
} from "../../src/boss/task-schema.js";

describe("task-schema", () => {
  it("T5-1: 解析 Boss JSON 计划", () => {
    const text = `\`\`\`json
{"tasks":[{"id":"a","role":"architect","prompt":"分析","dependsOn":[]}],"summary":"test"}
\`\`\``;
    const plan = parseTaskPlan(text);
    assert.ok(plan);
    assert.equal(plan!.tasks.length, 1);
    assert.equal(plan!.tasks[0].role, "architect");
  });

  it("拒绝重复 ID、未知角色、无效依赖、缺失依赖和循环", () => {
    const task = { id: "a", role: "architect", prompt: "分析" };
    const invalidPlans = [
      [task, task],
      [{ ...task, role: "unknown" }],
      [{ ...task, dependsOn: "b" }],
      [{ ...task, dependsOn: ["missing"] }],
      [
        { ...task, dependsOn: ["b"] },
        { ...task, id: "b", dependsOn: ["a"] },
      ],
    ];
    for (const tasks of invalidPlans) {
      assert.equal(parseTaskPlan(JSON.stringify({ tasks })), null);
    }
  });

  it("T5-2: 拓扑分批 — 有依赖", () => {
    const batches = topologicalBatches([
      { id: "a", role: "architect", prompt: "x", dependsOn: [] },
      { id: "b", role: "developer", prompt: "y", dependsOn: ["a"] },
    ]);
    assert.equal(batches.length, 2);
    assert.equal(batches[0][0].id, "a");
    assert.equal(batches[1][0].id, "b");
  });

  it("T5-3: 默认流水线含架构+开发+测试+审查", () => {
    const plan = buildDefaultPlan("实现登录功能");
    assert.ok(plan.tasks.length >= 4);
    assert.ok(plan.tasks.some((t) => t.role === "architect"));
    assert.ok(plan.tasks.some((t) => t.role === "developer"));
  });
});
