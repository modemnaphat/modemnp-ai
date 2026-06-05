import fs from "node:fs/promises"
import { z } from "zod"

import {
  resolveRepoPath,
} from "./path-safety.js"

const editOperationSchema = z.discriminatedUnion(
  "operation",
  [
    z.object({
      content: z.string(),
      endLine: z.number().int().min(1),
      operation: z.literal("replace_range"),
      startLine: z.number().int().min(1),
    }),
    z.object({
      content: z.string(),
      line: z.number().int().min(1),
      operation: z.literal("insert_before"),
    }),
    z.object({
      content: z.string(),
      line: z.number().int().min(1),
      operation: z.literal("insert_after"),
    }),
  ]
)

export const structuredEditSchema = z.object({
  edits: z.array(editOperationSchema).min(1),
  path: z.string(),
})

type EditOperation =
  z.infer<typeof editOperationSchema>

type NormalizedEdit = {
  content: string[]
  endIndex: number
  startIndex: number
}

export async function structuredEditTool(
  input: unknown
) {
  const {
    path,
    edits,
  } =
    structuredEditSchema.parse(input)

  const fullPath =
    resolveRepoPath(path)

  const content =
    await fs.readFile(fullPath, "utf8")

  const hasTrailingNewline =
    /\r?\n$/.test(content)

  const lines =
    content.split(/\r?\n/)

  if (hasTrailingNewline) {
    lines.pop()
  }

  const normalized =
    edits.map((edit) => {
      return normalizeEdit(
        edit,
        lines.length
      )
    })

  assertNonOverlapping(normalized)

  let updatedLines = [...lines]

  for (
    const edit of [...normalized].sort(
      (left, right) => {
        return right.startIndex - left.startIndex
      }
    )
  ) {
    updatedLines.splice(
      edit.startIndex,
      edit.endIndex - edit.startIndex,
      ...edit.content
    )
  }

  const updated =
    updatedLines.join("\n") +
    (hasTrailingNewline ? "\n" : "")

  await fs.writeFile(
    fullPath,
    updated
  )

  return JSON.stringify(
    {
      edits: edits.length,
      file: path,
      linesAfter: updatedLines.length,
      linesBefore: lines.length,
    },
    null,
    2
  )
}

function normalizeEdit(
  edit: EditOperation,
  lineCount: number
): NormalizedEdit {
  const content =
    edit.content.split(/\r?\n/)

  if (
    content.length &&
    content[content.length - 1] === ""
  ) {
    content.pop()
  }

  if (edit.operation === "replace_range") {
    if (edit.endLine < edit.startLine) {
      throw new Error(
        "replace_range endLine must be greater than or equal to startLine."
      )
    }

    if (edit.endLine > lineCount) {
      throw new Error(
        `replace_range endLine ${edit.endLine} is outside file with ${lineCount} line(s).`
      )
    }

    return {
      content,
      endIndex: edit.endLine,
      startIndex: edit.startLine - 1,
    }
  }

  if (edit.line > lineCount + 1) {
    throw new Error(
      `${edit.operation} line ${edit.line} is outside file with ${lineCount} line(s).`
    )
  }

  const startIndex =
    edit.operation === "insert_before"
      ? edit.line - 1
      : edit.line

  return {
    content,
    endIndex: startIndex,
    startIndex,
  }
}

function assertNonOverlapping(
  edits: NormalizedEdit[]
) {
  const replacements =
    edits
      .filter((edit) => {
        return edit.endIndex > edit.startIndex
      })
      .sort((left, right) => {
        return left.startIndex - right.startIndex
      })

  for (
    let index = 1;
    index < replacements.length;
    index++
  ) {
    const previous =
      replacements[index - 1]
    const current =
      replacements[index]

    if (
      current.startIndex < previous.endIndex
    ) {
      throw new Error(
        "structured_edit ranges must not overlap."
      )
    }
  }
}
