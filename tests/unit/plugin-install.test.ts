import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  getPluginSourceDir,
  syncPluginRoles,
} from "../../src/commands/plugin-install.js";
import { getPackageRoot, listRoleFiles } from "../../src/config.js";

describe("plugin-install", () => {
  it("plugin source has three manifests", () => {
    const root = getPluginSourceDir();
    assert.ok(existsSync(join(root, ".cursor-plugin", "plugin.json")));
    assert.ok(existsSync(join(root, ".claude-plugin", "plugin.json")));
    assert.ok(existsSync(join(root, ".codex-plugin", "plugin.json")));
    assert.ok(existsSync(join(root, ".mcp.json")));
  });

  it("syncPluginRoles copies all role files", () => {
    syncPluginRoles();
    const rolesDir = join(getPluginSourceDir(), "roles");
    for (const role of listRoleFiles()) {
      assert.ok(
        existsSync(join(rolesDir, `${role}.md`)),
        `missing synced role: ${role}`,
      );
      assert.ok(
        existsSync(join(getPackageRoot(), "roles", `${role}.md`)),
        `missing source role: ${role}`,
      );
    }
  });
});
