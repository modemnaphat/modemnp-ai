# AGENTS.md

Guidance for coding agents working in this repository.

## Project Overview

`modemnp-ai` is a small Node.js/TypeScript monorepo for an agent harness. The reusable agent runtime lives in `packages/core`; `apps/cli` adapts the core runtime to readline, and `apps/vscode` adapts it to the VS Code Chat Participant API.

## Repository Layout

- `apps/cli/src/index.ts` - thin interactive CLI adapter for readline, slash commands, approval prompts, and console logging.
- `apps/cli/src/renderer.ts` - CLI event renderer using `ora` progress and `chalk` formatting.
- `apps/cli/src/formatters.ts` - CLI text formatters for command output such as `/model`, `/status`, `/tools`, and `/plan`.
- `apps/cli/src/model-picker.ts` - interactive CLI model picker used by `/model` and `/models` with Tab/arrow navigation and Enter selection.
- `apps/vscode/src/extension.ts` - VS Code chat participant adapter using `vscode.chat.createChatParticipant`.
- `apps/vscode/src/chat-renderer.ts` - VS Code chat renderer for core agent events and progress messages.
- `packages/core/src/core.ts` - reusable exports for agent/session, commands, and model selection for future UI adapters.
- `packages/core/src/agent.ts` - UI-agnostic agent session, model fallback, iterative tool loop, and tool-call dispatch.
- `packages/core/src/commands.ts` - slash command parsing and handling, including model selection and history clearing.
- Slash commands include `/compact`, `/plan`, `/plan <goal>`, `/status`, `/tools`, `/model`, `/clear`, and `/exit`.
- `/plan <goal>` creates a pending scoped plan proposal. While a proposal is pending, plain inputs `accept`, `step`, and `cancel` run the full plan, run only the first step, or cancel the proposal. Other plain input refines the proposal as scope context.
- After step-mode acceptance, plain `step` runs the next pending plan step until no pending steps remain.
- `packages/core/src/models.ts` - available model list, model resolution, and fallback ordering.
- Model selection is configured from `MODEL_CONFIG` in `packages/core/src/models.ts`; `/model` supports number, alias, full id, `auto`, and `custom <id>`.
- In the CLI adapter, `/model` without arguments opens an interactive dropdown. Keep selector UI in `apps/cli`, not in core.
- `packages/core/src/repo-instructions.ts` - loads root `AGENTS.md`/`CLAUDE.md` instructions into the agent system prompt.
- `packages/core/src/openrouter.ts` - OpenRouter client setup. Loads `.env` lazily from the repository root.
- `packages/core/src/tools/` - tool implementations plus tool definitions for file reads/writes, search, edits, listing files, and shell commands.
- `packages/core/src/tools/path-safety.ts` - shared repository-root path guard used by filesystem tools.
- `packages/core/src/tools/shell-policy.ts` - classifies shell commands as safe, critical, or blocked.
- `packages/core/src/tools/tool-result.ts` - truncates large tool results before they enter conversation context.
- `packages/core/src/tools/display.ts` - maps tool calls to human-readable progress labels and targets for CLI/VS Code renderers.
- `packages/core/src/tools/repo-map.ts` - builds a deterministic repository map for packages, scripts, source roots, tests, and important files.
- `packages/core/src/tools/code-intelligence.ts` - TypeScript/JavaScript parser-based file outlines, symbol search, and reference search.
- `packages/core/src/tools/validation-plan.ts` - derives and runs safe validation commands from repository scripts.
- `packages/core/src/tools/task-recipes.ts` - deterministic workflow recipes for common coding tasks.
- `packages/core/src/tools/final-self-check.ts` - final deterministic checklist before summarizing changes.
- `apps/cli/src/approval.ts` - CLI approval prompt helper for critical tool calls.
- `packages/core/test/` - focused automated tests for core commands, agent runtime, path safety, shell policy, and tool display metadata.
- `apps/cli/test/` - focused CLI formatting tests.

## Setup And Commands

- Install dependencies from the repo root:
  ```sh
  npm install
  ```
- Start the CLI from the repo root:
  ```sh
  npm run dev
  ```
- Start the CLI package directly:
  ```sh
  npm run dev -w @modemnp-ai/cli
  ```
- Type-check the CLI:
  ```sh
  npx tsc -p apps/cli/tsconfig.json --noEmit
  ```
- Type-check all active packages:
  ```sh
  npm run typecheck
  ```
- Run automated tests:
  ```sh
  npm test
  ```

The automated suite uses Node's built-in test runner with `tsx`.

## Environment

The CLI requires `OPENROUTER_API_KEY` in the root `.env` file:

```env
OPENROUTER_API_KEY=...
```

Do not print, commit, or copy secrets from `.env`.

## Coding Guidelines

- Use TypeScript with ESM imports and explicit `.js` extensions for local imports, matching the existing `NodeNext` setup in `apps/cli`.
- Keep reusable agent/runtime changes in `packages/core`; keep `apps/cli` as a UI adapter unless the task is CLI-specific.
- Prefer small, direct tool implementations with `zod` input validation, following the existing files in `packages/core/src/tools`.
- Preserve strict TypeScript compatibility. Avoid `any` unless you are working at SDK/tool-call boundaries where the current code already uses it.
- Keep formatting consistent with the existing style: double quotes, no semicolons, and simple multiline formatting for longer calls/objects.

## Tool Behavior Notes

- Filesystem tools resolve paths relative to the repository root and block access outside the repo, `.env`, `.git`, `node_modules`, and generated output directories.
- `list_files` and `grep_search` recursively walk directories and skip blocked paths.
- `grep_search` performs a simple substring search and returns matching file paths, line numbers, columns, and snippets.
- `read_many_files` reads up to 20 files in one call.
- `read_file_range` reads bounded line ranges with line numbers for large files or grep follow-up.
- `apply_patch` applies exact string patches to one file and requires each search string to match exactly once before writing.
- `get_workspace_state` returns repo root, git branch, and changed files when git is available.
- `get_workspace_diff` returns git diff for the workspace or one safe repository path when git is available.
- `get_repo_map` should be used early for coding tasks so weaker models do not need to infer repository structure from scratch.
- `get_file_outline`, `find_symbols`, and `find_references` provide parser/code-aware navigation before reading large files.
- `get_task_recipe` provides deterministic workflows for common tasks such as adding APIs, fixing bugs, refactors, and tests.
- `get_validation_plan` and `run_validation_plan` choose and run safe validation commands. Unsafe commands are skipped.
- `final_self_check` should be run after edits and validation before final handoff.
- `update_plan` is an internal agent tool handled by `AgentSession`; it updates in-memory task plan state and requires at most one `in_progress` item.
- `edit_file` uses `String.prototype.replace`, so it replaces only the first occurrence of the exact search string.
- `write_file` overwrites the target file.
- `shell` runs commands from the repository root through Node's `child_process.exec`.
- Tool errors are returned to the model as tool results so the agent can recover within the loop.
- Tool events include display metadata and `tool_done` duration data for UI progress rendering.
- Critical tools emit `tool_approval_required` before approval and must not emit `tool_start` until approval succeeds. This avoids showing a misleading write/edit spinner while waiting for user input.
- Large tool results are truncated before they are added to conversation history.
- `/compact` summarizes older conversation messages into `AgentSession` state and keeps recent messages. Auto compact runs after a turn when message count exceeds the configured threshold.
- Plan/todo state lives in `AgentSession` memory and is included in the system prompt while active.
- Critical tools currently require approval through `approval.ts`; `shell` uses a dynamic safe/critical/blocked policy. Treat shell execution as a sensitive area when changing behavior.
- The agent auto-loads root `AGENTS.md` and `CLAUDE.md` files, case-insensitively, into the system prompt before the first model call.

## Validation Checklist

Before handing off changes:

1. Run `npm run typecheck`.
2. Run `npm test`.
3. If tool behavior changed, manually exercise the affected tool through the CLI or with a focused local script when useful.
4. If model/tool-call dispatch changed, run `npm run dev` and test at least one prompt that triggers a tool call when an `OPENROUTER_API_KEY` is available.
5. Mention any validation you could not run, especially if it requires a real `OPENROUTER_API_KEY`.

## Safety Notes

- Do not add broad filesystem writes or destructive shell behavior without an explicit user request and a clear approval path.
- Do not expand default recursive traversal into `node_modules`, `.git`, or generated output directories unless the user specifically asks.
- Be careful with Windows paths; this repository is commonly used from PowerShell on Windows.
- Avoid unrelated refactors. This harness is small enough that narrow, readable changes are usually better than new abstractions.
