import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Director } from "../../src/boss/director.js";
import { EventBus } from "../../src/events/bus.js";
import { loadConfig } from "../../src/config.js";

describe("director validation gate", () => {
  it("T5-13: 拒绝 q 且不派发子任务", async () => {
    const bus = new EventBus();
    const events: Array<{ type: string; message?: string; summary?: string }> =
      [];
    let panelUpserts = 0;
    bus.on("event", (e) => {
      if (e.type === "panel:upsert") panelUpserts++;
      if (
        e.type === "boss:status" ||
        e.type === "boss:log" ||
        e.type === "done"
      ) {
        events.push(e);
      }
    });

    const director = new Director();
    const summary = await director.run({
      userTask: "q",
      config: loadConfig(),
      workspace: process.cwd(),
      bus,
      dryRun: true,
    });

    assert.match(summary, /任务无效/);
    assert.match(summary, /too_short|已拒绝派发/);
    assert.equal(director.getResults().size, 0);
    assert.ok(events.some((e) => e.type === "done"));
    assert.equal(panelUpserts, 0, "无效任务不应创建工人面板");
  });

  it("禁用角色后仍按依赖顺序执行其余角色", async () => {
    const bus = new EventBus();
    const started: string[] = [];
    bus.on("event", (event) => {
      if (event.type === "panel:status" && event.status === "running") {
        started.push(event.id);
      }
    });
    const config = loadConfig();
    config.roles.enabled = ["architect", "qa"];

    await new Director().run({
      userTask: "测试默认流水线",
      config,
      workspace: process.cwd(),
      bus,
      dryRun: true,
    });

    assert.deepEqual(started, ["task-architect", "task-qa"]);
  });

  it("阻止失败任务的依赖者，同时让独立任务完成", async () => {
    const bus = new EventBus();
    const started: string[] = [];
    const director = new Director(async (task) => {
      started.push(task.id);
      if (task.role === "architect") throw new Error("worker unavailable");
      return {
        taskId: task.id,
        role: task.role,
        status: "finished",
        output: "ok",
      };
    });
    const config = loadConfig();
    config.roles.enabled = ["architect", "ui-designer", "qa"];

    const summary = await director.run({
      userTask: "检查登录页",
      config,
      workspace: process.cwd(),
      bus,
      dryRun: true,
    });

    assert.deepEqual(started, ["task-architect", "task-ui"]);
    assert.equal(director.getResults().get("task-architect")?.status, "error");
    assert.equal(director.getResults().get("task-ui")?.status, "finished");
    assert.equal(director.getResults().get("task-qa")?.status, "blocked");
    assert.equal(bus.getPanel("task-qa")?.status, "blocked");
    assert.equal(bus.getOutcome(), "failed");
    assert.match(summary, /worker unavailable/);
  });

  it("T5-14: 拒绝 quit 占位", async () => {
    const bus = new EventBus();
    const director = new Director();
    const summary = await director.run({
      userTask: "quit",
      config: loadConfig(),
      workspace: process.cwd(),
      bus,
      dryRun: true,
    });

    assert.match(summary, /任务无效/);
    assert.equal(director.getResults().size, 0);
  });
});
