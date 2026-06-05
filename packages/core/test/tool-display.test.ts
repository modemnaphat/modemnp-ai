import assert from "node:assert/strict"
import test from "node:test"

import {
  getToolDisplay,
} from "../src/core.ts"

test("tool display describes file and shell targets", () => {
  assert.deepEqual(
    getToolDisplay(
      "read_file",
      {
        path: "packages/core/src/agent.ts",
      }
    ),
    {
      label: "Reading file",
      target:
        "packages/core/src/agent.ts",
    }
  )

  assert.deepEqual(
    getToolDisplay(
      "shell",
      {
        command: "npm run typecheck",
      }
    ),
    {
      label: "Running command",
      target: "npm run typecheck",
    }
  )
})

test("tool display handles missing args safely", () => {
  assert.deepEqual(
    getToolDisplay("grep_search", {}),
    {
      label: "Searching",
      target: undefined,
      detail: ".",
    }
  )
})
