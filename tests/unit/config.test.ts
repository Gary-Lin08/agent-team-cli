import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  loadConfig,
  listRoleFiles,
  loadRolePrompt,
  getPackageRoot,
  isNodeVersionSupported,
  MIN_NODE_VERSION,
} from "../../src/config.js";

describe("config", () => {
  it("T7-1: 加载 agent-team.config.yaml", () => {
    const cfg = loadConfig();
    assert.ok(cfg.workers.maxConcurrent >= 1);
    assert.ok(cfg.roles.enabled.length >= 5);
  });

  it("T7-2: 所有角色文件存在", () => {
    const root = getPackageRoot();
    for (const role of listRoleFiles()) {
      assert.ok(
        existsSync(join(root, "roles", `${role}.md`)),
        `missing role: ${role}`,
      );
    }
  });

  it("T7-3: boss 与 multitask-coordinator prompt 非空", () => {
    assert.ok(loadRolePrompt("boss").includes("Boss"));
    assert.ok(loadRolePrompt("multitask-coordinator").includes("Multitask"));
  });

  it("T7-4: Node 版本检查", () => {
    assert.equal(isNodeVersionSupported("v22.13.0"), true);
    assert.equal(isNodeVersionSupported("v25.6.1"), true);
    assert.equal(isNodeVersionSupported("v20.0.0"), false);
    assert.ok(MIN_NODE_VERSION.startsWith("22"));
  });
});
