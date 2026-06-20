import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDefaultMultitaskPlan } from "../../src/multitask/schema.js";

describe("multitask-schema", () => {
  it("T3-1: 项目分析扇出多路 stream", () => {
    const plan = buildDefaultMultitaskPlan("深度分析本地项目结构", 5);
    assert.ok(plan.streams.length >= 4);
    assert.ok(plan.strategy.includes("并行"));
    assert.ok(plan.streams.every((s) => s.dependsOn.length === 0));
  });

  it("T3-2: stream 角色覆盖架构/开发/测试", () => {
    const plan = buildDefaultMultitaskPlan("深度分析项目代码库", 5);
    const roles = new Set(plan.streams.map((s) => s.role));
    assert.ok(roles.has("architect"));
    assert.ok(roles.has("qa"));
  });
});
