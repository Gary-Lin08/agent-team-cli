import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatError } from "../../src/lib/format-error.js";

describe("format-error", () => {
  it("T9-1: Error 对象格式化", () => {
    assert.equal(formatError(new Error("hello")), "hello");
  });

  it("T9-2: 长消息截断", () => {
    const long = "x".repeat(600);
    const out = formatError(new Error(long));
    assert.ok(out.length < 600);
    assert.match(out, /…$/);
  });

  it("T9-3: 非 Error 值", () => {
    assert.equal(formatError("plain"), "plain");
  });
});
