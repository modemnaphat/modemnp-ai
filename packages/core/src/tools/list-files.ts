import { z } from "zod"

import {
  toRelativePath,
  walkRepoFiles,
} from "./path-safety.js"

export const listFilesSchema = z.object({
  path: z.string().default("."),
})

export async function listFilesTool(
  input: unknown
) {
  const { path } =
    listFilesSchema.parse(input)

  const files = await walkRepoFiles(
    path,
    {
      allowSensitiveFiles: true,
    }
  )

  return JSON.stringify(
    files.map(toRelativePath),
    null,
    2
  )
}
