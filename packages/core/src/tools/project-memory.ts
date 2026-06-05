import { z } from "zod"

import {
  readProjectMemory,
  writeProjectMemory,
} from "../project-memory.js"
import {
  repoMapTool,
} from "./repo-map.js"

export const getProjectMemorySchema =
  z.object({})

export const refreshProjectMemorySchema =
  z.object({
    maxFiles: z.number().int().min(20).max(2000).default(1000),
  })

export async function getProjectMemoryTool(
  input: unknown
) {
  getProjectMemorySchema.parse(input)

  const memory =
    await readProjectMemory()

  return JSON.stringify(
    {
      memory,
      ok: Boolean(memory),
    },
    null,
    2
  )
}

export async function refreshProjectMemoryTool(
  input: unknown
) {
  const {
    maxFiles,
  } =
    refreshProjectMemorySchema.parse(input)

  const repoMap = JSON.parse(
    await repoMapTool({
      maxFiles,
    })
  )

  const memory = {
    generatedAt:
      new Date().toISOString(),
    importantFiles:
      repoMap.importantFiles ?? [],
    packages:
      (repoMap.packages ?? []).map((pkg: any) => {
        return {
          dependencies:
            pkg.dependencies ?? [],
          devDependencies:
            pkg.devDependencies ?? [],
          name: pkg.name,
          path: pkg.path,
          scripts:
            pkg.scripts ?? {},
        }
      }),
    sourceRoots:
      repoMap.sourceRoots ?? [],
    testFiles:
      repoMap.testFiles ?? [],
    totalFiles:
      repoMap.totalFiles ?? 0,
  }

  await writeProjectMemory(memory)

  return JSON.stringify(
    {
      memory,
      ok: true,
    },
    null,
    2
  )
}
