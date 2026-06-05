import assert from "node:assert/strict"
import test from "node:test"

import {
  classifyShellCommand,
} from "../src/tools/shell-policy.ts"
import {
  withAccessMode,
} from "../src/access-mode.ts"

test("shell policy classifies safe validation commands", () => {
  assert.equal(
    classifyShellCommand(
      "npx tsc -p apps/cli/tsconfig.json --noEmit"
    ).level,
    "safe"
  )

  assert.equal(
    classifyShellCommand("rg model apps/cli/src").level,
    "safe"
  )
})

test("shell policy treats writes as critical", () => {
  assert.equal(
    classifyShellCommand(
      "npx tsc --noEmit > out.txt"
    ).level,
    "critical"
  )

  assert.equal(
    classifyShellCommand("npm install").level,
    "critical"
  )
})

test("shell policy blocks destructive commands", () => {
  assert.equal(
    classifyShellCommand("git reset --hard").level,
    "blocked"
  )

  assert.equal(
    classifyShellCommand("rm -rf node_modules").level,
    "blocked"
  )
})

test("shell policy blocks env file reads unless full access is active", async () => {
  assert.equal(
    classifyShellCommand(
      "Get-Content .env"
    ).level,
    "blocked"
  )

  await withAccessMode(
    "full_access",
    async () => {
      assert.equal(
        classifyShellCommand(
          "Get-Content .env"
        ).level,
        "safe"
      )
    }
  )
})
