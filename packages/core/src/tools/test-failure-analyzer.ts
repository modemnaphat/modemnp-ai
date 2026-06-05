import { exec } from "node:child_process"
import { promisify } from "node:util"
import { z } from "zod"

import { REPO_ROOT } from "../repo-root.js"
import {
  classifyShellCommand,
} from "./shell-policy.js"
import {
  truncateToolResult,
} from "./tool-result.js"

const execAsync = promisify(exec)

export const analyzeTestFailureSchema = z.object({
  command: z.string().optional(),
  stderr: z.string().optional(),
  stdout: z.string().optional(),
  text: z.string().optional(),
})

export async function analyzeTestFailureTool(
  input: unknown
) {
  const parsed =
    analyzeTestFailureSchema.parse(input)

  let stdout =
    parsed.stdout ?? ""
  let stderr =
    parsed.stderr ?? ""
  let exitCode: number | string | undefined

  if (parsed.command) {
    const risk =
      classifyShellCommand(parsed.command)

    if (risk.level !== "safe") {
      throw new Error(
        `Refusing to run unsafe test command: ${risk.reason}`
      )
    }

    try {
      const result = await execAsync(
        parsed.command,
        {
          cwd: REPO_ROOT,
          maxBuffer: 1024 * 1024 * 10,
        }
      )

      stdout = result.stdout
      stderr = result.stderr
      exitCode = 0
    } catch (error: any) {
      stdout = error.stdout ?? ""
      stderr =
        error.stderr ?? error.message
      exitCode =
        error.code ?? "unknown"
    }
  }

  const text = [
    parsed.text,
    stdout,
    stderr,
  ].filter(Boolean).join("\n")

  const failures =
    parseFailures(text)

  return JSON.stringify(
    {
      command: parsed.command,
      exitCode,
      failureCount: failures.length,
      failures,
      raw:
        failures.length === 0
          ? truncateToolResult(text, 4000)
          : undefined,
    },
    null,
    2
  )
}

function parseFailures(
  text: string
) {
  const lines =
    text.split(/\r?\n/)

  const failures: Array<{
    file?: string
    line?: number
    message: string
    stack?: string[]
    type: string
  }> = []

  for (
    let index = 0;
    index < lines.length;
    index++
  ) {
    const line =
      lines[index]

    const tsMatch = line.match(
      /^(.+\.[cm]?[tj]sx?)\((\d+),(\d+)\):\s+error\s+(TS\d+):\s+(.+)$/
    )

    if (tsMatch) {
      failures.push({
        file: normalizePath(tsMatch[1]),
        line: Number(tsMatch[2]),
        message:
          `${tsMatch[4]}: ${tsMatch[5]}`,
        type: "typescript",
      })
      continue
    }

    const nodeTestMatch =
      line.match(/^✖\s+(.+)$/) ??
      line.match(/^not ok\s+\d+\s+(.+)$/i)

    if (nodeTestMatch) {
      failures.push({
        message: nodeTestMatch[1].trim(),
        stack: collectIndentedBlock(
          lines,
          index + 1
        ),
        type: "test",
      })
      continue
    }

    const stackMatch = line.match(
      /\(?([A-Za-z]:)?([^():]+?\.[cm]?[tj]sx?):(\d+):(\d+)\)?/
    )

    if (
      stackMatch &&
      /Error|Assertion|TypeError|ReferenceError|SyntaxError/.test(
        lines[Math.max(0, index - 1)] ?? ""
      )
    ) {
      failures.push({
        file: normalizePath(
          `${stackMatch[1] ?? ""}${stackMatch[2]}`
        ),
        line: Number(stackMatch[3]),
        message:
          lines[Math.max(0, index - 1)].trim(),
        type: "stack",
      })
    }
  }

  return failures.slice(0, 20)
}

function collectIndentedBlock(
  lines: string[],
  startIndex: number
) {
  const block: string[] = []

  for (
    let index = startIndex;
    index < lines.length;
    index++
  ) {
    const line = lines[index]

    if (
      line.trim() &&
      !/^\s/.test(line) &&
      !line.startsWith("│") &&
      !line.startsWith("  ")
    ) {
      break
    }

    if (line.trim()) {
      block.push(line)
    }

    if (block.length >= 12) {
      break
    }
  }

  return block
}

function normalizePath(
  file: string
) {
  return file.replace(/\\/g, "/")
}
