import { execFile } from "node:child_process"
import { promisify } from "node:util"

import { z } from "zod"

import { REPO_ROOT } from "../repo-root.js"
import {
  resolveRepoPath,
  toRelativePath,
} from "./path-safety.js"

const execFileAsync = promisify(execFile)

export const workspaceDiffSchema = z.object({
  path: z.string().optional(),
  staged: z.boolean().default(false),
})

export async function workspaceDiffTool(
  input: unknown
) {
  const {
    path,
    staged,
  } = workspaceDiffSchema.parse(input)

  const args = [
    "diff",
    ...(staged ? ["--cached"] : []),
  ]

  if (path) {
    args.push(
      "--",
      toRelativePath(
        resolveRepoPath(path)
      )
    )
  }

  try {
    const result = await execFileAsync(
      "git",
      args,
      {
        cwd: REPO_ROOT,
        windowsHide: true,
        maxBuffer: 1024 * 1024 * 10,
      }
    )

    return result.stdout ||
      "No diff."
  } catch (error: any) {
    return `
ERROR:
${error.message}

STDOUT:
${error.stdout ?? ""}

STDERR:
${error.stderr ?? ""}
`
  }
}
