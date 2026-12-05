import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import * as z from "zod/v4";
import {
  getPackageRoot,
  listRoleFiles,
  ROLE_LABELS,
  SPECIAL_ROLE_LABELS,
} from "../config.js";

function runCli(args: string[]): { stdout: string; stderr: string; code: number } {
  const cliPath = join(getPackageRoot(), "dist/cli.js");
  const result = spawnSync(process.execPath, [cliPath, ...args], {
    encoding: "utf-8",
    env: process.env,
    timeout: 30 * 60 * 1000,
    maxBuffer: 20 * 1024 * 1024,
  });
  return {
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    code: result.status ?? 1,
  };
}

function textResult(text: string, isError = false) {
  return {
    content: [{ type: "text" as const, text }],
    isError,
  };
}

export async function startMcpServer(): Promise<void> {
  const server = new McpServer({
    name: "agent-team",
    version: "1.0.0",
  });

  server.registerTool(
    "run_pipeline",
    {
      description:
        "Run Boss five-role pipeline (architect → UI → dev → QA → review) via agent-team CLI",
      inputSchema: {
        task: z.string().describe("Task description"),
        workspace: z.string().optional().describe("Working directory"),
        workers: z.number().int().min(1).optional().describe("Max concurrent workers"),
        dry_run: z.boolean().optional().describe("Simulate without API calls"),
      },
    },
    async ({ task, workspace, workers, dry_run }) => {
      const args = [task];
      if (workspace) args.push("--workspace", workspace);
      if (workers !== undefined) args.push("--workers", String(workers));
      if (dry_run) args.push("--dry-run");
      const { stdout, stderr, code } = runCli(args);
      const body = [stdout, stderr].filter(Boolean).join("\n").trim();
      return textResult(body || "(no output)", code !== 0);
    },
  );

  server.registerTool(
    "run_parallel",
    {
      description:
        "Run Multitask parallel coordination via agent-team CLI (-p mode)",
      inputSchema: {
        goal: z.string().describe("Parallel goal / analysis target"),
        workspace: z.string().optional().describe("Working directory"),
        streams: z.number().int().min(1).optional().describe("Max streams"),
        isolate_streams: z.boolean().optional().describe("Use a separate Git worktree for each parallel stream"),
        workers: z.number().int().min(1).optional().describe("Max workers"),
        dry_run: z.boolean().optional().describe("Simulate without API calls"),
      },
    },
    async ({ goal, workspace, streams, workers, dry_run, isolate_streams }) => {
      const args = ["-p", goal];
      if (workspace) args.push("--workspace", workspace);
      if (streams !== undefined) args.push("--streams", String(streams));
      if (isolate_streams) args.push("--isolate-streams");
      if (workers !== undefined) args.push("--workers", String(workers));
      if (dry_run) args.push("--dry-run");
      const { stdout, stderr, code } = runCli(args);
      const body = [stdout, stderr].filter(Boolean).join("\n").trim();
      return textResult(body || "(no output)", code !== 0);
    },
  );

  server.registerTool(
    "doctor",
    {
      description: "Check agent-team environment (Node, API key, tmux, etc.)",
      inputSchema: {},
    },
    async () => {
      const { stdout, stderr, code } = runCli(["doctor"]);
      const body = [stdout, stderr].filter(Boolean).join("\n").trim();
      return textResult(body || "(no output)", code !== 0);
    },
  );

  server.registerTool(
    "list_roles",
    {
      description: "List available agent-team role IDs and labels",
      inputSchema: {},
    },
    async () => {
      const lines = listRoleFiles().map((role) => {
        const label =
          role in SPECIAL_ROLE_LABELS
            ? SPECIAL_ROLE_LABELS[role as keyof typeof SPECIAL_ROLE_LABELS]
            : ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role;
        return `${role}: ${label}`;
      });
      return textResult(lines.join("\n"));
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
