import fs from "node:fs/promises"
import { z } from "zod"

import {
  resolveRepoPath,
} from "./path-safety.js"

export const writeFileSchema = z.object({
  path: z.string(),

  content: z.string(),
})

export async function writeFileTool(
  input: unknown
) {
  const { path, content } =
    writeFileSchema.parse(input)

  await fs.writeFile(
    resolveRepoPath(path),
    content
  )

  return `File written: ${path}`
}
