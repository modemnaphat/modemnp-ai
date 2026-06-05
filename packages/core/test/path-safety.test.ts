import assert from "node:assert/strict"
import test from "node:test"

import {
  resolveRepoPath,
  toRelativePath,
} from "../src/tools/path-safety.ts"
import {
  withAccessMode,
} from "../src/access-mode.ts"

test("path safety blocks secrets and outside paths", () => {
  assert.throws(() => {
    resolveRepoPath(".env")
  }, /blocked/)

  assert.throws(() => {
    resolveRepoPath("../outside.txt")
  }, /outside/)
})

test("path safety allows sensitive reads only in full access", async () => {
  assert.throws(() => {
    resolveRepoPath(
      ".env",
      {
        allowSensitiveFiles: true,
      }
    )
  }, /blocked/)

  await withAccessMode(
    "full_access",
    async () => {
      const fullPath =
        resolveRepoPath(
          ".env",
          {
            allowSensitiveFiles: true,
          }
        )

      assert.equal(
        toRelativePath(fullPath),
        ".env"
      )

      assert.throws(() => {
        resolveRepoPath(".env")
      }, /blocked/)
    }
  )
})

test("path safety returns forward-slash relative paths", () => {
  const fullPath =
    resolveRepoPath(
      "packages/core/src/agent.ts"
    )

  assert.equal(
    toRelativePath(fullPath),
    "packages/core/src/agent.ts"
  )
})
