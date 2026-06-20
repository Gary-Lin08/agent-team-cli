import React, { useEffect, useState } from "react";
import { Box, Text, useInput, useApp } from "ink";
import type { EventBus, PanelState } from "../events/bus.js";
import type { BusEvent } from "../events/bus.js";

interface BossPanelProps {
  status: string;
  logs: string[];
  progress: { completed: number; total: number };
  taskTitle: string;
}

export function BossPanel({
  status,
  logs,
  progress,
  taskTitle,
}: BossPanelProps) {
  const recentLogs = logs.slice(-5);
  const pct =
    progress.total > 0
      ? Math.round((progress.completed / progress.total) * 100)
      : 0;

  return (
    <Box
      flexDirection="column"
      borderStyle="double"
      borderColor="cyan"
      paddingX={1}
      marginBottom={1}
    >
      <Text bold color="cyan">
        Boss 总指挥
      </Text>
      <Text>
        状态: {status} | 任务: {taskTitle.slice(0, 40)}
        {taskTitle.length > 40 ? "..." : ""}
      </Text>
      <Text>
        进度: {progress.completed}/{progress.total} ({pct}%)
      </Text>
      {recentLogs.map((line, i) => (
        <Text key={i} dimColor>
          {line.slice(0, 120)}
        </Text>
      ))}
    </Box>
  );
}

interface WorkerPanelProps {
  panel: PanelState;
  focused?: boolean;
  maxLines?: number;
}

const STATUS_ICON: Record<string, string> = {
  idle: "○",
  waiting: "◌",
  running: "▶",
  done: "✓",
  error: "✗",
};

const STATUS_COLOR: Record<string, string> = {
  idle: "gray",
  waiting: "yellow",
  running: "green",
  done: "blue",
  error: "red",
};

export function WorkerPanel({
  panel,
  focused = false,
  maxLines = 8,
}: WorkerPanelProps) {
  const icon = STATUS_ICON[panel.status] ?? "?";
  const color = STATUS_COLOR[panel.status] ?? "white";
  const lines = panel.lines.slice(-maxLines);

  return (
    <Box
      flexDirection="column"
      borderStyle="single"
      borderColor={focused ? "green" : "gray"}
      paddingX={1}
      flexGrow={1}
      minWidth={20}
    >
      <Text bold color={color as never}>
        {icon} {panel.label} ({panel.status})
      </Text>
      {lines.length === 0 ? (
        <Text dimColor>等待中...</Text>
      ) : (
        lines.map((line, i) => (
          <Text key={i} wrap="truncate">
            {line.slice(0, 100)}
          </Text>
        ))
      )}
    </Box>
  );
}

interface AppProps {
  bus: EventBus;
  taskTitle: string;
  onDone: (summary: string) => void;
  logLines?: number;
}

export function App({ bus, taskTitle, onDone, logLines = 8 }: AppProps) {
  const { exit } = useApp();
  const [status, setStatus] = useState("初始化");
  const [bossLogs, setBossLogs] = useState<string[]>([]);
  const [panels, setPanels] = useState<PanelState[]>([]);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [focusIndex, setFocusIndex] = useState(0);
  const [summary, setSummary] = useState<string | null>(null);

  useEffect(() => {
    const handler = (event: BusEvent) => {
      switch (event.type) {
        case "boss:status":
          setStatus(event.message);
          break;
        case "boss:log":
          setBossLogs((prev) => [...prev, event.line]);
          break;
        case "panel:upsert":
          setPanels((prev) => {
            const idx = prev.findIndex((p) => p.id === event.panel.id);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = event.panel;
              return next;
            }
            return [...prev, event.panel];
          });
          break;
        case "panel:status": {
          setPanels((prev) =>
            prev.map((p) =>
              p.id === event.id ? { ...p, status: event.status } : p,
            ),
          );
          break;
        }
        case "panel:append": {
          setPanels((prev) =>
            prev.map((p) =>
              p.id === event.id
                ? { ...p, lines: [...p.lines, event.line] }
                : p,
            ),
          );
          break;
        }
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
          setBossLogs((prev) => [...prev, `[错误] ${event.message}`]);
          break;
      }
    };

    bus.on("event", handler);
    return () => {
      bus.off("event", handler);
    };
  }, [bus, onDone]);

  useInput(
    (input, key) => {
      if (input === "q" || (key.ctrl && input === "c")) {
        exit();
      }
      if (input >= "1" && input <= "9") {
        const idx = parseInt(input, 10) - 1;
        if (idx < panels.length) setFocusIndex(idx);
      }
    },
    { isActive: Boolean(process.stdin.isTTY) },
  );

  const rows: PanelState[][] = [];
  for (let i = 0; i < panels.length; i += 2) {
    rows.push(panels.slice(i, i + 2));
  }

  return (
    <Box flexDirection="column">
      <BossPanel
        status={status}
        logs={bossLogs}
        progress={progress}
        taskTitle={taskTitle}
      />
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
        <Text dimColor>按 q 退出 | 按 1-{panels.length} 聚焦面板</Text>
      </Box>
    </Box>
  );
}
