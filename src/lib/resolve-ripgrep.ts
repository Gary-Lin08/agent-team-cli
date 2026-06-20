import { execSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, parse, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RG_NAME = process.platform === "win32" ? "rg.exe" : "rg";

function isExecutable(path: string): boolean {
  try {
    const st = statSync(path);
    if (!st.isFile()) return false;
    if (process.platform === "win32") return true;
    return (st.mode & 0o111) !== 0;
  } catch {
    return false;
  }
}

function bundledRgCandidates(startDirs: string[]): string[] {
  const platformPkg = `@cursor/sdk-${process.platform}-${process.arch}`;
  const legacyPkg = `@cursor/february-${process.platform}-${process.arch}`;
  const out: string[] = [];

  for (const start of startDirs) {
    let dir = resolve(start);
    const root = parse(dir).root;
    while (true) {
      for (const pkg of [platformPkg, legacyPkg]) {
        out.push(join(dir, "node_modules", pkg, "bin", RG_NAME));
      }
      const parent = dirname(dir);
      if (parent === dir || dir === root) break;
      dir = parent;
    }
  }

  return out;
}

function cursorAgentRgCandidates(): string[] {
  const versionsDir = join(homedir(), ".local/share/cursor-agent/versions");
  if (!existsSync(versionsDir)) return [];

  const out: string[] = [];
  for (const entry of readdirSync(versionsDir)) {
    out.push(join(versionsDir, entry, "rg"));
    out.push(join(versionsDir, entry, RG_NAME));
  }
  return out;
}

function whichRg(): string | null {
  try {
    const cmd = process.platform === "win32" ? "where rg" : "which rg";
    const found = execSync(cmd, {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .trim()
      .split(/\r?\n/)[0]
      ?.trim();
    return found && isExecutable(found) ? found : null;
  } catch {
    return null;
  }
}

/** 解析 ripgrep 可执行文件的绝对路径，供 Cursor SDK 本地 Agent 使用 */
export function resolveRipgrepPath(options?: {
  startDirs?: string[];
}): string | null {
  const envPath = process.env.CURSOR_RIPGREP_PATH?.trim();
  if (envPath && isExecutable(envPath)) return envPath;

  const moduleDir = dirname(fileURLToPath(import.meta.url));
  const packageRoot = resolve(moduleDir, "..", "..");
  const startDirs = options?.startDirs ?? [
    process.cwd(),
    packageRoot,
    dirname(process.argv[1] ?? packageRoot),
  ];

  for (const candidate of [
    ...bundledRgCandidates(startDirs),
    ...cursorAgentRgCandidates(),
  ]) {
    if (isExecutable(candidate)) return candidate;
  }

  return whichRg();
}
