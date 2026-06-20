import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateUserTask } from "../../src/validation/task-validator.js";

describe("task-validator", () => {
  it("T5-1: 拒绝过短任务 q", () => {
    const r = validateUserTask("q");
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.equal(r.reason, "too_short");
      assert.equal(r.hint, "q");
    }
  });

  it("T5-2: 拒绝 2 字符任务", () => {
    const r = validateUserTask("ab");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "too_short");
  });

  it("T5-3: 拒绝 quit/exit 占位", () => {
    const quit = validateUserTask("quit");
    assert.equal(quit.ok, false);
    if (!quit.ok) assert.equal(quit.reason, "quit_key");

    const exit = validateUserTask("exit");
    assert.equal(exit.ok, false);
    if (!exit.ok) assert.equal(exit.reason, "quit_key");
  });

  it("T5-4: 拒绝 test/hello 占位", () => {
    const test = validateUserTask("test");
    assert.equal(test.ok, false);
    if (!test.ok) assert.equal(test.reason, "placeholder");

    const hello = validateUserTask("hello");
    assert.equal(hello.ok, false);
    if (!hello.ok) assert.equal(hello.reason, "placeholder");
  });

  it("T5-5: 拒绝纯标点", () => {
    const r = validateUserTask("!!!");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "ambiguous");
  });

  it("T5-6: 拒绝空白", () => {
    const r = validateUserTask("   ");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "ambiguous");
  });

  it("T5-7: 接受正常任务并 trim", () => {
    const r = validateUserTask("  为项目增加登录页  ");
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.normalizedTask, "为项目增加登录页");
  });

  it("T5-8: 接受 3 字符合法任务", () => {
    const r = validateUserTask("加页");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "too_short");

    const ok = validateUserTask("加登录");
    assert.equal(ok.ok, true);
  });

  it("T5-15: 大小写不敏感拒绝 QUIT；Hi 因长度优先判 too_short", () => {
    const quit = validateUserTask("QUIT");
    assert.equal(quit.ok, false);
    if (!quit.ok) assert.equal(quit.reason, "quit_key");

    const hi = validateUserTask("Hi");
    assert.equal(hi.ok, false);
    if (!hi.ok) assert.equal(hi.reason, "too_short");
  });

  it("T5-16: 带前后空白仍按 trim 后规则校验", () => {
    const r = validateUserTask("  q  ");
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.equal(r.reason, "too_short");
      assert.equal(r.hint, "q");
    }
  });
});
