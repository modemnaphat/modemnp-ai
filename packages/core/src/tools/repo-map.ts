import fs from "node:fs/promises"
import path from "node:path"
import { z } from "zod"

import { REPO_ROOT } from "../repo-root.js"
import {
  resolveRepoPath,
  toRelativePath,
  walkRepoFiles,
} from "./path-safety.js"

export const repoMapSchema = z.object({
  path: z.string().default("."),
  maxFiles: z.number().int().min(20).max(1000).default(300),
})

const IMPORTANT_FILES = new Set([
  "package.json",
  "tsconfig.json",
  "vite.config.ts",
  "next.config.js",
  "next.config.ts",
  "AGENTS.md",
  "CLAUDE.md",
  "README.md",
])

async function readJson(
  file: string
) {
  try {
    return JSON.parse(
      await fs.readFile(file, "utf8")
    )
  } catch {
    return undefined
  }
}

export async function repoMapTool(
  input: unknown
) {
  const {
    path: rootPath,
    maxFiles,
  } = repoMapSchema.parse(input)

  const root =
    resolveRepoPath(rootPath)

  const files = await walkRepoFiles(
    toRelativePath(root)
  )

  const relativeFiles = files
    .map(toRelativePath)
    .sort()

  const packageFiles = relativeFiles.filter((file) => {
    return file.endsWith("package.json")
  })

  const packages = []

  for (const packageFile of packageFiles) {
    const json = await readJson(
      path.join(REPO_ROOT, packageFile)
    )

    if (!json) {
      continue
    }

    packages.push({
      path: packageFile,
      name: json.name,
      private: json.private,
      scripts: json.scripts ?? {},
      dependencies: Object.keys(json.dependencies ?? {}),
      devDependencies: Object.keys(json.devDependencies ?? {}),
      workspaces: json.workspaces,
    })
  }

  const directories = Array.from(
    new Set(
      relativeFiles.map((file) => {
        return file.split("/")[0]
      })
    )
  ).sort()

  const importantFiles = relativeFiles.filter((file) => {
    return IMPORTANT_FILES.has(path.basename(file))
  })

  const sourceRoots = relativeFiles
    .filter((file) => {
      return /(^|\/)src\//.test(file)
    })
    .map((file) => {
      return file.split("/src/")[0] + "/src"
    })

  const testFiles = relativeFiles.filter((file) => {
    return /\.(test|spec)\.[cm]?[tj]sx?$/.test(file)
  })

  return JSON.stringify(
    {
      repoRoot: REPO_ROOT,
      scannedPath: toRelativePath(root),
      directories,
      packages,
      importantFiles,
      sourceRoots: Array.from(new Set(sourceRoots)).sort(),
      testFiles,
      files: relativeFiles.slice(0, maxFiles),
      truncated: relativeFiles.length > maxFiles,
      totalFiles: relativeFiles.length,
    },
    null,
    2
  )
}
