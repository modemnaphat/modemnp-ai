import fs from "node:fs/promises"
import path from "node:path"

import { REPO_ROOT } from "./repo-root.js"

const INSTRUCTION_FILE_NAMES = new Set([
  "agents.md",
  "claude.md",
])

const MAX_INSTRUCTION_CHARS = 60000

export type RepoInstructions = {
  files: string[]
  content: string
}

export async function loadRepoInstructions():
  Promise<RepoInstructions> {
  const entries = await fs.readdir(REPO_ROOT)

  const files = entries
    .filter((entry) => {
      return INSTRUCTION_FILE_NAMES.has(
        entry.toLowerCase()
      )
    })
    .sort((left, right) => {
      return left
        .toLowerCase()
        .localeCompare(
          right.toLowerCase()
        )
    })

  const chunks: string[] = []
  let remaining =
    MAX_INSTRUCTION_CHARS

  for (const file of files) {
    if (remaining <= 0) {
      break
    }

    const fullPath = path.join(
      REPO_ROOT,
      file
    )

    const content =
      await fs.readFile(fullPath, "utf8")

    const chunk =
      content.length > remaining
        ? content.slice(0, remaining)
        : content

    chunks.push(
      `# ${file}\n\n${chunk}`
    )

    remaining -= chunk.length
  }

  return {
    files,
    content: chunks.join("\n\n"),
  }
}
