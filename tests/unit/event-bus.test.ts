import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { EventBus } from "../../src/events/bus.js";

describe("event-bus", () => {
  it("T6-1: panel upsert 与 append", () => {
    const bus = new EventBus();
    const events: string[] = [];
    bus.on("event", (e) => {
      if (e.type === "panel:append") events.push(e.line);
    });

    bus.emitEvent({
      type: "panel:upsert",
      panel: {
        id: "w1",
        role: "architect",
        label: "架构师",
        status: "idle",
        lines: [],
      },
    });
    bus.emitEvent({ type: "panel:append", id: "w1", line: "hello" });

    assert.equal(bus.getPanel("w1")?.lines.length, 1);
    assert.deepEqual(events, ["hello"]);
  });

  it("T6-2: progress 与 done 事件", () => {
    const bus = new EventBus();
    let done = false;
    bus.on("event", (e) => {
      if (e.type === "done") done = true;
    });
    bus.emitEvent({ type: "progress", completed: 2, total: 4 });
    bus.emitEvent({ type: "done", summary: "完成", outcome: "succeeded" });
    assert.equal(done, true);
    assert.equal(bus.getOutcome(), "succeeded");
  });
});
