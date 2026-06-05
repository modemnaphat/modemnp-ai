import assert from "node:assert/strict"
import test from "node:test"

import {
  AgentSession,
  handleCommand,
  handlePlanProposalInput,
} from "../src/core.ts"

function createMockClient(
  create: (input: any) => unknown
) {
  return {
    chat: {
      completions: {
        create,
      },
    },
  } as any
}

test("agent returns tool errors to the model and recovers", async () => {
  let calls = 0

  const client = createMockClient(
    async ({ messages }: any) => {
      calls++

      if (calls === 1) {
        return {
          choices: [
            {
              message: {
                role: "assistant",
                tool_calls: [
                  {
                    id: "call_1",
                    type: "function",
                    function: {
                      name: "read_file",
                      arguments: JSON.stringify({
                        path: ".env",
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }
      }

      const toolMessage =
        messages.findLast((message: any) => {
          return message.role === "tool"
        })

      return {
        choices: [
          {
            message: {
              role: "assistant",
              content: toolMessage.content.includes("ERROR:")
                ? "recovered"
                : "failed",
            },
          },
        ],
      }
    }
  )

  const session = new AgentSession({
    client,
    loadRepoInstructions: false,
  })

  const result = await session.run("test")

  assert.equal(result.content, "recovered")
})

test("agent emits tool display progress events", async () => {
  let calls = 0
  const events: any[] = []

  const client = createMockClient(
    async () => {
      calls++

      if (calls === 1) {
        return {
          choices: [
            {
              message: {
                role: "assistant",
                tool_calls: [
                  {
                    id: "call_1",
                    type: "function",
                    function: {
                      name: "read_file",
                      arguments: JSON.stringify({
                        path: "packages/core/src/models.ts",
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }
      }

      return {
        choices: [
          {
            message: {
              role: "assistant",
              content: "done",
            },
          },
        ],
      }
    }
  )

  const session = new AgentSession({
    client,
    loadRepoInstructions: false,
    onEvent: (event) => {
      events.push(event)
    },
  })

  await session.run("test")

  const toolStart = events.find((event) => {
    return event.type === "tool_start"
  })

  const toolDone = events.find((event) => {
    return event.type === "tool_done"
  })

  assert.equal(
    toolStart.display.label,
    "Reading file"
  )
  assert.equal(
    toolStart.display.target,
    "packages/core/src/models.ts"
  )
  assert.equal(
    typeof toolDone.durationMs,
    "number"
  )
})

test("agent runs parallel read-only tool calls and tracks change set", async () => {
  let calls = 0

  const client = createMockClient(
    async ({ messages }: any) => {
      calls++

      if (calls === 1) {
        return {
          choices: [
            {
              message: {
                role: "assistant",
                tool_calls: [
                  {
                    id: "call_1",
                    type: "function",
                    function: {
                      name: "read_file",
                      arguments: JSON.stringify({
                        path: "packages/core/src/models.ts",
                      }),
                    },
                  },
                  {
                    id: "call_2",
                    type: "function",
                    function: {
                      name: "read_file",
                      arguments: JSON.stringify({
                        path: "packages/core/src/skills.ts",
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }
      }

      const toolMessages =
        messages.filter((message: any) => {
          return message.role === "tool"
        })

      assert.equal(toolMessages.length, 2)
      assert.equal(
        toolMessages[0].tool_call_id,
        "call_1"
      )
      assert.equal(
        toolMessages[1].tool_call_id,
        "call_2"
      )

      return {
        choices: [
          {
            message: {
              role: "assistant",
              content: "done",
            },
          },
        ],
      }
    }
  )

  const session = new AgentSession({
    client,
    loadRepoInstructions: false,
  })

  const result =
    await session.run("read files")

  assert.equal(result.content, "done")

  const changeSet =
    JSON.parse(session.getChangeSet())

  assert.deepEqual(
    changeSet.filesRead,
    [
      "packages/core/src/models.ts",
      "packages/core/src/skills.ts",
    ]
  )
})

test("get_change_set returns tracked session state", async () => {
  let calls = 0

  const client = createMockClient(
    async () => {
      calls++

      if (calls === 1) {
        return {
          choices: [
            {
              message: {
                role: "assistant",
                tool_calls: [
                  {
                    id: "call_1",
                    type: "function",
                    function: {
                      name: "get_change_set",
                      arguments: "{}",
                    },
                  },
                ],
              },
            },
          ],
        }
      }

      return {
        choices: [
          {
            message: {
              role: "assistant",
              content: "done",
            },
          },
        ],
      }
    }
  )

  const session = new AgentSession({
    client,
    loadRepoInstructions: false,
  })

  await session.run("state")

  const changeSet =
    JSON.parse(session.getChangeSet())

  assert.equal(
    changeSet.toolsRun.some((tool: any) => {
      return tool.name === "get_change_set"
    }),
    true
  )
})

test("critical tools request approval before emitting tool_start", async () => {
  const events: any[] = []

  const client = createMockClient(
    async () => {
      return {
        choices: [
          {
            message: {
              role: "assistant",
              tool_calls: [
                {
                  id: "call_1",
                  type: "function",
                  function: {
                    name: "write_file",
                    arguments: JSON.stringify({
                      path: "CLAUDE.md",
                      content: "test",
                    }),
                  },
                },
              ],
            },
          },
        ],
      }
    }
  )

  const session = new AgentSession({
    client,
    loadRepoInstructions: false,
    maxToolSteps: 1,
    approvalHandler: async () => false,
    onEvent: (event) => {
      events.push(event)
    },
  })

  await session.run("create CLAUDE.md")

  assert.equal(
    events.some((event) => {
      return event.type === "tool_approval_required"
    }),
    true
  )

  assert.equal(
    events.some((event) => {
      return event.type === "tool_start"
    }),
    false
  )

  assert.equal(
    events.some((event) => {
      return event.type === "tool_rejected"
    }),
    true
  )
})

test("/mode switches session access mode", async () => {
  const session = new AgentSession({
    loadRepoInstructions: false,
  })

  assert.equal(
    session.getAccessMode(),
    "normal"
  )

  const fullAccess =
    await handleCommand(
      "/mode full-access",
      session
    )

  assert.equal(fullAccess.handled, true)
  assert.equal(
    session.getAccessMode(),
    "full_access"
  )
  assert.match(
    fullAccess.message ?? "",
    /full-access/
  )

  const status =
    await handleCommand(
      "/status",
      session
    )

  assert.match(
    status.message ?? "",
    /access mode: full-access/
  )

  await handleCommand(
    "/mode normal",
    session
  )

  assert.equal(
    session.getAccessMode(),
    "normal"
  )
})

test("/skills lists, shows, enables, and disables skills", async () => {
  const session = new AgentSession({
    loadRepoInstructions: false,
  })

  assert.equal(
    session.getEnabledSkills().includes(
      "debug-mantra"
    ),
    true
  )

  const listed =
    await handleCommand(
      "/skills",
      session
    )

  assert.equal(listed.handled, true)
  assert.match(
    listed.message ?? "",
    /debug-mantra/
  )
  assert.match(
    listed.message ?? "",
    /scrutinize/
  )

  const shown =
    await handleCommand(
      "/skills show scrutinize",
      session
    )

  assert.match(
    shown.message ?? "",
    /Trace the real code path/
  )

  const disabled =
    await handleCommand(
      "/skills off debug-mantra",
      session
    )

  assert.match(
    disabled.message ?? "",
    /disabled/
  )
  assert.equal(
    session.getEnabledSkills().includes(
      "debug-mantra"
    ),
    false
  )

  await handleCommand(
    "/skills on debug-mantra",
    session
  )

  assert.equal(
    session.getEnabledSkills().includes(
      "debug-mantra"
    ),
    true
  )
})

test("/changes returns session change set", async () => {
  const session = new AgentSession({
    loadRepoInstructions: false,
  })

  const result =
    await handleCommand(
      "/changes",
      session
    )

  assert.equal(result.handled, true)
  assert.match(
    result.message ?? "",
    /filesModified/
  )
})

test("/plan proposal can refine and run step-by-step", async () => {
  const proposal = {
    summary:
      "Create a small API endpoint with validation.",
    scopeQuestions: [
      "Which framework should be used?",
    ],
    assumptions: [
      "Use the existing project structure.",
    ],
    items: [
      {
        content: "Inspect API structure",
        status: "pending",
      },
      {
        content: "Implement endpoint",
        status: "pending",
      },
    ],
  }

  const client = createMockClient(
    async ({ tools }: any) => {
      if (!tools) {
        return {
          choices: [
            {
              message: {
                content:
                  JSON.stringify(proposal),
              },
            },
          ],
        }
      }

      return {
        choices: [
          {
            message: {
              role: "assistant",
              content: "step done",
            },
          },
        ],
      }
    }
  )

  const session = new AgentSession({
    client,
    loadRepoInstructions: false,
    autoCompactMessageThreshold: 999,
  })

  const planned =
    await handleCommand(
      "/plan create api",
      session
    )

  assert.equal(planned.handled, true)
  assert.equal(
    Boolean(
      session.getPendingPlanProposal()
    ),
    true
  )

  const firstStep =
    await handlePlanProposalInput(
      "step",
      session
    )

  assert.equal(firstStep.message, "step done")
  assert.equal(
    session.getPlanItems()[0].status,
    "completed"
  )

  const secondStep =
    await handlePlanProposalInput(
      "step",
      session
    )

  assert.equal(secondStep.message, "step done")
  assert.equal(
    session.getPlanItems()[1].status,
    "completed"
  )
})
