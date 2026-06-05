import fs from "node:fs/promises"
import { z } from "zod"

import {
  resolveRepoPath,
} from "./path-safety.js"

export const applyPatchSchema = z.object({
  path: z.string(),

  patches: z.array(
    z.object({
      search: z.string().min(1),
      replace: z.string(),
    })
  ).min(1),
})

function countOccurrences(
  content: string,
  search: string
) {
  let count = 0
  let index = content.indexOf(search)

  while (index !== -1) {
    count++
    index = content.indexOf(
      search,
      index + search.length
    )
  }

  return count
}

export async function applyPatchTool(
  input: unknown
) {
  const { path, patches } =
    applyPatchSchema.parse(input)

  const fullPath =
    resolveRepoPath(path)

  let content =
    await fs.readFile(fullPath, "utf8")

  for (const patch of patches) {
    const occurrences =
      countOccurrences(
        content,
        patch.search
      )

    if (occurrences !== 1) {
      throw new Error(
        `Patch search must match exactly once in ${path}, found ${occurrences}.`
      )
    }
  }

  for (const patch of patches) {
    content = content.replace(
      patch.search,
      patch.replace
    )
  }

  await fs.writeFile(
    fullPath,
    content
  )

  return `Applied ${patches.length} patch(es) to ${path}`
}
