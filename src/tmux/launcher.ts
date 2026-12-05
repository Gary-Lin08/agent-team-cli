import { execFileSync, execSync } from "node:child_process";
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import type { EventBus, BusEvent } from "../events/bus.js";

function findExecutable(name: string): string | null {
  try {
    const lookup = process.platform === "win32" ? "where.exe" : "which";
    return execFileSync(lookup, [name], {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).split(/\r?\n/)[0].trim() || null;
  } catch {
    return null;
  }
}

export function findTmux(): string | null {
  return findExecutable("tmux");
}

export function findAgentCli(): string | null {
  return findExecutable("agent");
}

/** 在新终端窗口 attach tmux（macOS）；失败时返回 false，需用户手动 attach */
export function openTmuxAttachInNewTerminal(sessionName: string): boolean {
  if (process.platform !== "darwin") return false;
  const cmd = `tmux attach -t ${sessionName}`;
  const escaped = cmd.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  try {
    execSync(
      `osascript -e 'tell application "Terminal" to do script "${escaped}"'`,
      { stdio: "ignore" },
    );
    return true;
  } catch {
    return false;
  }
}

function printTmuxSessionHint(
  sessionName: string,
  options?: { openedExternal?: boolean },
): void {
  console.log();
  console.log(`tmux 分屏会话: ${sessionName}`);
  if (options?.openedExternal) {
    console.log("已在新 Terminal 窗口打开分屏（每个 Agent 一个窗格，实时 tail 日志）");
  } else {
    console.log("当前窗口仍是 REPL / 主进程，分屏在 tmux 会话里，需要 attach 才能看到：");
    console.log(`  tmux attach -t ${sessionName}`);
    console.log("脱离分屏（任务继续跑）: Ctrl+B 然后 D");
  }
  console.log();
}

export class TmuxLauncher {
  private sessionName: string;
  private workDir: string;

  constructor(sessionId: string) {
    this.sessionName = `agent-team-${sessionId}`;
    this.workDir = join("/tmp", this.sessionName);
  }

  setup(leadPanelId = "boss"): void {
    mkdirSync(this.workDir, { recursive: true });
    writeFileSync(
      join(this.workDir, `${leadPanelId}.log`),
      `[${leadPanelId}] 会话启动\n`,
    );
  }

  getWorkDir(): string {
    return this.workDir;
  }

  getSessionName(): string {
    return this.sessionName;
  }

  logPath(panelId: string): string {
    return join(this.workDir, `${panelId}.log`);
  }

  createSession(panelIds: string[], leadPanelId = "boss", leadLabel = "Boss"): void {
    const tmux = findTmux();
    if (!tmux) throw new Error("未找到 tmux，请安装: brew install tmux");

    for (const id of [leadPanelId, ...panelIds]) {
      writeFileSync(this.logPath(id), `[${id}] 等待任务...\n`);
    }

    execSync(`${tmux} new-session -d -s ${this.sessionName}`, {
      stdio: "ignore",
    });

    execSync(
      `${tmux} send-keys -t ${this.sessionName} "echo '=== ${leadLabel} ===' && tail -f ${this.logPath(leadPanelId)}" Enter`,
      { stdio: "ignore" },
    );

    for (const id of panelIds) {
      execSync(
        `${tmux} split-window -t ${this.sessionName} -h "echo '=== ${id} ===' && tail -f ${this.logPath(id)}"`,
        { stdio: "ignore" },
      );
    }

    execSync(`${tmux} select-layout -t ${this.sessionName} tiled`, {
      stdio: "ignore",
    });
  }

  attachBus(bus: EventBus, leadPanelId = "boss"): () => void {
    const handler = (event: BusEvent) => {
      if (event.type === "boss:log" || event.type === "boss:status") {
        const line =
          event.type === "boss:log" ? event.line : `[状态] ${event.message}`;
        appendFileSync(this.logPath("boss"), `${line}\n`);
      }
      if (event.type === "coordinator:log" || event.type === "coordinator:status") {
        const line =
          event.type === "coordinator:log"
            ? event.line
            : `[状态] ${event.message}`;
        appendFileSync(this.logPath(leadPanelId), `${line}\n`);
      }
      if (event.type === "panel:append") {
        appendFileSync(this.logPath(event.id), `${event.line}\n`);
      }
      if (event.type === "panel:status") {
        appendFileSync(
          this.logPath(event.id),
          `[状态变更] ${event.status}\n`,
        );
      }
      if (event.type === "done") {
        appendFileSync(
          this.logPath(leadPanelId),
          `\n=== ${event.outcome === "failed" ? "失败" : "完成"} ===\n${event.summary.slice(0, 1000)}\n`,
        );
      }
    };
    bus.on("event", handler);
    return () => bus.off("event", handler);
  }

  attach(): void {
    const tmux = findTmux();
    if (!tmux) return;
    try {
      execSync(`${tmux} attach-session -t ${this.sessionName}`, {
        stdio: "inherit",
      });
    } catch {
      // user detached with Ctrl+B D
    }
  }

  destroy(): void {
    const tmux = findTmux();
    if (!tmux) return;
    try {
      execSync(`${tmux} kill-session -t ${this.sessionName}`, {
        stdio: "ignore",
      });
    } catch {
      // already gone
    }
  }
}

export async function runTmuxMode(options: {
  userTask: string;
  config: import("../config.js").AppConfig;
  workspace: string;
  bus: EventBus;
  dryRun?: boolean;
  maxConcurrent?: number;
}): Promise<string> {
  const { userTask, config, workspace, bus, dryRun } = options;
  const sessionId = Date.now().toString(36);
  const launcher = new TmuxLauncher(sessionId);
  launcher.setup();

  const { Director } = await import("../boss/director.js");
  const director = new Director();

  const plan = (await import("../boss/task-schema.js")).buildDefaultPlan(
    userTask,
  );
  const panelIds = plan.tasks.map((t) => t.id);

  launcher.createSession(panelIds);
  const detachBus = launcher.attachBus(bus);

  bus.emitEvent({
    type: "boss:log",
    line: `tmux 会话: ${launcher.getSessionName()}`,
  });
  bus.emitEvent({
    type: "boss:log",
    line: `日志目录: ${launcher.getWorkDir()}`,
  });
  bus.emitEvent({
    type: "boss:log",
    line: `attach: tmux attach -t ${launcher.getSessionName()}`,
  });

  console.log(`\ntmux 会话已创建: ${launcher.getSessionName()}`);
  const opened = openTmuxAttachInNewTerminal(launcher.getSessionName());
  printTmuxSessionHint(launcher.getSessionName(), { openedExternal: opened });

  try {
    const summary = await director.run({
      userTask,
      config,
      workspace,
      bus,
      dryRun,
      maxConcurrent: options.maxConcurrent ?? config.workers.maxConcurrent,
    });
    return summary;
  } finally {
    detachBus();
  }
}

const COORDINATOR_ID = "multitask-coordinator";

export async function runMultitaskTmuxMode(options: {
  goal: string;
  config: import("../config.js").AppConfig;
  workspace: string;
  bus: EventBus;
  dryRun?: boolean;
  maxConcurrent?: number;
  maxStreams?: number;
  createStreamWorkspace?: import("../multitask/coordinator.js").MultitaskOptions["createStreamWorkspace"];
}): Promise<string> {
  const { goal, config, workspace, bus, dryRun } = options;
  const sessionId = Date.now().toString(36);
  const launcher = new TmuxLauncher(sessionId);
  launcher.setup(COORDINATOR_ID);

  const { MultitaskCoordinator } = await import("../multitask/coordinator.js");
  const coordinator = new MultitaskCoordinator();

  const plan = (
    await import("../multitask/schema.js")
  ).buildDefaultMultitaskPlan(
    goal,
    options.maxStreams ?? config.multitask?.maxStreams ?? 6,
  );
  const panelIds = plan.streams.map((s) => s.id);

  launcher.createSession(panelIds, COORDINATOR_ID, "Multitask Coordinator");
  const detachBus = launcher.attachBus(bus, COORDINATOR_ID);

  bus.emitEvent({
    type: "coordinator:log",
    line: `tmux 会话: ${launcher.getSessionName()}`,
  });
  bus.emitEvent({
    type: "coordinator:log",
    line: `attach: tmux attach -t ${launcher.getSessionName()}`,
  });

  console.log(`\ntmux Multitask 会话: ${launcher.getSessionName()}`);
  const opened = openTmuxAttachInNewTerminal(launcher.getSessionName());
  printTmuxSessionHint(launcher.getSessionName(), { openedExternal: opened });

  try {
    return await coordinator.run({
      goal,
      config,
      workspace,
      bus,
      dryRun,
      maxConcurrent: options.maxConcurrent ?? config.workers.maxConcurrent,
      maxStreams: options.maxStreams,
      createStreamWorkspace: options.createStreamWorkspace,
    });
  } finally {
    detachBus();
  }
}
