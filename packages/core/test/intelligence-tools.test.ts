import assert from "node:assert/strict"
import fs from "node:fs/promises"
import path from "node:path"
import test from "node:test"

import {
  REPO_ROOT,
} from "../src/repo-root.ts"
import {
  tools,
} from "../src/tools/index.ts"

test("get_repo_map returns packages and source roots", async () => {
  const result = JSON.parse(
    await tools.get_repo_map({
      maxFiles: 100,
    })
  )

  assert.equal(result.packages.some((pkg: any) => {
    return pkg.name === "@modemnp-ai/core"
  }), true)

  assert.equal(result.sourceRoots.includes("packages/core/src"), true)
})

test("get_file_outline and find_symbols use parser-based symbols", async () => {
  const outline = JSON.parse(
    await tools.get_file_outline({
      path: "packages/core/src/models.ts",
    })
  )

  assert.equal(outline.symbols.some((symbol: any) => {
    return symbol.name === "resolveModel"
  }), true)

  const symbols = JSON.parse(
    await tools.find_symbols({
      query: "resolveModel",
      path: "packages/core/src",
    })
  )

  assert.equal(symbols.matches.some((symbol: any) => {
    return symbol.name === "resolveModel"
  }), true)
})

test("find_references returns line snippets", async () => {
  const references = JSON.parse(
    await tools.find_references({
      query: "MODEL_CONFIG",
      path: "packages/core/src",
      maxResults: 5,
    })
  )

  assert.equal(references.matches.length > 0, true)
  assert.equal(typeof references.matches[0].line, "number")
})

test("task recipe and validation plan provide deterministic guidance", async () => {
  const recipe = JSON.parse(
    await tools.get_task_recipe({
      task: "add api endpoint",
    })
  )

  assert.equal(recipe.recipe.name, "Add API endpoint")

  const plan = JSON.parse(
    await tools.get_validation_plan({
      changedPaths: [
        "packages/core/src/tools/index.ts",
      ],
    })
  )

  assert.equal(plan.commands.length > 0, true)
  assert.equal(plan.recommendations.length > 0, true)
})

test("run_validation_plan skips unsafe commands and final_self_check returns checklist", async () => {
  const validation = JSON.parse(
    await tools.run_validation_plan({
      commands: [
        "npm install",
      ],
    })
  )

  assert.equal(validation.results[0].skipped, true)

  const selfCheck = JSON.parse(
    await tools.final_self_check({
      validationOk: true,
      notes: [],
    })
  )

  assert.equal(Array.isArray(selfCheck.checklist), true)
})

test("structured_edit applies validated line edits", async () => {
  await fs.mkdir(
    path.join(
      REPO_ROOT,
      ".modemnp-ai"
    ),
    {
      recursive: true,
    }
  )

  const filePath =
    ".modemnp-ai/structured-edit-test.txt"

  await fs.writeFile(
    path.join(
      REPO_ROOT,
      filePath
    ),
    "one\ntwo\nthree\n"
  )

  try {
    const result = JSON.parse(
      await tools.structured_edit({
        path: filePath,
        edits: [
          {
            operation: "replace_range",
            startLine: 2,
            endLine: 2,
            content: "TWO",
          },
          {
            operation: "insert_after",
            line: 3,
            content: "four",
          },
        ],
      })
    )

    assert.equal(result.edits, 2)

    const content =
      await fs.readFile(
        path.join(
          REPO_ROOT,
          filePath
        ),
        "utf8"
      )

    assert.equal(
      content,
      "one\nTWO\nthree\nfour\n"
    )
  } finally {
    await fs.rm(
      path.join(
        REPO_ROOT,
        filePath
      ),
      {
        force: true,
      }
    )
  }
})

test("analyze_test_failure parses TypeScript and test output", async () => {
  const result = JSON.parse(
    await tools.analyze_test_failure({
      text: [
        "src/index.ts(3,5): error TS2322: Type 'string' is not assignable to type 'number'.",
        "✖ formats command output",
      ].join("\n"),
    })
  )

  assert.equal(result.failureCount, 2)
  assert.equal(result.failures[0].type, "typescript")
  assert.equal(result.failures[0].file, "src/index.ts")
  assert.equal(result.failures[1].type, "test")
})

test("project memory can be refreshed and read", async () => {
  try {
    const result = JSON.parse(
      await tools.refresh_project_memory({
        maxFiles: 100,
      })
    )

    assert.equal(result.ok, true)
    assert.equal(
      result.memory.sourceRoots.includes(
        "packages/core/src"
      ),
      true
    )

    const memory = JSON.parse(
      await tools.get_project_memory({})
    )

    assert.equal(memory.ok, true)
  } finally {
    await fs.rm(
      path.join(
        REPO_ROOT,
        ".modemnp-ai/repo-memory.json"
      ),
      {
        force: true,
      }
    )
  }
})
