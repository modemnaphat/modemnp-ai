# ModemNP AI

ModemNP AI is a TypeScript agent harness for working with codebases from a CLI today, with a VS Code Chat Participant adapter already scaffolded for later UI work.

The project goal is simple: make a coding agent that can inspect a repository, plan work, call tools, edit files, validate changes, and explain what it did with enough structure that smaller or cheaper models can still behave reliably.

## What It Can Do

- Run an interactive CLI agent with slash commands and model selection.
- Use OpenRouter models with fallback ordering and custom model ids.
- Read repository instructions from root `AGENTS.md` and `CLAUDE.md`.
- Use coding tools for repo maps, file reads, grep, symbol/reference search, structured edits, patches, shell commands, validation, and final self-checks.
- Ask for approval before critical tools modify files or run sensitive commands.
- Track a session change set: files read, files modified, tools used, and validation records.
- Analyze test/typecheck failures into structured output the agent can act on.
- Store persistent repo memory in `.modemnp-ai/repo-memory.json`.
- Load built-in 9arm skills for debugging, reviews, post-mortems, and management-friendly summaries.

## Repository Layout

```text
apps/
  cli/       Interactive terminal UI
  vscode/    VS Code Chat Participant adapter

packages/
  core/      Agent runtime, tools, commands, models, safety policy
```

Key files:

- `packages/core/src/agent.ts` - agent session, tool loop, approvals, parallel read-only tools
- `packages/core/src/commands.ts` - slash command handling
- `packages/core/src/tools/` - file, shell, validation, repo, edit, and analysis tools
- `apps/cli/src/index.ts` - readline CLI adapter
- `apps/cli/src/renderer.ts` - CLI rendering and progress output

## Setup

Install dependencies:

```sh
npm install
```

Create a local `.env` file:

```sh
cp .env.example .env
```

Then set:

```env
OPENROUTER_API_KEY=your_key_here
```

Do not commit `.env`. It is ignored by git.

## Run The CLI

```sh
npm run dev
```

or directly:

```sh
npm run dev -w @modemnp-ai/cli
```

The CLI supports Tab completion for slash commands, model names, skill names, and common subcommands.

## Useful Commands

```text
/help                  Show available commands
/model                 Pick a model interactively
/model auto            Use fallback model order
/model <alias|id>      Select a configured model
/model custom <id>     Use any OpenRouter model id
/status                Show session status
/tools                 Show available tools
/skills                Show built-in 9arm skills
/skills show <name>    Show one skill
/skills on/off <name>  Enable or disable a skill
/mode normal           Block sensitive files such as .env
/mode full-access      Allow read-only access to sensitive files
/plan <goal>           Propose a scoped execution plan
/compact               Summarize older context
/changes               Show tracked files/tools/validation state
/memory                Show persistent repo memory status
/memory refresh        Rebuild persistent repo memory
/clear                 Clear conversation history
/exit                  Exit
```

Plan flow:

```text
/plan add a new API endpoint
accept   # run the full plan
step     # run one plan step at a time
cancel   # cancel the pending plan
```

## Safety Model

Tools are classified as safe, critical, blocked, or shell-policy based.

- Read-only tools can run without approval.
- File writes, structured edits, patches, and memory refreshes require approval.
- Shell commands are classified dynamically.
- Normal mode blocks sensitive files such as `.env`.
- Full-access mode allows read-only tools and read-only shell commands to inspect sensitive files when explicitly needed.

Approval prompts show a concise preview of the action, including code previews for file writes and edits.

## Agent Skills

The core includes a compact built-in catalog based on `thananon/9arm-skills`:

- `debug-mantra` - disciplined debugging: reproduce, trace, falsify, record breadcrumbs
- `scrutinize` - outsider-style review of plans, diffs, and code paths
- `post-mortem` - engineering writeups for fixed and validated bugs
- `management-talk` - rewrites engineering updates for leadership, Slack, JIRA, email, or standups

Skills are enabled by default and injected into the system prompt as concise operating guidance.

## Development

Type-check all packages:

```sh
npm run typecheck
```

Run tests:

```sh
npm test
```

The test suite uses Node's built-in test runner with `tsx`.

## Working On Larger Repositories

For medium or large projects, start by refreshing repo memory:

```text
/memory refresh
```

During or after a task, inspect the session change set:

```text
/changes
```

This helps the agent and the user see what was read, what was modified, and what validation has happened.

## VS Code Adapter

The VS Code extension scaffold lives in `apps/vscode`. It contributes the `@modem` chat participant and shares the same core runtime, but the CLI is currently the primary working interface.

## Notes For Publishing

This repository is currently private package scaffolding. Before publishing to npm, review:

- package names and versions
- package `exports`
- bundled files
- CLI binary entrypoint
- README installation instructions
- secret handling and `.npmignore` or package `files`
