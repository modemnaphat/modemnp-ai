import {
  AgentSession,
  handleCommand,
  handlePlanProposalInput,
  isCommand,
} from "@modemnp-ai/core"
import * as vscode from "vscode"

import {
  ChatRenderer,
} from "./chat-renderer.js"

function getConfiguredModel() {
  const value =
    vscode.workspace
      .getConfiguration("modemnp")
      .get<string>("model")

  return value?.trim() || undefined
}

export function activate(
  context: vscode.ExtensionContext
) {
  const session = new AgentSession({
    selectedModel: getConfiguredModel(),

    approvalHandler: async (request) => {
      const answer =
        await vscode.window.showWarningMessage(
          [
            `Tool requires approval: ${request.toolName}`,
            request.reason,
          ].join("\n\n"),
          {
            modal: true,
          },
          "Approve"
        )

      return answer === "Approve"
    },
  })

  const handler: vscode.ChatRequestHandler =
    async (
      request,
      _context,
      stream,
      token
    ) => {
      if (token.isCancellationRequested) {
        return
      }

      const renderer =
        new ChatRenderer(stream)

      session.setEventHandler((event) => {
        renderer.event(event)
      })

      const commandInput = request.command
        ? `/${request.command} ${request.prompt}`.trim()
        : request.prompt

      const planResult =
        await handlePlanProposalInput(
          commandInput,
          session
        )

      if (planResult.handled) {
        if (planResult.message) {
          renderer.markdown(planResult.message)
        }

        return
      }

      if (isCommand(commandInput)) {
        const result =
          await handleCommand(
            commandInput,
            session
          )

        if (result.message) {
          renderer.markdown(result.message)
        }

        return
      }

      const result =
        await session.run(commandInput)

      renderer.markdown(result.content)
    }

  const participant =
    vscode.chat.createChatParticipant(
      "modemnp-ai.agent",
      handler
    )

  context.subscriptions.push(participant)
}

export function deactivate() {}
