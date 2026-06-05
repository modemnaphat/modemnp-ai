import fs from "node:fs/promises"
import path from "node:path"

import {
  getCurrentAccessMode,
} from "../access-mode.js"
import { REPO_ROOT } from "../repo-root.js"

const BLOCKED_SEGMENTS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  "out",
])

const BLOCKED_FILES = new Set([
  ".env",
])

export type RepoPathOptions = {
  allowSensitiveFiles?: boolean
}

export function toRelativePath(
  fullPath: string
) {
  const relativePath = path.relative(
    REPO_ROOT,
    fullPath
  ) || "."

  return relativePath.replace(/\\/g, "/")
}

export function isBlockedPath(
  fullPath: string,
  options: RepoPathOptions = {}
) {
  const relativePath =
    toRelativePath(fullPath)

  const segments =
    relativePath.split(/[\\/]+/)

  return segments.some((segment) => {
    if (BLOCKED_SEGMENTS.has(segment)) {
      return true
    }

    if (!BLOCKED_FILES.has(segment)) {
      return false
    }

    return !(
      options.allowSensitiveFiles &&
      getCurrentAccessMode() === "full_access"
    )
  })
}

export function resolveRepoPath(
  inputPath = ".",
  options: RepoPathOptions = {}
) {
  const fullPath = path.resolve(
    REPO_ROOT,
    inputPath
  )

  const relativePath =
    toRelativePath(fullPath)

  if (
    relativePath === ".." ||
    relativePath.startsWith("../") ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error(
      `Path is outside the repository: ${inputPath}`
    )
  }

  if (
    isBlockedPath(
      fullPath,
      options
    )
  ) {
    throw new Error(
      `Path is blocked for safety: ${inputPath}`
    )
  }

  return fullPath
}

export async function walkRepoFiles(
  inputPath = ".",
  options: RepoPathOptions = {}
) {
  const rootPath =
    resolveRepoPath(
      inputPath,
      options
    )

  const files: string[] = []

  async function walk(dir: string) {
    const entries = await fs.readdir(dir, {
      withFileTypes: true,
    })

    for (const entry of entries) {
      const fullPath = path.join(
        dir,
        entry.name
      )

      if (
        isBlockedPath(
          fullPath,
          options
        )
      ) {
        continue
      }

      if (entry.isDirectory()) {
        await walk(fullPath)
      } else {
        files.push(fullPath)
      }
    }
  }

  const stat = await fs.stat(rootPath)

  if (stat.isDirectory()) {
    await walk(rootPath)
  } else {
    files.push(rootPath)
  }

  return files
}
