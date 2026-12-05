import { randomUUID } from "node:crypto";
import type { BusEvent, EventBus } from "../events/bus.js";
import type { IsolatedWorkspace } from "../workspace/git-worktree.js";

export interface RunMetadata {
  mode: "pipeline" | "multitask";
  workspace: string;
  dryRun: boolean;
  backend: "cursor" | "command";
  worktree?: IsolatedWorkspace;
  checkpoint?: { path: string; resumedFrom?: string };
}

export function attachJsonlMode(bus: EventBus, metadata: RunMetadata): () => void {
  const runId = randomUUID();
  let sequence = 0;
  const write = (event: BusEvent | ({ type: "run:start" } & RunMetadata)) => {
    const record = { version: 1, runId, sequence: ++sequence, ...event };
    process.stdout.write(`${JSON.stringify(record)}\n`);
  };
  write({ type: "run:start", ...metadata });
  bus.on("event", write);
  return () => bus.off("event", write);
}
