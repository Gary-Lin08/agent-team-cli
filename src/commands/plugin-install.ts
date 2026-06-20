import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import chalk from "chalk";
import { getPackageRoot, listRoleFiles } from "../config.js";

export type PluginTarget = "cursor" | "claude" | "codex" | "all";

const PLUGIN_NAME = "agent-team";

export function getPluginSourceDir(): string {
  return join(getPackageRoot(), "plugin");
}

export function syncPluginRoles(): void {
  const srcRoles = join(getPackageRoot(), "roles");
  const destRoles = join(getPluginSourceDir(), "roles");
  mkdirSync(destRoles, { recursive: true });
  for (const role of listRoleFiles()) {
    cpSync(join(srcRoles, `${role}.md`), join(destRoles, `${role}.md`), {
      force: true,
    });
  }
}

function linkOrCopy(source: string, dest: string, force: boolean): void {
  if (existsSync(dest)) {
    if (!force) {
      throw new Error(`目标已存在: ${dest}（加 --force 覆盖）`);
    }
    rmSync(dest, { recursive: true, force: true });
  }
  mkdirSync(join(dest, ".."), { recursive: true });
  try {
    symlinkSync(source, dest, "dir");
  } catch {
    cpSync(source, dest, { recursive: true });
  }
}

function readJson(path: string): Record<string, unknown> {
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, "utf-8")) as Record<string, unknown>;
}

function writeJson(path: string, data: Record<string, unknown>): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
}

function registerClaudePluginRegistry(installPath: string): void {
  const pluginKey = `${PLUGIN_NAME}@local`;
  const installedPath = join(homedir(), ".claude/plugins/installed_plugins.json");
  const settingsPath = join(homedir(), ".claude/settings.json");

  const installed = readJson(installedPath);
  const plugins =
    (installed.plugins as Record<string, unknown> | undefined) ?? {};
  plugins[pluginKey] = [{ scope: "user", installPath }];
  installed.plugins = plugins;
  writeJson(installedPath, installed);

  const settings = readJson(settingsPath);
  const enabled =
    (settings.enabledPlugins as Record<string, boolean> | undefined) ?? {};
  enabled[pluginKey] = true;
  settings.enabledPlugins = enabled;
  writeJson(settingsPath, settings);
}

function updateCodexMarketplace(): void {
  const marketplacePath = join(homedir(), ".agents/plugins/marketplace.json");
  const payload = readJson(marketplacePath);

  if (!payload.name) {
    payload.name = "personal";
    payload.interface = { displayName: "Personal" };
  }
  if (!Array.isArray(payload.plugins)) {
    payload.plugins = [];
  }

  const plugins = payload.plugins as Array<Record<string, unknown>>;
  const entry = {
    name: PLUGIN_NAME,
    source: { source: "local", path: `./plugins/${PLUGIN_NAME}` },
    policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
    category: "Developer Tools",
  };

  const index = plugins.findIndex((p) => p.name === PLUGIN_NAME);
  if (index >= 0) {
    plugins[index] = entry;
  } else {
    plugins.push(entry);
  }

  writeJson(marketplacePath, payload);
}

export function installPlugin(
  target: PluginTarget,
  opts: { force?: boolean },
): { paths: string[] } {
  syncPluginRoles();
  const source = getPluginSourceDir();
  if (!existsSync(join(source, ".cursor-plugin", "plugin.json"))) {
    throw new Error(`插件源目录不完整: ${source}`);
  }

  const paths: string[] = [];
  const force = opts.force ?? false;

  if (target === "cursor" || target === "all") {
    const dest = join(homedir(), ".cursor/plugins/local", PLUGIN_NAME);
    linkOrCopy(source, dest, force);
    registerClaudePluginRegistry(dest);
    paths.push(dest);
  }

  if (target === "claude" || target === "all") {
    const dest = join(homedir(), ".claude/plugins", PLUGIN_NAME);
    linkOrCopy(source, dest, force);
    registerClaudePluginRegistry(dest);
    paths.push(dest);
  }

  if (target === "codex" || target === "all") {
    const dest = join(homedir(), "plugins", PLUGIN_NAME);
    linkOrCopy(source, dest, force);
    updateCodexMarketplace();
    paths.push(dest);
  }

  return { paths };
}

export function printPluginInstallResult(
  target: PluginTarget,
  paths: string[],
): void {
  console.log(chalk.bold.green("\n✓ Agent Team 插件已安装\n"));
  for (const p of paths) {
    console.log(`  ${chalk.cyan(p)}`);
  }
  console.log();
  console.log(chalk.bold("下一步："));
  if (target === "cursor" || target === "all") {
    console.log("  Cursor: 重启 IDE 或 Developer: Reload Window");
    console.log(
      chalk.dim(
        "          agent --plugin-dir ~/.cursor/plugins/local/agent-team",
      ),
    );
  }
  if (target === "claude" || target === "all") {
    console.log(
      "  Claude: claude --plugin-dir ~/.claude/plugins/agent-team",
    );
    console.log(chalk.dim("          或 /plugin 启用 agent-team@local"));
  }
  if (target === "codex" || target === "all") {
    console.log("  Codex:  在 /plugin 中启用 agent-team（personal marketplace）");
  }
  console.log();
  console.log("  MCP:    agent-team mcp");
  console.log("  命令:   agent-team \"任务\"  /  agent-team -p \"并行目标\"");
  console.log();
}
