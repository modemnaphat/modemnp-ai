import { execFile } from "node:child_process"
import { promisify } from "node:util"

import { z } from "zod"

import { REPO_ROOT } from "../repo-root.js"

const execFileAsync = promisify(execFile)

export const workspaceStateSchema = z.object({})

async function git(
  args: string[]
) {
  const result = await execFileAsync(
    "git",
    args,
    {
      cwd: REPO_ROOT,
      windowsHide: true,
    }
  )

  return result.stdout.trim()
}

export async function workspaceStateTool(
  input: unknown
) {
  workspaceStateSchema.parse(input)

  try {
    const [
      branch,
      status,
    ] = await Promise.all([
      git([
        "branch",
        "--show-current",
      ]),
      git([
        "status",
        "--short",
      ]),
    ])

    return JSON.stringify(
      {
        repoRoot: REPO_ROOT,
        gitAvailable: true,
        branch: branch || null,
        changedFiles: status
          ? status.split(/\r?\n/)
          : [],
      },
      null,
      2
    )
  } catch (error: any) {
    return JSON.stringify(
      {
        repoRoot: REPO_ROOT,
        gitAvailable: false,
        error: error.message,
      },
      null,
      2
    )
  }
}
