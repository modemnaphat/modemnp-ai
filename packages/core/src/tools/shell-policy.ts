import {
  getCurrentAccessMode,
} from "../access-mode.js"

export type ShellRisk =
  | {
      level: "safe"
      reason: string
    }
  | {
      level: "critical"
      reason: string
    }
  | {
      level: "blocked"
      reason: string
    }

const BLOCKED_PATTERNS = [
  /\brm\s+(-[^\s]*r[^\s]*f|-rf|-fr)\b/i,
  /\bdel\s+.*\/s\b/i,
  /\brmdir\s+.*\/s\b/i,
  /\bgit\s+reset\s+--hard\b/i,
  /\bgit\s+checkout\s+--\b/i,
  /\bcurl\b.*\|\s*(sh|bash|pwsh|powershell)\b/i,
  /\biwr\b.*\|\s*iex\b/i,
  /\binvoke-webrequest\b.*\|\s*invoke-expression\b/i,
]

const CRITICAL_PATTERNS = [
  />|>>|\btee\b/i,
  /\bnpm\s+(install|i|add|publish)\b/i,
  /\bpnpm\s+(install|add|publish)\b/i,
  /\byarn\s+(install|add|publish)\b/i,
  /\bgit\s+(commit|push|pull|merge|rebase|checkout|switch|restore|clean)\b/i,
  /\b(mv|move|cp|copy)\b/i,
]

const SAFE_PATTERNS = [
  /^\s*npx\s+tsc\b/i,
  /^\s*npm\s+(run\s+)?test\b/i,
  /^\s*npm\s+run\s+(typecheck|lint)\b/i,
  /^\s*rg\b/i,
  /^\s*(ls|dir)\b/i,
  /^\s*Get-ChildItem\b/i,
  /^\s*Get-Content\b/i,
]

const SENSITIVE_FILE_PATTERN =
  /(^|[\s"'`=:/\\])\.env($|[\s"'`;/\\])/i

export function classifyShellCommand(
  command: string
): ShellRisk {
  const trimmed = command.trim()

  if (!trimmed) {
    return {
      level: "blocked",
      reason: "Empty shell command.",
    }
  }

  if (
    SENSITIVE_FILE_PATTERN.test(trimmed) &&
    getCurrentAccessMode() !== "full_access"
  ) {
    return {
      level: "blocked",
      reason:
        "Command references a sensitive file. Switch to full-access mode to read .env files.",
    }
  }

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        level: "blocked",
        reason:
          "Command matches a blocked destructive shell pattern.",
      }
    }
  }

  for (const pattern of CRITICAL_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        level: "critical",
        reason:
          "Command may modify files, dependencies, or git state.",
      }
    }
  }

  for (const pattern of SAFE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        level: "safe",
        reason:
          "Command matches the safe validation/read-only allowlist.",
      }
    }
  }

  return {
    level: "critical",
    reason:
      "Command is not in the safe allowlist.",
  }
}
