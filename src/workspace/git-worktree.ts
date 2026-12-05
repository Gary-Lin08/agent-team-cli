import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export interface IsolatedWorkspace {
  root: string;
  workspace: string;
  branch: string;
  baseCommit: string;
}

export function gitAt(workspace: string, ...args: string[]): string {
  return execFileSync("git", ["-C", workspace, ...args], {
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
  }).replace(/\r?\n$/, "");
}

export function worktreeFactory(
  workspace: string,
  worktreesDir = join(homedir(), ".agent-team", "worktrees"),
): () => IsolatedWorkspace {
  const git = (...args: string[]) => gitAt(workspace, ...args);

  let subdirectory: string;
  let baseCommit: string;
  try {
    baseCommit = git("rev-parse", "--verify", "HEAD^{commit}");
    subdirectory = git("rev-parse", "--show-prefix").replace(/\/$/, "");
  } catch {
    throw new Error(`--worktree 需要已提交的 Git 工作目录: ${workspace}`);
  }

  if (subdirectory) {
    let kind: string | undefined;
    try {
      kind = git("cat-file", "-t", `${baseCommit}:${subdirectory}`);
    } catch {
      // The current checkout can contain directories absent from HEAD.
    }
    if (kind !== "tree") {
      throw new Error(`--worktree 需要工作目录包含在 HEAD 中: ${workspace}`);
    }
  }

  return () => {
    mkdirSync(worktreesDir, { recursive: true });
    const id = randomUUID();
    const branch = `agent-team/${id}`;
    const root = resolve(worktreesDir, id);
    try {
      git("worktree", "add", "-b", branch, root, baseCommit);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`无法创建 Git worktree ${root}\n${message}`);
    }
    return { root, workspace: join(root, subdirectory), branch, baseCommit };
  };
}

export function listWorktreeChanges(worktree: IsolatedWorkspace): string[] {
  const tracked = gitAt(worktree.root, "diff", "--no-ext-diff", "--name-only", "-z", worktree.baseCommit, "--");
  const untracked = gitAt(worktree.root, "ls-files", "--others", "--exclude-standard", "-z");
  return [...new Set(`${tracked}${untracked}`.split("\0").filter(Boolean))].sort();
}
