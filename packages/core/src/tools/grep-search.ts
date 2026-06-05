import fs from "node:fs/promises"

import { z } from "zod"

import {
  toRelativePath,
  walkRepoFiles,
} from "./path-safety.js"

export const grepSearchSchema = z.object({
  query: z.string(),

  path: z.string().default("."),

  maxResults: z.number().int().min(1).max(200).default(50),
})

export async function grepSearchTool(
  input: unknown
) {
  const {
    query,
    path: rootPath,
    maxResults,
  } =
    grepSearchSchema.parse(input)

  const files = await walkRepoFiles(
    rootPath,
    {
      allowSensitiveFiles: true,
    }
  )

  const matches: Array<{
    path: string
    line: number
    column: number
    snippet: string
  }> = []

  for (const file of files) {
    try {
      const content =
        await fs.readFile(file, "utf8")

      const lines = content.split(/\r?\n/)

      for (
        let index = 0;
        index < lines.length;
        index++
      ) {
        const column =
          lines[index].indexOf(query)

        if (column === -1) {
          continue
        }

        matches.push({
          path: toRelativePath(file),
          line: index + 1,
          column: column + 1,
          snippet: lines[index].trim(),
        })

        if (matches.length >= maxResults) {
          return JSON.stringify(
            {
              matches,
              truncated: true,
            },
            null,
            2
          )
        }
      }
    } catch {
      // ignore unreadable files
    }
  }

  return JSON.stringify(
    {
      matches,
      truncated: false,
    },
    null,
    2
  )
}
