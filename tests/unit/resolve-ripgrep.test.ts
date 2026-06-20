import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { resolveRipgrepPath } from "../../src/lib/resolve-ripgrep.js";

test("resolveRipgrepPath finds bundled @cursor/sdk platform rg", () => {
  const startDirs = [join(import.meta.dirname, "..", "..")];
  const path = resolveRipgrepPath({ startDirs });
  assert.ok(path, "expected a ripgrep path");
  assert.ok(existsSync(path!), path!);
  assert.match(path!, /[/\\]rg(\.exe)?$/);
});

test("resolveRipgrepPath prefers CURSOR_RIPGREP_PATH when executable", () => {
  const bundled = resolveRipgrepPath({
    startDirs: [join(import.meta.dirname, "..", "..")],
  });
  assert.ok(bundled);

  const prev = process.env.CURSOR_RIPGREP_PATH;
  process.env.CURSOR_RIPGREP_PATH = bundled!;
  try {
    assert.equal(
      resolveRipgrepPath({ startDirs: ["/nonexistent"] }),
      bundled,
    );
  } finally {
    if (prev === undefined) delete process.env.CURSOR_RIPGREP_PATH;
    else process.env.CURSOR_RIPGREP_PATH = prev;
  }
});
