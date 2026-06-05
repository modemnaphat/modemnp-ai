import fs from "node:fs/promises"
import { z } from "zod"

import {
  resolveRepoPath,
} from "./path-safety.js"

export const readManyFilesSchema = z.object({
  paths: z.array(z.string()).min(1).max(20),
})

export async function readManyFilesTool(
  input: unknown
) {
  const { paths } =
    readManyFilesSchema.parse(input)

  const results: Array<{
    path: string
    content?: string
    error?: string
  }> = []

  for (const path of paths) {
    try {
      const content =
        await fs.readFile(
          resolveRepoPath(
            path,
            {
              allowSensitiveFiles: true,
            }
          ),
          "utf8"
        )

      results.push({
        path,
        content,
      })
    } catch (error: any) {
      results.push({
        path,
        error: error.message,
      })
    }
  }

  return JSON.stringify(
    results,
    null,
    2
  )
}
