import fs from "node:fs/promises"
import path from "node:path"

import { REPO_ROOT } from "./repo-root.js"

export type ProjectMemory = {
  generatedAt: string
  importantFiles: string[]
  packages: Array<{
    dependencies: string[]
    devDependencies: string[]
    name?: string
    path: string
    scripts: Record<string, string>
  }>
  sourceRoots: string[]
  testFiles: string[]
  totalFiles: number
}

export const PROJECT_MEMORY_PATH =
  path.join(
    REPO_ROOT,
    ".modemnp-ai",
    "repo-memory.json"
  )

export async function readProjectMemory() {
  try {
    const content =
      await fs.readFile(
        PROJECT_MEMORY_PATH,
        "utf8"
      )

    return JSON.parse(content) as ProjectMemory
  } catch {
    return undefined
  }
}

export async function writeProjectMemory(
  memory: ProjectMemory
) {
  await fs.mkdir(
    path.dirname(PROJECT_MEMORY_PATH),
    {
      recursive: true,
    }
  )

  await fs.writeFile(
    PROJECT_MEMORY_PATH,
    `${JSON.stringify(memory, null, 2)}\n`
  )
}

export function formatProjectMemoryForPrompt(
  memory?: ProjectMemory
) {
  if (!memory) {
    return ""
  }

  return [
    "Persistent project memory:",
    `generated: ${memory.generatedAt}`,
    `packages: ${memory.packages.map((pkg) => {
      return pkg.name ?? pkg.path
    }).join(", ") || "none"}`,
    `source roots: ${memory.sourceRoots.join(", ") || "none"}`,
    `test files: ${memory.testFiles.slice(0, 20).join(", ") || "none"}`,
    `important files: ${memory.importantFiles.join(", ") || "none"}`,
  ].join("\n")
}
