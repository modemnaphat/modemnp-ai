import { exec } from "node:child_process"
import fs from "node:fs/promises"
import path from "node:path"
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

export const validationPlanSchema = z.object({
  changedPaths: z.array(z.string()).default([]),
})

export const runValidationPlanSchema = z.object({
  commands: z.array(z.string()).optional(),
})

async function readJson(
  file: string
) {
  try {
    return JSON.parse(
      await fs.readFile(file, "utf8")
    )
  } catch {
    return undefined
  }
}

function hasScript(
  scripts: Record<string, string>,
  name: string
) {
  return typeof scripts[name] === "string"
}

export async function getValidationPlan(
  input: unknown
) {
  const {
    changedPaths,
  } = validationPlanSchema.parse(input)

  const rootPackage =
    await readJson(
      path.join(REPO_ROOT, "package.json")
    )

  const scripts =
    rootPackage?.scripts ?? {}

  const commands: Array<{
    command: string
    reason: string
  }> = []

  if (hasScript(scripts, "typecheck")) {
    commands.push({
      command: "npm run typecheck",
      reason:
        "Root typecheck script exists and covers active workspaces.",
    })
  } else {
    commands.push({
      command: "npx tsc -p apps/cli/tsconfig.json --noEmit",
      reason:
        "Fallback TypeScript check for the CLI package.",
    })
  }

  if (hasScript(scripts, "test")) {
    commands.push({
      command: "npm test",
      reason:
        "Root test script exists.",
    })
  }

  const recommendations = []

  if (
    changedPaths.some((file) => {
      return file.includes("tools/")
    })
  ) {
    recommendations.push(
      "Tool behavior changed: run focused tool tests or add/update tests."
    )
  }

  if (
    changedPaths.some((file) => {
      return file.includes("agent.ts")
    })
  ) {
    recommendations.push(
      "Agent loop changed: test a mock tool-call flow."
    )
  }

  return JSON.stringify(
    {
      commands,
      recommendations,
    },
    null,
    2
  )
}

export async function runValidationPlan(
  input: unknown
) {
  const parsed =
    runValidationPlanSchema.parse(input)

  const plan = parsed.commands?.length
    ? parsed.commands
    : JSON.parse(
        await getValidationPlan({
          changedPaths: [],
        })
      ).commands.map((item: any) => item.command)

  const results = []

  for (const command of plan) {
    const risk =
      classifyShellCommand(command)

    if (risk.level !== "safe") {
      results.push({
        command,
        skipped: true,
        reason:
          `Validation command is not safe: ${risk.reason}`,
      })
      continue
    }

    try {
      const result = await execAsync(command, {
        cwd: REPO_ROOT,
        maxBuffer: 1024 * 1024 * 10,
      })

      results.push({
        command,
        exitCode: 0,
        stdout: truncateToolResult(result.stdout, 12000),
        stderr: truncateToolResult(result.stderr, 12000),
      })
    } catch (error: any) {
      results.push({
        command,
        exitCode: error.code ?? "unknown",
        stdout: truncateToolResult(error.stdout ?? "", 12000),
        stderr: truncateToolResult(error.stderr ?? error.message, 12000),
      })
    }
  }

  return JSON.stringify(
    {
      results,
      ok: results.every((result) => {
        return result.exitCode === 0
      }),
    },
    null,
    2
  )
}
