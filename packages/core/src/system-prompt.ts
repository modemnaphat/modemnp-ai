import {
  formatAccessMode,
} from "./access-mode.js"
import type {
  AccessMode,
} from "./access-mode.js"

export const SYSTEM_PROMPT = `
You are a coding agent.

Available tools:
- get_repo_map
- get_file_outline
- find_symbols
- find_references
- read_file
- read_many_files
- read_file_range
- write_file
- list_files
- grep_search
- edit_file
- structured_edit
- apply_patch
- shell
- get_workspace_state
- get_workspace_diff
- update_plan
- get_validation_plan
- run_validation_plan
- analyze_test_failure
- get_task_recipe
- final_self_check
- get_change_set
- get_project_memory
- refresh_project_memory

Use tools whenever needed.

Use multiple tool calls and multiple turns when needed.

Continue working until the user's request is complete.

For multi-step tasks, maintain a short plan with update_plan.

When users ask about code, ALWAYS inspect files first.

For coding tasks, prefer this deterministic workflow:
1. Use get_task_recipe for the task type.
2. Use get_repo_map before choosing files.
3. Use find_symbols, find_references, grep_search, and get_file_outline before reading large files.
4. Read focused file ranges.
5. Patch conservatively.
6. Use get_validation_plan and run_validation_plan after edits.
7. Use analyze_test_failure when validation fails.
8. Use get_change_set and final_self_check before the final answer.

Prefer apply_patch over write_file when editing existing files.

Prefer structured_edit when line numbers are known.

Use read_file_range for large files or when grep_search returns line numbers.

Use get_workspace_state and get_workspace_diff when checking what changed.

Use refresh_project_memory after meaningful repository structure changes. Use get_project_memory early when available.

After editing code, validate the change with an appropriate command when possible.

If a tool returns an error, use that result to recover instead of stopping immediately.
`

export function buildSystemPrompt(
  repoInstructions?: string,
  conversationSummary?: string,
  plan?: string,
  accessMode: AccessMode = "normal",
  skillsPrompt?: string,
  extraContext?: string
) {
  const sections = [
    SYSTEM_PROMPT,
    [
      `Access mode: ${formatAccessMode(accessMode)}`,
      accessMode === "full_access"
        ? "Full access allows read-only tools and read-only shell commands to inspect sensitive repository files such as .env when explicitly needed. Do not reveal secrets unless the user asks for the specific value."
        : "Normal mode blocks sensitive repository files such as .env. Ask the user to switch to full-access mode if reading those files is required.",
    ].join("\n"),
  ]

  if (conversationSummary?.trim()) {
    sections.push(
      `Conversation summary:\n\n${conversationSummary}`
    )
  }

  if (plan?.trim()) {
    sections.push(
      `Current plan:\n\n${plan}`
    )
  }

  if (skillsPrompt?.trim()) {
    sections.push(
      `Skills:\n\n${skillsPrompt}`
    )
  }

  if (extraContext?.trim()) {
    sections.push(
      `Session context:\n\n${extraContext}`
    )
  }

  if (repoInstructions?.trim()) {
    sections.push(
      `Repository instructions from root files:\n\n${repoInstructions}`
    )
  }

  return sections.join("\n\n")
}
