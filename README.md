# agent-team-cli

<a href="https://github.com/Gary-Lin08/agent-team-cli/actions/workflows/ci.yml"><img src="https://github.com/Gary-Lin08/agent-team-cli/actions/workflows/ci.yml/badge.svg" alt="CI" /></a> &nbsp;<sub>TypeScript · Node ≥ 22.13 · Ink / tmux · MIT</sub>

A multi-agent, split-screen CLI powered by the [Cursor SDK](https://github.com/cursor/cursor). It works like Cursor's `agent`: type a task and it runs. There are two modes, a **Boss pipeline** (architect, then UI, then developer, then QA, then reviewer) and **Multitask**, which runs streams truly in parallel. Every agent streams live into its own pane.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/agents-dark.r2.svg">
  <img src="docs/assets/agents-light.r2.svg" width="100%" alt="Architecture: routeTask splits into the Boss pipeline and a Multitask fan-out; both stream into an EventBus">
</picture>

<sub><b>Figure 1.</b> <i>One prompt, many agents, one screen.</i> The Boss pipeline handles feature work; Multitask fans out across a repository. Both stream into one event bus.</sub>


## Demo

### Ink split-pane TUI (default)

The Boss pipeline dispatches agents stage by stage, and each role's output streams into its own panel:

![Ink split-pane TUI: Boss pipeline with live multi-panel output](./docs/assets/demo-ink-tui.png)

```bash
agent-team "add a login page to the project"
# or try it without an API key
agent-team "add a login page to the project" --dry-run
```

### Interactive REPL and command menu

Inside the REPL, type `/` and press Enter to open the menu. From there you can switch parallel mode, tmux, workspace, and more:

![REPL with slash-command menu](./docs/assets/demo-repl-menu.png)

```bash
agent-team
# agent-team [run] › /
# pick /parallel, /tmux, /workspace ...
# agent-team [mt] › analyze the backend and web modules in parallel
```

### tmux split

Each agent gets its own pane, and `tail -f` follows its log live. On macOS a new Terminal window opens automatically:

![tmux split: multiple Multitask streams in parallel](./docs/assets/demo-tmux-split.png)

```bash
agent-team -p --tmux "analyze backend, web and api in parallel"
# attach manually: tmux attach -t agent-team-xxxxxx
```

### One-liners

```bash
# Boss pipeline (architect → UI → dev → QA → review)
agent-team "add a login page to the project"

# Multitask, truly parallel
agent-team -p "analyze the whole monorepo in parallel"

# set a working directory and dry-run
agent-team "analyze the project structure" --workspace ./my-app --dry-run
```

<details>
<summary>Sample dry-run output (click to expand)</summary>

```text
[Boss] Task received: add a login page to the project
[Boss] Planned 5 subtasks: default pipeline: architecture → development → test + review
[Boss] Running 2 tasks in parallel: task-architect, task-ui
[task-architect] [sim] Architect is working...
[task-ui]       [sim] UI designer is working...
[task-dev]      [sim] Developer is working...
[Boss] Aggregating results...
```

</details>

## Features

- **Boss pipeline.** Architect, UI, developer, QA and reviewer, dispatched in stages by dependency.
- **Multitask parallelism.** A coordinator splits a large goal into several streams that analyze or execute at the same time.
- **Ink split-pane TUI.** Live multi-panel output inside your terminal (the default).
- **tmux split.** Every worker gets its own pane (`--tmux`).
- **Interactive REPL.** Type `/` for a command menu, just like the Cursor CLI.
- **dry-run.** Runs the whole flow with simulated output, no API key needed.
- **Cross-host plugin.** One `plugin/` package plugs into Cursor, Claude Code and Codex (Skill, MCP and slash commands).

## Quick start

### 1. Clone and install

```bash
git clone https://github.com/Gary-Lin08/agent-team-cli.git
cd agent-team-cli
npm install
npm run build
npm run install:global
```

Make sure `~/.local/bin` is on your PATH (add it to `~/.zshrc` or `~/.bashrc`):

```bash
export PATH="$HOME/.local/bin:$PATH"
```

### 2. Set an API key (optional)

Get a key from [Cursor Settings](https://cursor.com/settings):

```bash
export CURSOR_API_KEY="your_key_here"
# or copy .env.example to .env and source it
```

> Without a key, it runs in **dry-run** mode automatically, which is good for trying out the flow locally.

### 3. Check your environment

```bash
agent-team doctor
```

### 4. Install the plugin (Cursor / Claude / Codex)

```bash
agent-team plugin install
# or install into a single host:
# agent-team plugin install -t cursor
# agent-team plugin install -t claude
# agent-team plugin install -t codex
```

See [PLUGIN.md](./PLUGIN.md) for details.

### 5. Run

```bash
# interactive mode (recommended)
agent-team

# one-liner: Boss pipeline
agent-team "add a login page to the project"

# parallel mode: several Multitask streams at once
agent-team -p "analyze the backend and web modules in parallel"

# set a working directory
agent-team "analyze the project structure" --workspace /path/to/project
```

## Command reference

| Command | Description |
|---|---|
| `agent-team` | Enter the interactive REPL |
| `agent-team "task"` | Run a task (Boss pipeline by default) |
| `agent-team -p "goal"` | Multitask parallel mode |
| `agent-team multitask "goal"` | Same as above (`mt` is an alias) |
| `agent-team doctor` | Environment check |
| `agent-team install` | Install to `~/.local/bin` |
| `agent-team roles list` | List agent roles |
| `agent-team roles show architect` | Show a role's prompt |

### Invalid tasks

Tasks that are too short or are placeholders are rejected before the pipeline starts (exit code `2`):

```bash
agent-team run "q"
# ❌ Task description too short or invalid ("q")
# exit code: 2
```

A valid task needs at least 3 characters and can't be a placeholder such as `q`, `test` or `hello`.

### Common flags

| Flag | Description |
|---|---|
| `-w, --workers <n>` | Max concurrent workers (default 3) |
| `-s, --streams <n>` | Max Multitask streams (default 6) |
| `-p, --parallel` | Enable parallel Multitask mode |
| `--workspace <path>` | Working directory |
| `--config <path>` | Custom config file |
| `--dry-run` | Force simulation (skips the real API even with a key) |
| `--tmux` | Use tmux split panes (requires tmux) |
| `-m, --mode ink\|tmux` | UI mode |

## Versioned workflows

Save a workflow alongside your project's code when the same roles and dependencies should run each time. Start with [the review workflow](examples/review-workflow.yaml).

```sh
agent-team workflow validate examples/review-workflow.yaml
agent-team workflow run examples/review-workflow.yaml --dry-run --workers 2
```

Version `1` requires a `goal` and a list of `tasks`. Each task has an `id`, a `role` from `agent-team roles list` (excluding the two coordinator roles), and a `prompt`. `dependsOn` lists predecessor IDs and defaults to `[]`. `summary` is optional. Validation prints the execution stages and rejects duplicate IDs, unknown prerequisites, cycles, and roles disabled in the selected configuration.

`workflow run` uses the terminal text interface and accepts `--workspace` and `--config`. It uses the file's task plan directly. If a worker fails, dependent tasks are blocked and independent tasks still run. The CLI exits with status `1` on failure. A run without a Cursor API key simulates worker execution.

[Competitive review and product roadmap](docs/competitive-review.md)

### CI and scripts

Add `--jsonl` to `run`, `multitask`, or `workflow run` to stream JSON Lines to `stdout` in headless mode. Redirect that stream to keep a run artifact.

```sh
agent-team workflow run examples/review-workflow.yaml --dry-run --jsonl > run.jsonl
```

Each record has `version: 1`, `runId`, a one-based `sequence`, and a `type`. The first record is `run:start` and identifies the workspace, run mode and dry-run setting. Look for `panel:status` to track tasks by ID and `progress` for counts. The last record of a completed run is `done`, with `summary` and `outcome` (`succeeded` or `failed`). A failed run exits with status `1`. Command-line and file validation can fail on `stderr` before a run starts.

### Resume a workflow

Create a checkpoint at a path in an existing directory. Agent Team writes completed task outputs after each successful task, including if another task is still running.

```sh
agent-team workflow run examples/review-workflow.yaml --dry-run --checkpoint session.json
agent-team workflow run examples/review-workflow.yaml --dry-run --resume session.json
```

Each continuation writes `<checkpoint>.next` and keeps the previous checkpoint available for inspection. Use the latest checkpoint path to continue again. Resume checks the workflow, runtime configuration, dry-run setting and original workspace directory. In a Git checkout, it also checks that the branch is unchanged and the current history still contains the saved commit. It restores successful task outputs and retries failed or unfinished tasks. Review the original workspace before retrying because an interrupted task can leave partial edits. Checkpoints contain agent outputs, so store them alongside other private run logs.

### Isolated Git checkout

Pass `--worktree` to start from the current commit in a fresh Git worktree. All workers in one run share that checkout. The source checkout retains its staged, unstaged and untracked changes. Choose a working directory tracked in `HEAD`, then install any runtime dependencies or configure local settings needed in the new checkout.

```sh
agent-team workflow run examples/review-workflow.yaml --workspace . --worktree --dry-run
```

The CLI reports the checkout path and branch. With `--jsonl`, these appear under `worktree` in `run:start`. Inspect the checkout with `git -C <path> status` or open it in your editor. Worktrees stay available after the run and can be removed with `git worktree remove <path>` once reviewed. They isolate repository edits from the original checkout and share the machine's runtime permissions.

Use `--isolate-streams` for independent parallel edits. It selects Multitask mode and creates one checkout for the coordinator and one for each stream, all based on the same commit. Each stream's path and branch are listed in the final report and in its `stream:workspace` JSONL event. The `stream:changes` event includes changed tracked paths relative to the starting commit and untracked files that Git does not ignore. Review the branches and choose which changes to integrate after the run.

```sh
agent-team multitask "Review the parser and tests independently" --isolate-streams --dry-run --jsonl
```

### Select an Agent backend

The default backend uses the Cursor SDK. To use another local agent, copy `agent-team.config.yaml`, keep the existing settings, and set `runtime.backend` to `command`. The executable receives the prompt on stdin in the task's workspace. It should return the final text on stdout and exit nonzero on failure. Agent Team uses the same backend for planning, workers and summaries. For field definitions and flags, see the [Codex non-interactive CLI reference](https://learn.chatgpt.com/docs/non-interactive-mode).

```yaml
runtime:
  cwd: "."
  settingSources: []
  backend: command
  command:
    executable: codex
    args: [exec, --sandbox, workspace-write, "-"]
    timeoutMs: 1800000
```

Use `--config ./your-config.yaml` and authenticate with the chosen tool using its own setup. For Windows, choose a native executable such as `codex.exe` or a Node executable followed by the absolute path of the CLI entry point. Use an explicit `--dry-run` to simulate work when a command backend is selected.

## Two run modes

| Mode | Triggered by | Best for |
|---|---|---|
| **Boss pipeline** | default / `agent-team "task"` | Feature work: five roles advance in dependency order |
| **Multitask parallel** | `-p`, or tasks that mention "parallel", "analyze the project", etc. | Large-repo analysis: a coordinator fans out several streams at once |

## REPL

```bash
agent-team
# › /                       ← type / and press Enter for the command menu
# › add a login page        ← or type a task and press Enter
```

Slash commands inside the REPL:

| Command | Description |
|---|---|
| `/parallel` | Switch to parallel mode |
| `/run` | Switch to pipeline mode |
| `/workers 4` | Set concurrency |
| `/streams 8` | Set stream count |
| `/dry-run` | Toggle simulation |
| `/workspace /path` | Change working directory |
| `/status` | Show current settings |
| `/quit` | Exit |

## Configuration

Default config: `agent-team.config.yaml`

```yaml
workers:
  maxConcurrent: 3
  defaultModel: composer-2.5   # Cursor SDK model ID

ui:
  mode: ink                    # ink | tmux
  refreshMs: 100
  logLines: 30

multitask:
  maxStreams: 6
  defaultParallel: 4

roles:
  enabled:
    - architect
    - ui-designer
    - developer
    - qa
    - reviewer
```

Pass a project-level config with `--config`, or drop an `agent-team.config.yaml` in your project root.

## Agent roles

| Role ID | Name | Responsibility |
|---|---|---|
| `boss` | Boss | Splits the task, orders dependencies, dispatches workers |
| `multitask-coordinator` | Coordinator | Plans parallel streams and aggregates results |
| `architect` | Architect | Technical design and module boundaries |
| `ui-designer` | UI designer | Component specs and visual structure |
| `developer` | Developer | Writes the code |
| `qa` | QA engineer | Tests and edge cases |
| `reviewer` | Reviewer | Security and quality review |

Role prompts live in `roles/*.md`; edit them as you like.

## Requirements

| Dependency | Version | Required |
|---|---|---|
| Node.js | >= 22.13 | Yes |
| CURSOR_API_KEY | — | No (dry-run without it) |
| tmux | any | No (only for `--tmux`) |
| Cursor agent CLI | — | No (optional) |

## Development

```bash
npm install
npm run dev -- "test task"     # run directly with tsx
npm run build                  # compile
npm run typecheck              # type-check
npm test                       # all tests
```

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## Troubleshooting

### `command not found: agent-team`

```bash
npm run install:global
export PATH="$HOME/.local/bin:$PATH"
```

### The header says dry-run but I set a key

Run `/status` in the REPL. If you turned on `/dry-run` manually, run it again to turn it off, or `/quit` and restart.

### Agent fails to start / ConfigurationError

Check that `defaultModel` in `agent-team.config.yaml` is valid and that `CURSOR_API_KEY` is exported. Run `agent-team doctor` to test API connectivity.

### Node ExperimentalWarning: SQLite

This comes from the `@cursor/sdk` local runtime. It's harmless and can be ignored.

## Architecture (text)

```
user input → routeTask (intent router)
               ├─ Boss pipeline → Director    → Worker × N
               └─ Multitask     → Coordinator → Stream × N
                                     ↓
                           runWorkerViaSdk (@cursor/sdk)
                                     ↓
                           EventBus → Ink / tmux / text-mode
```

## License

[MIT](./LICENSE)
