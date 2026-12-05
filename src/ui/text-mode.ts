import type { EventBus, BusEvent } from "../events/bus.js";

export function isInteractiveTTY(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

export function attachTextMode(
  bus: EventBus,
  mode: "pipeline" | "multitask" = "pipeline",
): () => void {
  const coordPrefix = mode === "multitask" ? "[协调员]" : "[Boss]";

  const handler = (event: BusEvent) => {
    switch (event.type) {
      case "boss:status":
        if (mode === "pipeline")
          console.log(`\n[Boss] ${event.message}`);
        break;
      case "boss:log":
        if (mode === "pipeline") console.log(`[Boss] ${event.line}`);
        break;
      case "coordinator:status":
        if (mode === "multitask")
          console.log(`\n${coordPrefix} ${event.message}`);
        break;
      case "coordinator:log":
        if (mode === "multitask")
          console.log(`${coordPrefix} ${event.line}`);
        break;
      case "panel:upsert":
        if (event.panel.role === "multitask-coordinator") {
          console.log(`\n=== 多任务协调员 ===`);
        } else {
          console.log(`\n--- ${event.panel.label} (${event.panel.id}) ---`);
        }
        break;
      case "panel:status":
        console.log(`[${event.id}] 状态 → ${event.status}`);
        break;
      case "panel:append":
        console.log(`[${event.id}] ${event.line}`);
        break;
      case "progress":
        console.log(`[进度] ${event.completed}/${event.total}`);
        break;
      case "done":
        console.log(`\n========== ${event.outcome === "failed" ? "失败" : "完成"} ==========\n${event.summary}\n`);
        break;
      case "error":
        console.error(`[错误] ${event.message}`);
        break;
    }
  };
  bus.on("event", handler);
  return () => bus.off("event", handler);
}
