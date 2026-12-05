import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { basename, dirname, join } from "node:path";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const cli = join(root, "dist/cli.js");

function fixtureBackendConfig(): string {
  return JSON.stringify({
    workers: { maxConcurrent: 2, defaultModel: "fixture" },
    roles: { enabled: ["architect", "developer", "qa"] },
    ui: { mode: "ink", refreshMs: 100, logLines: 10 },
    runtime: {
      cwd: ".",
      settingSources: [],
      backend: "command",
      command: { executable: process.execPath, args: [join(root, "tests/fixtures/command-agent.mjs")] },
    },
    multitask: { maxStreams: 2, defaultParallel: 2, maxRetries: 0 },
  });
}

function run(args: string[], env?: NodeJS.ProcessEnv): string {
  return execFileSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: "utf-8",
    timeout: 120_000,
    env: { ...process.env, ...env, CURSOR_API_KEY: "" },
  });
}

function withYaml(content: string, check: (path: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "agent-team-test-"));
  const path = join(dir, "input.yaml");
  try {
    writeFileSync(path, content);
    check(path);
  } finally {
    rmSync(path, { force: true });
    rmdirSync(dir);
  }
}

function readEvents(output: string) {
  return output.trim().split(/\r?\n/).map((line) => JSON.parse(line) as {
    type: string;
    version: number;
    runId: string;
    sequence: number;
    mode?: string;
    dryRun?: boolean;
    backend?: string;
    outcome?: string;
    summary?: string;
    workspace?: string;
    id?: string;
    line?: string;
    status?: string;
    paths?: string[];
    worktree?: { root: string; workspace: string; branch: string; baseCommit: string };
  });
}

describe("CLI E2E", () => {
  it("T1-1: doctor 可运行", () => {
    const result = spawnSync(process.execPath, [cli, "doctor"], {
      cwd: root,
      encoding: "utf-8",
      timeout: 20_000,
      env: { ...process.env, CURSOR_API_KEY: "" },
    });
    assert.ifError(result.error);
    assert.ok(result.status === 0 || result.status === 1);
    assert.match(result.stdout, /agent-team doctor/);
    assert.match(result.stdout, /tmux:/);
    assert.doesNotMatch(result.stderr, /which|where\.exe/i);
  });

  it("T1-2: roles list 含 multitask-coordinator", () => {
    const out = run(["roles", "list"]);
    assert.match(out, /multitask-coordinator/);
    assert.match(out, /architect/);
  });

  it("T2-1: run --dry-run 流水线完成", () => {
    const out = run(["run", "测试流水线", "--dry-run", "--workers", "2"]);
    assert.match(out, /Boss|dry-run|完成/);
    assert.match(out, /task-architect|架构师/);
  });

  it("T3-1: multitask --dry-run 并行完成", () => {
    const out = run([
      "multitask",
      "并行分析项目",
      "--dry-run",
      "--workers",
      "3",
    ]);
    assert.match(out, /Multitask|协调员|stream-/);
  });

  it("T2-2: 默认命令省略 run", () => {
    const out = run(["测试默认命令", "--dry-run"]);
    assert.match(out, /Boss|dry-run/);
  });

  it("Boss 和 Multitask 拒绝无效的并发参数", () => {
    for (const mode of ["run", "multitask"]) {
      assert.throws(
        () => run([mode, "测试并发参数", "--dry-run", "--workers", "2.5"]),
        (err: unknown) => {
          const failure = err as { status: number; stderr: string };
          assert.equal(failure.status, 1);
          assert.match(failure.stderr, /--workers 必须是正整数/);
          return true;
        },
      );
    }
  });

  it("没有可执行角色时 Boss 和 Multitask 返回失败", () => {
    withYaml(`
workers: { maxConcurrent: 2, defaultModel: composer-2.5 }
roles: { enabled: [] }
ui: { mode: ink, refreshMs: 100, logLines: 10 }
runtime: { cwd: '.', settingSources: [] }
`, (configPath) => {
      for (const mode of ["run", "multitask"]) {
        assert.throws(
          () => run([mode, "测试空角色配置", "--dry-run", "--jsonl", "--config", configPath]),
          (err: unknown) => {
            const failure = err as { status: number; stdout: string };
            assert.equal(failure.status, 1);
            const done = readEvents(failure.stdout).at(-1);
            assert.equal(done?.type, "done");
            assert.equal(done?.outcome, "failed");
            assert.match(done?.summary ?? "", /没有可执行/);
            return true;
          },
        );
      }
    });
  });

  it("验证并执行仓库中的 YAML 工作流", () => {
    const example = join(root, "examples/review-workflow.yaml");
    const plan = run(["workflow", "validate", example]);
    assert.match(plan, /describe \(architect\), review \(reviewer\)/);
    assert.match(plan, /verify \(qa\)/);

    const output = run(["workflow", "run", example, "--dry-run"]);
    assert.match(output, /使用工作流文件中的任务计划/);
    assert.match(output, /\[verify\] 状态 → done/);
    assert.doesNotMatch(output, /task-architect/);
  });

  it("自动路由的 Multitask 在 stdout 输出连续的 JSONL 事件", () => {
    const events = readEvents(run(["并行分析项目", "--dry-run", "--jsonl", "--streams", "2"]));
    const start = events[0];
    assert.equal(start.type, "run:start");
    assert.equal(start.mode, "multitask");
    assert.equal(start.dryRun, true);
    assert.match(start.runId, /^[0-9a-f-]{36}$/);
    assert.ok(events.every((event, index) =>
      event.version === 1 && event.runId === start.runId && event.sequence === index + 1,
    ));
    assert.equal(events.at(-1)?.type, "done");
    assert.equal(events.at(-1)?.outcome, "succeeded");
  });

  it("Git worktree 使用已提交的子目录并保留原工作区修改", () => {
    const prefix = "agent-team-worktree-test-";
    const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
    try {
      const repo = join(dir, "source repo");
      const workspace = join(repo, "module");
      const home = join(dir, "test-home");
      mkdirSync(workspace, { recursive: true });
      mkdirSync(home);
      const env = { ...process.env, HOME: home, USERPROFILE: home };
      const git = (cwd: string, ...args: string[]) => execFileSync("git", [
        "-C", cwd,
        "-c", "user.name=Agent Team Tests",
        "-c", "user.email=test@example.invalid",
        "-c", "commit.gpgsign=false",
        ...args,
      ], { encoding: "utf8", env, stdio: ["ignore", "pipe", "pipe"] }).trim();

      git(repo, "init", "-q");
      const tracked = join(workspace, "tracked.txt");
      writeFileSync(tracked, "committed content");
      git(repo, "add", ".");
      git(repo, "commit", "-qm", "fixture");
      const head = git(repo, "rev-parse", "HEAD");
      writeFileSync(tracked, "staged content");
      git(repo, "add", ".");
      writeFileSync(tracked, "local content");
      writeFileSync(join(workspace, "scratch.txt"), "untracked content");
      const changes = git(repo, "status", "--short");

      const [start] = readEvents(run([
        "run", "Check the worktree fixture", "--workspace", workspace,
        "--dry-run", "--jsonl", "--worktree",
      ], env));

      assert.ok(start.worktree);
      assert.equal(start.workspace, join(start.worktree.root, "module"));
      assert.equal(start.worktree.baseCommit, head);
      assert.equal(git(start.worktree.root, "branch", "--show-current"), start.worktree.branch);
      assert.equal(readFileSync(join(start.workspace, "tracked.txt"), "utf8"), "committed content");
      assert.equal(existsSync(join(start.workspace, "scratch.txt")), false);
      assert.equal(readFileSync(tracked, "utf8"), "local content");
      assert.equal(git(repo, "status", "--short"), changes);

      const checkpoint = join(dir, "git-session.json");
      const review = ["workflow", "run", join(root, "examples/review-workflow.yaml"), "--dry-run", "--jsonl"];
      const [saved] = readEvents(run([...review, "--workspace", workspace, "--worktree", "--checkpoint", checkpoint], env));
      assert.ok(saved.worktree);
      git(saved.worktree.root, "switch", "-c", "different-branch");
      assert.throws(() => run([...review, "--resume", checkpoint], env), (err: unknown) => {
        const failure = err as { status: number; stderr: string };
        assert.equal(failure.status, 1);
        assert.match(failure.stderr, /Git 分支已改变/);
        return true;
      });

      const config = join(dir, "backends.json");
      writeFileSync(config, fixtureBackendConfig());
      const concurrent = readEvents(run([
        "multitask", "Run independent coding fixtures", "--workspace", workspace,
        "--config", config, "--jsonl", "--isolate-streams",
      ], env));
      assert.equal(concurrent[0].backend, "command");
      assert.equal(concurrent[0].dryRun, false);
      const actual = concurrent.filter((event) => event.type === "stream:workspace");
      assert.deepEqual(actual.map((event) => event.id).sort(), ["left", "right"]);
      const changesByStream = concurrent.filter((event) => event.type === "stream:changes");
      assert.deepEqual(changesByStream.map((event) => event.id).sort(), ["left", "right"]);
      for (const event of changesByStream) assert.deepEqual(event.paths, ["module/worker-edit.txt"]);
      for (const event of actual) {
        assert.ok(event.worktree);
        assert.equal(readFileSync(join(event.worktree.workspace, "worker-edit.txt"), "utf8"), event.id);
      }
      assert.equal(existsSync(join(workspace, "worker-edit.txt")), false);
      assert.equal(git(repo, "status", "--short"), changes);
      assert.equal(concurrent.at(-1)?.summary?.includes("fixture run summary"), true);

      const events = readEvents(run([
        "Analyze the project", "--workspace", workspace, "--isolate-streams",
        "--workers", "2", "--streams", "2", "--dry-run", "--jsonl",
      ], env));
      const streams = events.filter((event) => event.type === "stream:workspace");
      assert.equal(streams.length, 2);
      assert.equal(new Set(streams.map((event) => event.id)).size, 2);
      const checkouts = [events[0].worktree, ...streams.map((event) => event.worktree)];
      assert.equal(new Set(checkouts.map((worktree) => worktree?.root)).size, 3);
      for (const worktree of checkouts) {
        assert.ok(worktree);
        assert.equal(worktree.baseCommit, head);
        assert.equal(git(worktree.root, "branch", "--show-current"), worktree.branch);
        assert.equal(readFileSync(join(worktree.workspace, "tracked.txt"), "utf8"), "committed content");
      }
      assert.ok(checkouts[1] && checkouts[2]);
      writeFileSync(join(checkouts[1].workspace, "tracked.txt"), "first stream's edit");
      assert.equal(readFileSync(join(checkouts[2].workspace, "tracked.txt"), "utf8"), "committed content");
      assert.match(events.at(-1)?.summary ?? "", new RegExp(checkouts[1].branch));
      assert.equal(readFileSync(tracked, "utf8"), "local content");
      assert.equal(git(repo, "status", "--short"), changes);
    } finally {
      if (dirname(dir) === realpathSync(tmpdir()) && basename(dir).startsWith(prefix)) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it("拒绝包含未知依赖的 YAML 工作流", () => {
    withYaml(`
version: 1
goal: Review the example change
tasks:
  - id: verify
    role: qa
    prompt: Check the tests
    dependsOn: [missing]
`, (path) => {
      assert.throws(
        () => run(["workflow", "validate", path]),
        (err: unknown) => {
          const failure = err as { status: number; stderr: string };
          assert.equal(failure.status, 1);
          assert.match(failure.stderr, /verify.*missing/);
          return true;
        },
      );
    });
  });

  it("从检查点恢复已成功任务并保留原记录", () => {
    const example = join(root, "examples/review-workflow.yaml");
    withYaml("unused", (path) => {
      const checkpoint = join(dirname(path), "session.json");
      const args = ["workflow", "run", example, "--dry-run", "--jsonl"];
      try {
        const initial = readEvents(run([...args, "--checkpoint", checkpoint]));
        assert.equal(initial.at(-1)?.outcome, "succeeded");
        const original = readFileSync(checkpoint, "utf8");
        const resumed = readEvents(run([...args, "--resume", checkpoint]));
        assert.equal(resumed.at(-1)?.outcome, "succeeded");
        assert.equal(resumed.filter((event) => event.type === "boss:log" && event.line?.includes("从检查点恢复任务")).length, 3);
        assert.equal(resumed.some((event) => event.type === "panel:status" && event.status === "running"), false);
        assert.equal(readFileSync(checkpoint, "utf8"), original);
        const continuation = JSON.parse(readFileSync(`${checkpoint}.next`, "utf8"));
        assert.equal(continuation.state, "succeeded");
        assert.equal(continuation.resumedFrom, checkpoint);
      } finally {
        rmSync(checkpoint, { force: true });
        rmSync(`${checkpoint}.next`, { force: true });
      }
    });
  });

  it("命令后端失败后只重跑未成功任务并恢复前置输出", () => {
    withYaml(`
version: 1
goal: Verify checkpoint outputs through a command worker
tasks:
  - { id: produce, role: architect, prompt: Produce the checkpoint fixture output }
  - { id: verify, role: qa, prompt: Verify the checkpoint context, dependsOn: [produce] }
`, (path) => {
      const dir = dirname(path);
      const checkpoint = join(dir, "session.json");
      const config = join(dir, "backends.json");
      const files = [config, checkpoint, `${checkpoint}.next`, join(dir, "attempted.txt")];
      writeFileSync(config, fixtureBackendConfig());
      const args = ["workflow", "run", path, "--config", config, "--jsonl"];
      try {
        assert.throws(() => run([...args, "--workspace", dir, "--checkpoint", checkpoint]), (err: unknown) => {
          const failure = err as { status: number; stdout: string };
          assert.equal(failure.status, 1);
          const events = readEvents(failure.stdout);
          assert.equal(events[0].backend, "command");
          assert.equal(events.at(-1)?.outcome, "failed");
          assert.match(events.at(-1)?.summary ?? "", /deliberate first attempt failure/);
          return true;
        });
        const state = JSON.parse(readFileSync(checkpoint, "utf8"));
        assert.deepEqual(state.completed.map((result: { taskId: string }) => result.taskId), ["produce"]);

        const resumed = readEvents(run([...args, "--resume", checkpoint]));
        assert.deepEqual(resumed.filter((e) => e.type === "panel:status" && e.status === "running").map((e) => e.id), ["verify"]);
        assert.ok(resumed.some((event) => event.line === "checkpoint predecessor verified"));
        assert.equal(resumed.at(-1)?.outcome, "succeeded");
      } finally {
        for (const file of files) rmSync(file, { force: true });
      }
    });
  });

  it("T2-4: 拒绝无效任务 q（exit 2）", () => {
    let code = 0;
    try {
      run(["run", "q"]);
    } catch (e: unknown) {
      const err = e as { status?: number; stderr?: string; stdout?: string };
      code = err.status ?? 1;
      const out = `${err.stdout ?? ""}${err.stderr ?? ""}`;
      assert.match(out, /任务描述过短或无效/);
    }
    assert.equal(code, 2);
  });
});
