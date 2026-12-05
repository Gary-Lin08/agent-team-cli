# Multi-agent coding tools and the Agent Team roadmap

Reviewed December 5, 2026. Scope includes terminal and developer-tool workflows that delegate coding tasks to multiple agents. The comparison uses publicly documented capabilities and repository evidence. It does not rank model quality, market share, price, or time to merge from vendor claims.

## What users can expect today

| Product | Documented workflow | Implication for Agent Team |
| --- | --- | --- |
| Cursor Agents | Runs agents across local checkouts, worktrees, remote SSH and cloud environments. `/best-of-n` uses isolated worktrees to compare attempts. | Parallel panes are table stakes. An opt-in isolated checkout gives developers a safer place to try a change. [Cursor 3 changelog](https://cursor.com/changelog/3-0) |
| Claude Code Agent Teams | Experimental teams have a shared task list, peer messaging, optional plan approval, and quality-gate hooks. Terminal splits and in-process views are available. The docs call out limits around resumption and shutdown. | A terminal UI alone is a weak differentiator. A reviewable workflow file and clear failure outcomes give a team something it can test and reuse. [Claude Code Agent Teams](https://code.claude.com/docs/en/agent-teams) |
| OpenAI Codex | Subagents support delegation. Worktrees isolate repository changes. `codex exec` can stream JSONL for scripts and evals. | Headless output should be a documented, versioned interface. Keep the orchestration model independent of whichever backend is eventually selected. [Subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents), [Worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees), [Codex evals](https://developers.openai.com/blog/eval-skills) |
| GitHub Copilot | `/plan` helps shape the breakdown and `/fleet` can dispatch independent subtasks. Cloud agents have a GitHub-native branch and pull-request workflow. | Integration with existing review and CI workflows matters more than a standalone activity feed. Reliable status and exit codes are a useful first step. [Delegation and fleet](https://docs.github.com/en/copilot/concepts/agent-capabilities/choosing-and-delegating-agent-work/delegating-and-parallelizing-work-with-agents), [Copilot agents](https://docs.github.com/en/copilot/concepts/agent-capabilities/about-agents/about-github-copilot-agents) |
| Microsoft Conductor | Defines version-controlled YAML workflows with validation, conditional routing, human gates, execution limits, fleet monitoring, and OpenTelemetry. | This is the closest reference for workflow authoring. Agent Team can make a common role-based workflow easier to start with a small schema, bundled roles and an API-key-free simulation. [Conductor repository and CLI examples](https://github.com/microsoft/conductor) |
| Agent Orchestrator | Manages coding agents in isolated worktrees, with a UI for sessions and pull requests. Its documented workflow routes CI failures and review feedback to agents. | Track isolated changes through review. Worktree creation is only a first step. Conflict handling, explicit selection of results and provider adapters are separate work. [Current repository](https://github.com/OrchestratorInc/agent-orchestrator), [Original release write-up](https://composio.dev/blog/the-self-improving-ai-system-that-built-itself) |
| OpenHands | Offers a headless CLI, conversation resumption, and workspace implementations spanning local, Docker and remote execution. SDK docs cover persistence, metrics and tracing. | Resume should restore verifiable task state and outputs. Git worktrees address edit conflicts and provide no process isolation. [CLI](https://www.openhands.dev/product/cli), [SDK architecture](https://docs.openhands.dev/sdk/arch/overview) |

## Product focus

Serve maintainers who already review changes in Git and want to run the same developer, QA and review process from a terminal or CI. Keep the first run usable locally without an API key. Make the workflow visible before workers start, preserve ownership of the resulting changes, and make failures easy to detect.

At the starting revision, Agent Team provides an automatically planned Boss pipeline, Multitask fan-out, Ink/tmux/text views and a Cursor SDK runtime. Plugin installation into other hosts provides entry points to the same runtime. It does not provide interchangeable providers. The separate Web demo uses simulated conversations and does not report CLI runs.

| Priority | Gap in the starting revision | Acceptance criteria |
| --- | --- | --- |
| P0 | Model-generated plans are hard to review and repeat. | Validate a project-owned YAML file before execution. Show the dependency structure, reject invalid roles and graphs, and allow the same plan to run in dry-run mode and with real workers. |
| P0 | Downstream stages can run after a prerequisite returns an error, and a failed worker can leave the CLI successful. | A failed branch blocks its dependents, independent tasks finish, and the CLI returns a failure code. The summary reports task outcomes without relying on model wording. |
| P0 | Text progress is awkward to consume from scripts. | Stream a documented JSONL format with monotonic sequence numbers, stable task identifiers and a terminal outcome for standard supported runs. Shell redirection provides a portable run artifact. |
| P1 | Agents can edit the same checkout. | An explicit worktree option protects the caller's working files. Report the checkout path and keep changes available for review. Per-stream isolation and change collection require a separate design. |
| P1 | Runs lack restart and provider boundaries. | Store task graph and outcomes with a schema version. Validate target commit and configuration at resume. Exercise two provider adapters against the same dry-run and failure contract before calling them interchangeable. |
| P2 | Teams cannot see which policy, review step or environment caused a delay. | Add time limits, opt-in human gates and durable run exports. Evaluate a real run viewer once the event schema and restart semantics have stabilized. |

## How to measure progress

- Time to first reproducible run. Start with a clean Windows, macOS or Linux checkout and a fixture workflow. Stop when a new user can run validation, dry-run and inspect the outcome.
- Failure behavior. Inject one failed task into a branched graph. Check that only its dependents are blocked, the independent branch reports its result, and the process returns a failure code.
- Workspace safety. Run an isolated task with existing staged, unstaged and untracked changes in the source checkout. Check their contents and Git status before and after the run.
- Provider parity. Use the same small refactor and test fixtures for each backend. Record attributable latency, reported failures and whether changed files and validation results are easy to find.
