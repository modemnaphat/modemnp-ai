import { exec } from "node:child_process"
import { promisify } from "node:util"

import { z } from "zod"

import { REPO_ROOT } from "../repo-root.js"

const execAsync = promisify(exec)

export const shellSchema = z.object({
  command: z.string(),
})

export async function shellTool(
  input: unknown
) {
  const { command } =
    shellSchema.parse(input)

  try {
    const result = await execAsync(command, {
      cwd: REPO_ROOT,
      maxBuffer: 1024 * 1024 * 10,
    })

    return `
STDOUT:
${result.stdout}

STDERR:
${result.stderr}
`
  } catch (error: any) {
    return `
EXIT CODE:
${error.code ?? "unknown"}

STDOUT:
${error.stdout ?? ""}

STDERR:
${error.stderr ?? error.message}
`
  }
}
