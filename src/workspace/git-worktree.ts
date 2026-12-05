import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve, sep } from "node:path";

export interface IsolatedWorkspace {
  root: string;
  workspace: string;
  branch: string;
  baseCommit: string;
}

export function createIsolatedWorkspace(
  workspace: string,
  worktreesDir = join(homedir(), ".agent-team", "worktrees"),
): IsolatedWorkspace {
  const git = (...args: string[]) => execFileSync("git", ["-C", workspace, ...args], {
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

  let repository: string;
  let baseCommit: string;
  try {
    repository = realpathSync(git("rev-parse", "--show-toplevel"));
    baseCommit = git("rev-parse", "--verify", "HEAD^{commit}");
  } catch {
    throw new Error(`--worktree 需要已提交的 Git 工作目录: ${workspace}`);
  }

  const subdirectory = relative(repository, realpathSync(workspace));
  if (subdirectory) {
    const treePath = subdirectory.split(sep).join("/");
    let kind: string | undefined;
    try {
      kind = git("cat-file", "-t", `${baseCommit}:${treePath}`);
    } catch {
      // The current checkout can contain directories absent from HEAD.
    }
    if (kind !== "tree") {
      throw new Error(`--worktree 需要工作目录包含在 HEAD 中: ${workspace}`);
    }
  }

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
}
