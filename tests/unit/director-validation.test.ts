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
