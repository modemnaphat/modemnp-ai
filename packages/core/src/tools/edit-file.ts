import fs from "node:fs/promises"

import { z } from "zod"

import {
  resolveRepoPath,
} from "./path-safety.js"

export const editFileSchema = z.object({
  path: z.string(),

  search: z.string(),

  replace: z.string(),
})

export async function editFileTool(
  input: unknown
) {
  const {
    path,
    search,
    replace,
  } = editFileSchema.parse(input)

  const fullPath =
    resolveRepoPath(path)

  const content = await fs.readFile(
    fullPath,
    "utf8"
  )

  const updated = content.replace(
    search,
    replace
  )

  await fs.writeFile(
    fullPath,
    updated
  )

  return `Edited file: ${path}`
}
