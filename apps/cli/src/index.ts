import readline from "node:readline/promises"
import { stdin, stdout } from "node:process"

import {
  AgentSession,
  handlePlanProposalInput,
  handleCommand,
  isCommand,
} from "@modemnp-ai/core"
import { askApproval } from "./approval.js"
import {
  completeInput,
} from "./completion.js"
import {
  CliRenderer,
} from "./renderer.js"
import {
  selectModel,
} from "./model-picker.js"

const rl = readline.createInterface({
  completer: completeInput,
  input: stdin,
  output: stdout,
})

const renderer = new CliRenderer()
let approveAllCriticalTools = false

const session = new AgentSession({
  onEvent: (event) => {
    renderer.event(event)
  },

  approvalHandler: async (request) => {
    if (approveAllCriticalTools) {
      return true
    }

    const choice = await askApproval(
      rl,
      `Tool requires approval: ${request.toolName}`,
      {
        toolName: request.toolName,
        reason: request.reason,
        args: request.args,
      }
    )

    if (choice === "yes_all") {
      approveAllCriticalTools = true
      return true
    }

    return choice === "yes"
  },
})

async function main() {
  while (true) {
    const input = await rl.question(
      renderer.prompt()
    )

    if (!input.trim()) {
      continue
    }

    const planResult =
      await handlePlanProposalInput(
        input,
        session
      )

    if (planResult.message) {
      renderer.command(planResult.message)
    }

    if (planResult.handled) {
      continue
    }

    if (isCommand(input)) {
      if (
        input.trim() === "/model" ||
        input.trim() === "/models"
      ) {
        const selectedModel =
          await selectModel(
            rl,
            session.getSelectedModel()
          )

        if (selectedModel) {
          const result =
            await handleCommand(
              selectedModel === "auto"
                ? "/model auto"
                : `/model ${selectedModel}`,
              session
            )

          if (result.message) {
            renderer.command(result.message)
          }

          continue
        }

        renderer.command(
          "Model selection cancelled."
        )
        continue
      }

      const result =
        await handleCommand(input, session)

      if (result.message) {
        renderer.command(result.message)
      }

      if (result.exit) {
        rl.close()
        process.exit(0)
      }

      if (result.handled) {
        continue
      }
    }

    try {
      const result =
        await session.run(input)

      renderer.answer(result.content)
    } catch (error: any) {
      renderer.error(error.message)
    }
  }
}

main()
