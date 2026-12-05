import { EventEmitter } from "node:events";
import type { AnyRoleId, RoleId } from "../config.js";
import type { IsolatedWorkspace } from "../workspace/git-worktree.js";

export type AgentStatus = "idle" | "running" | "done" | "error" | "waiting" | "blocked";
export type RunOutcome = "succeeded" | "failed";

export interface PanelState {
  id: string;
  role: AnyRoleId;
  label: string;
  status: AgentStatus;
  lines: string[];
  taskId?: string;
}

export type BusEvent =
  | { type: "boss:status"; message: string }
  | { type: "boss:log"; line: string }
  | { type: "coordinator:status"; message: string }
  | { type: "coordinator:log"; line: string }
  | { type: "panel:upsert"; panel: PanelState }
  | { type: "panel:status"; id: string; status: AgentStatus }
  | { type: "panel:append"; id: string; line: string }
  | { type: "stream:workspace"; id: string; worktree: IsolatedWorkspace }
  | { type: "stream:changes"; id: string; paths: string[] }
  | { type: "progress"; completed: number; total: number }
  | { type: "done"; summary: string; outcome: RunOutcome }
  | { type: "error"; message: string };

export class EventBus extends EventEmitter {
  private panels = new Map<string, PanelState>();
  private outcome?: RunOutcome;

  emitEvent(event: BusEvent): void {
    if (event.type === "panel:upsert") {
      this.panels.set(event.panel.id, event.panel);
    } else if (event.type === "panel:status") {
      const panel = this.panels.get(event.id);
      if (panel) panel.status = event.status;
    } else if (event.type === "panel:append") {
      const panel = this.panels.get(event.id);
      if (panel) {
        panel.lines.push(event.line);
        if (panel.lines.length > 200) {
          panel.lines = panel.lines.slice(-200);
        }
      }
    } else if (event.type === "done") {
      this.outcome = event.outcome;
    }
    this.emit("event", event);
  }

  getPanels(): PanelState[] {
    return [...this.panels.values()];
  }

  getPanel(id: string): PanelState | undefined {
    return this.panels.get(id);
  }

  getOutcome(): RunOutcome {
    if (!this.outcome) throw new Error("运行结束时未收到结果");
    return this.outcome;
  }

  reset(): void {
    this.panels.clear();
    this.outcome = undefined;
    this.removeAllListeners("event");
  }
}

export const globalBus = new EventBus();
