import fs from "node:fs/promises"
import { z } from "zod"

import {
  resolveRepoPath,
} from "./path-safety.js"

export const readFileRangeSchema = z.object({
  path: z.string(),
  startLine: z.number().int().min(1).default(1),
  endLine: z.number().int().min(1).optional(),
  maxLines: z.number().int().min(1).max(1000).default(200),
})

export async function readFileRangeTool(
  input: unknown
) {
  const {
    path,
    startLine,
    endLine,
    maxLines,
  } = readFileRangeSchema.parse(input)

  const content = await fs.readFile(
    resolveRepoPath(
      path,
      {
        allowSensitiveFiles: true,
      }
    ),
    "utf8"
  )

  const lines = content.split(/\r?\n/)
  const safeEndLine =
    endLine ??
    Math.min(
      lines.length,
      startLine + maxLines - 1
    )

  const selectedLines = lines
    .slice(
      startLine - 1,
      safeEndLine
    )
    .map((line, index) => {
      return `${startLine + index}: ${line}`
    })
    .join("\n")

  return JSON.stringify(
    {
      path,
      startLine,
      endLine: safeEndLine,
      totalLines: lines.length,
      content: selectedLines,
      truncated:
        safeEndLine < lines.length,
    },
    null,
    2
  )
}
