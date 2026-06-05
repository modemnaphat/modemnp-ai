import fs from "node:fs/promises"
import { z } from "zod"

import {
  resolveRepoPath,
} from "./path-safety.js"

export const readFileSchema = z.object({
  path: z.string(),
})

export async function readFileTool(input: unknown) {
  const { path } = readFileSchema.parse(input)

  const content = await fs.readFile(
    resolveRepoPath(
      path,
      {
        allowSensitiveFiles: true,
      }
    ),
    "utf8"
  )

  return content
}
