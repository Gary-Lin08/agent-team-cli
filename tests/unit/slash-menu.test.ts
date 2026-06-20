import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SLASH_COMMANDS } from "../../src/commands/slash-menu.js";

describe("slash-menu", () => {
  it("T8-1: 12 条 slash 命令", () => {
    assert.equal(SLASH_COMMANDS.length, 12);
  });

  it("T8-2: 含模式/设置/会话三类", () => {
    const cats = new Set(SLASH_COMMANDS.map((c) => c.category));
    assert.ok(cats.has("模式"));
    assert.ok(cats.has("设置"));
    assert.ok(cats.has("会话"));
  });

  it("T8-3: 必含 parallel / tmux / quit", () => {
    const ids = SLASH_COMMANDS.map((c) => c.id);
    assert.ok(ids.includes("parallel"));
    assert.ok(ids.includes("tmux"));
    assert.ok(ids.includes("quit"));
  });
});
