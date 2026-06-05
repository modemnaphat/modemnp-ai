import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { z } from "zod"

import { REPO_ROOT } from "../repo-root.js"

const execFileAsync = promisify(execFile)

export const finalSelfCheckSchema = z.object({
  validationOk: z.boolean().optional(),
  notes: z.array(z.string()).default([]),
})

async function git(
  args: string[]
) {
  const result = await execFileAsync(
    "git",
    args,
    {
      cwd: REPO_ROOT,
      windowsHide: true,
      maxBuffer: 1024 * 1024 * 10,
    }
  )

  return result.stdout.trim()
}

export async function finalSelfCheckTool(
  input: unknown
) {
  const {
    validationOk,
    notes,
  } = finalSelfCheckSchema.parse(input)

  let changedFiles: string[] = []
  let diffSummary = ""
  let gitAvailable = true

  try {
    const status = await git([
      "status",
      "--short",
    ])

    changedFiles = status
      ? status.split(/\r?\n/)
      : []

    diffSummary = await git([
      "diff",
      "--stat",
    ])
  } catch {
    gitAvailable = false
  }

  const checklist = [
    {
      item: "Workspace state reviewed",
      ok: gitAvailable,
    },
    {
      item: "Validation run or explicitly noted",
      ok: validationOk === true,
    },
    {
      item: "Changed files identified",
      ok: changedFiles.length > 0,
    },
    {
      item: "No unexpected notes",
      ok: notes.length === 0,
    },
  ]

  return JSON.stringify(
    {
      gitAvailable,
      changedFiles,
      diffSummary,
      checklist,
      notes,
      readyToSummarize:
        checklist.every((entry) => entry.ok) ||
        validationOk === true,
    },
    null,
    2
  )
}
