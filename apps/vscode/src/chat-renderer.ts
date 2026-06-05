import type {
  AgentEvent,
} from "@modemnp-ai/core"
import * as vscode from "vscode"

function code(
  value: string
) {
  return `\`${value}\``
}

export class ChatRenderer {
  constructor(
    private stream: vscode.ChatResponseStream
  ) {}

  event(
    event: AgentEvent
  ) {
    if (event.type === "model_start") {
      this.stream.progress(
        `Trying model ${event.model}`
      )
    }

    if (event.type === "model_failed") {
      this.stream.markdown(
        new vscode.MarkdownString(
          `**Model failed:** ${code(event.model)}\n\n${event.error}`
        )
      )
    }

    if (event.type === "model_fallback") {
      this.stream.progress(
        `Falling back from ${event.fromModel} to ${event.toModel}`
      )
    }

    if (event.type === "model_success") {
      this.stream.progress(
        `Using model ${event.model}`
      )
    }

    if (event.type === "tool_start") {
      this.stream.progress(
        [
          event.display.label,
          event.display.target,
        ].filter(Boolean).join(": ")
      )
    }

    if (event.type === "tool_done") {
      this.stream.progress(
        `${event.display.label} done in ${event.durationMs}ms`
      )
    }

    if (event.type === "tool_approval_required") {
      this.stream.progress(
        [
          "Approval required",
          event.display.label,
          event.display.target,
        ].filter(Boolean).join(": ")
      )
    }

    if (event.type === "tool_rejected") {
      this.stream.markdown(
        new vscode.MarkdownString(
          `**Tool rejected:** ${event.display.target ?? event.name}`
        )
      )
    }

    if (event.type === "tool_blocked") {
      this.stream.markdown(
        new vscode.MarkdownString(
          `**Tool blocked:** ${event.display.target ?? event.name}\n\n${event.reason}`
        )
      )
    }

    if (event.type === "tool_error") {
      this.stream.markdown(
        new vscode.MarkdownString(
          `**Tool error:** ${event.display.target ?? event.name}\n\n${event.error}`
        )
      )
    }

    if (event.type === "plan_updated") {
      this.stream.progress(
        `Plan updated (${event.items.length} item(s))`
      )
    }

    if (event.type === "plan_proposed") {
      this.stream.progress(
        `Plan proposed: ${event.proposal.goal}`
      )
    }

    if (event.type === "plan_cancelled") {
      this.stream.progress("Plan cancelled")
    }

    if (event.type === "compacted") {
      this.stream.progress(
        `Compacted conversation; kept ${event.keptMessages} messages`
      )
    }
  }

  markdown(
    value: string
  ) {
    this.stream.markdown(
      new vscode.MarkdownString(value)
    )
  }
}
