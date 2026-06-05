import assert from "node:assert/strict"
import test from "node:test"

import {
  AgentSession,
  handleCommand,
  resolveModel,
} from "../src/core.ts"

test("resolveModel supports number, alias, and full id", () => {
  assert.equal(
    resolveModel("claude")?.id,
    "anthropic/claude-sonnet-4"
  )

  assert.equal(
    resolveModel("3")?.id,
    "anthropic/claude-sonnet-4"
  )

  assert.equal(
    resolveModel("openai/gpt-4.1")?.label,
    "GPT-4.1"
  )
})

test("/model selects alias and custom model ids", async () => {
  const session = new AgentSession({
    loadRepoInstructions: false,
  })

  const aliasResult =
    await handleCommand(
      "/model claude",
      session
    )

  assert.equal(aliasResult.handled, true)
  assert.equal(
    session.getSelectedModel(),
    "anthropic/claude-sonnet-4"
  )

  const customResult =
    await handleCommand(
      "/model custom vendor/model",
      session
    )

  assert.equal(customResult.handled, true)
  assert.equal(
    session.getSelectedModel(),
    "vendor/model"
  )
})
