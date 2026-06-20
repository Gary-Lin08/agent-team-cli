import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatClarifyMessage } from "../../src/validation/clarify-template.js";

describe("clarify-template", () => {
  it("T5-9: too_short 提示含任务片段", () => {
    const msg = formatClarifyMessage({
      ok: false,
      reason: "too_short",
      hint: "q",
    });
    assert.match(msg, /任务描述过短或无效/);
    assert.match(msg, /"q"/);
    assert.match(msg, /按 q 退出/);
  });

  it("T5-10: quit_key 提示区分退出快捷键", () => {
    const msg = formatClarifyMessage({
      ok: false,
      reason: "quit_key",
      hint: "quit",
    });
    assert.match(msg, /退出快捷键/);
    assert.match(msg, /"quit"/);
  });

  it("T5-11: placeholder 提示区分占位输入", () => {
    const msg = formatClarifyMessage({
      ok: false,
      reason: "placeholder",
      hint: "test",
    });
    assert.match(msg, /占位输入/);
    assert.match(msg, /"test"/);
  });

  it("T5-12: ambiguous 空 hint 显示空引号", () => {
    const msg = formatClarifyMessage({
      ok: false,
      reason: "ambiguous",
      hint: "",
    });
    assert.match(msg, /无法识别/);
    assert.match(msg, /""/);
  });
});
