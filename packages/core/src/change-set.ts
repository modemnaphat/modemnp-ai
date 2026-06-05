export type ToolRecord = {
  args: unknown
  name: string
  ok: boolean
}

export type ValidationRecord = {
  command?: string
  ok: boolean
  summary: string
}

export type ChangeSet = {
  filesModified: string[]
  filesRead: string[]
  toolsRun: ToolRecord[]
  validations: ValidationRecord[]
}

export type ChangeSetState = {
  filesModified: Set<string>
  filesRead: Set<string>
  toolsRun: ToolRecord[]
  validations: ValidationRecord[]
}

const READ_PATH_KEYS = [
  "path",
  "paths",
]

const WRITE_TOOLS = new Set([
  "write_file",
  "edit_file",
  "apply_patch",
  "structured_edit",
])

const READ_TOOLS = new Set([
  "get_file_outline",
  "find_references",
  "find_symbols",
  "grep_search",
  "list_files",
  "read_file",
  "read_file_range",
  "read_many_files",
])

export function createChangeSetState():
  ChangeSetState {
  return {
    filesModified: new Set(),
    filesRead: new Set(),
    toolsRun: [],
    validations: [],
  }
}

export function snapshotChangeSet(
  state: ChangeSetState
): ChangeSet {
  return {
    filesModified:
      Array.from(state.filesModified).sort(),
    filesRead:
      Array.from(state.filesRead).sort(),
    toolsRun:
      [...state.toolsRun],
    validations:
      [...state.validations],
  }
}

export function formatChangeSet(
  state: ChangeSetState
) {
  return JSON.stringify(
    snapshotChangeSet(state),
    null,
    2
  )
}

export function formatChangeSetForPrompt(
  state: ChangeSetState
) {
  const snapshot =
    snapshotChangeSet(state)

  if (
    !snapshot.filesRead.length &&
    !snapshot.filesModified.length &&
    !snapshot.validations.length
  ) {
    return ""
  }

  return [
    "Current change set:",
    `files read: ${snapshot.filesRead.join(", ") || "none"}`,
    `files modified: ${snapshot.filesModified.join(", ") || "none"}`,
    `validations: ${
      snapshot.validations
        .map((record) => {
          return `${record.ok ? "ok" : "failed"}${record.command ? ` ${record.command}` : ""}`
        })
        .join("; ") || "none"
    }`,
  ].join("\n")
}

export function recordToolUse(
  state: ChangeSetState,
  name: string,
  args: unknown,
  result: string
) {
  const ok =
    !result.startsWith("ERROR:") &&
    !result.startsWith("Tool rejected") &&
    !result.startsWith("Tool blocked")

  state.toolsRun.push({
    args,
    name,
    ok,
  })

  if (READ_TOOLS.has(name)) {
    for (const path of extractPaths(args)) {
      state.filesRead.add(path)
    }
  }

  if (
    WRITE_TOOLS.has(name) &&
    ok
  ) {
    for (const path of extractPaths(args)) {
      state.filesModified.add(path)
    }
  }

  if (
    name === "run_validation_plan" ||
    name === "analyze_test_failure"
  ) {
    recordValidation(
      state,
      args,
      result,
      ok
    )
  }
}

function recordValidation(
  state: ChangeSetState,
  args: unknown,
  result: string,
  ok: boolean
) {
  const command =
    typeof args === "object" &&
    args !== null &&
    "command" in args &&
    typeof args.command === "string"
      ? args.command
      : undefined

  state.validations.push({
    command,
    ok,
    summary:
      result.length > 500
        ? `${result.slice(0, 500)}...`
        : result,
  })
}

function extractPaths(
  args: unknown
) {
  if (
    typeof args !== "object" ||
    args === null
  ) {
    return []
  }

  const paths: string[] = []
  const record =
    args as Record<string, unknown>

  for (const key of READ_PATH_KEYS) {
    if (!(key in record)) {
      continue
    }

    const value =
      record[key]

    if (typeof value === "string") {
      paths.push(value)
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "string") {
          paths.push(item)
        }
      }
    }
  }

  return paths
}
