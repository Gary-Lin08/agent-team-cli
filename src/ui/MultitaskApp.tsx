import React, { useEffect, useState } from "react";
import { Box, Text, useInput, useApp } from "ink";
import type { EventBus, PanelState } from "../events/bus.js";
import type { BusEvent } from "../events/bus.js";
import { WorkerPanel } from "./App.js";

const COORDINATOR_ID = "multitask-coordinator";

interface CoordinatorPanelProps {
  status: string;
  logs: string[];
  goal: string;
  progress: { completed: number; total: number };
  panel?: PanelState;
  maxLines?: number;
}

function CoordinatorPanel({
  status,
  logs,
  goal,
  progress,
  panel,
  maxLines = 6,
}: CoordinatorPanelProps) {
  const pct =
    progress.total > 0
      ? Math.round((progress.completed / progress.total) * 100)
      : 0;
  const panelLines = panel?.lines.slice(-maxLines) ?? [];
  const recentLogs = logs.slice(-3);

  return (
    <Box
      flexDirection="column"
      borderStyle="double"
      borderColor="magenta"
      paddingX={1}
      marginBottom={1}
    >
      <Text bold color="magenta">
        ⚡ 多任务协调员 Multitask Coordinator
      </Text>
      <Text>
        Goal: {goal.slice(0, 50)}
        {goal.length > 50 ? "..." : ""}
      </Text>
      <Text>
        状态: {status} | 并行进度: {progress.completed}/{progress.total} ({pct}
        %)
      </Text>
      {recentLogs.map((line, i) => (
        <Text key={`log-${i}`} dimColor>
          {line.slice(0, 110)}
        </Text>
      ))}
      {panelLines.map((line, i) => (
        <Text key={`panel-${i}`} color="magenta">
          {line.slice(0, 110)}
        </Text>
      ))}
    </Box>
  );
}

interface MultitaskAppProps {
  bus: EventBus;
  goal: string;
  onDone: (summary: string) => void;
  logLines?: number;
}

export function MultitaskApp({
  bus,
  goal,
  onDone,
  logLines = 8,
}: MultitaskAppProps) {
  const { exit } = useApp();
  const [status, setStatus] = useState("初始化");
  const [coordLogs, setCoordLogs] = useState<string[]>([]);
  const [coordinatorPanel, setCoordinatorPanel] = useState<
    PanelState | undefined
  >();
  const [workerPanels, setWorkerPanels] = useState<PanelState[]>([]);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [focusIndex, setFocusIndex] = useState(0);
  const [summary, setSummary] = useState<string | null>(null);

  useEffect(() => {
    const handler = (event: BusEvent) => {
      switch (event.type) {
        case "coordinator:status":
          setStatus(event.message);
          break;
        case "coordinator:log":
          setCoordLogs((prev) => [...prev, event.line]);
          break;
        case "panel:upsert":
          if (event.panel.id === COORDINATOR_ID) {
            setCoordinatorPanel(event.panel);
          } else {
            setWorkerPanels((prev) => {
              const idx = prev.findIndex((p) => p.id === event.panel.id);
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = event.panel;
                return next;
              }
              return [...prev, event.panel];
            });
          }
          break;
        case "panel:status":
          if (event.id === COORDINATOR_ID) {
            setCoordinatorPanel((prev) =>
              prev ? { ...prev, status: event.status } : prev,
            );
          } else {
            setWorkerPanels((prev) =>
              prev.map((p) =>
                p.id === event.id ? { ...p, status: event.status } : p,
              ),
            );
          }
          break;
        case "panel:append":
          if (event.id === COORDINATOR_ID) {
            setCoordinatorPanel((prev) =>
              prev
                ? { ...prev, lines: [...prev.lines, event.line] }
                : prev,
            );
          } else {
            setWorkerPanels((prev) =>
              prev.map((p) =>
                p.id === event.id
                  ? { ...p, lines: [...p.lines, event.line] }
                  : p,
              ),
            );
          }
          break;
        case "progress":
          setProgress({
            completed: event.completed,
            total: event.total,
          });
          break;
        case "done":
          setSummary(event.summary);
          onDone(event.summary);
          break;
        case "error":
          setCoordLogs((prev) => [...prev, `[错误] ${event.message}`]);
          break;
      }
    };

    bus.on("event", handler);
    return () => {
      bus.off("event", handler);
      return;
    };
  }, [bus, onDone]);

  useInput(
    (input, key) => {
      if (input === "q" || (key.ctrl && input === "c")) exit();
      if (input >= "1" && input <= "9") {
        const idx = parseInt(input, 10) - 1;
        if (idx < workerPanels.length) setFocusIndex(idx);
      }
    },
    { isActive: Boolean(process.stdin.isTTY) },
  );

  const rows: PanelState[][] = [];
  for (let i = 0; i < workerPanels.length; i += 2) {
    rows.push(workerPanels.slice(i, i + 2));
  }

  return (
    <Box flexDirection="column">
      <CoordinatorPanel
        status={status}
        logs={coordLogs}
        goal={goal}
        progress={progress}
        panel={coordinatorPanel}
      />
      <Box marginBottom={1}>
        <Text bold color="yellow">
          ── 并行 Workers ({workerPanels.length} 路) ──
        </Text>
      </Box>
      {rows.map((row, ri) => (
        <Box key={ri} flexDirection="row" marginBottom={1}>
          {row.map((panel, ci) => {
            const globalIdx = ri * 2 + ci;
            return (
              <WorkerPanel
                key={panel.id}
                panel={panel}
                focused={globalIdx === focusIndex}
                maxLines={logLines}
              />
            );
          })}
        </Box>
      ))}
      {summary && (
        <Box borderStyle="round" borderColor="green" paddingX={1}>
          <Text color="green" wrap="wrap">
            {summary.slice(0, 300)}
            {summary.length > 300 ? "..." : ""}
          </Text>
        </Box>
      )}
      <Box marginTop={1}>
        <Text dimColor>
          Multitask 模式 | 按 q 退出 | 按 1-{workerPanels.length} 聚焦 worker
        </Text>
      </Box>
    </Box>
  );
}
