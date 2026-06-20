import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  resolveMultitaskConcurrency,
  resolveMultitaskWorkerMode,
} from "../../src/multitask/concurrency.js";
import type { AppConfig } from "../../src/config.js";

const baseConfig: AppConfig = {
  workers: { maxConcurrent: 3, defaultModel: "composer-2.5" },
  roles: { enabled: ["architect", "developer", "qa", "reviewer", "ui-designer"] },
  ui: { mode: "ink", refreshMs: 100, logLines: 30 },
  runtime: { cwd: ".", settingSources: [] },
  multitask: {
    maxStreams: 6,
    defaultParallel: 1,
    workerMode: "prompt",
  },
};

describe("multitask-concurrency", () => {
  it("默认 Multitask 并发为 1", () => {
    assert.equal(resolveMultitaskConcurrency(baseConfig), 1);
  });

  it("--workers 可覆盖默认并发", () => {
    assert.equal(resolveMultitaskConcurrency(baseConfig, "2"), 2);
  });

  it("默认 worker 模式为 prompt", () => {
    assert.equal(resolveMultitaskWorkerMode(baseConfig), "prompt");
  });
});
