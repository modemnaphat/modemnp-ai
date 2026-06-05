import type {
  AgentEvent,
} from "@modemnp-ai/core"
import chalk from "chalk"
import ora from "ora"
import type {
  Ora,
} from "ora"

import {
  formatCommandMessage,
  formatDuration,
  heading,
  label,
} from "./formatters.js"

export class CliRenderer {
  private spinner?: Ora

  prompt() {
    return `${chalk.green.bold("You")} ${chalk.dim("›")} `
  }

  event(
    event: AgentEvent
  ) {
    if (event.type === "model_start") {
      this.startProgress(
        "Thinking",
        event.model
      )
    }

    if (event.type === "model_failed") {
      this.warn(
        "Model failed",
        `${event.model}\n${event.error}`
      )
    }

    if (event.type === "model_fallback") {
      this.info(
        "Fallback",
        `${event.fromModel} -> ${event.toModel}`
      )
    }

    if (event.type === "model_success") {
      this.stopProgress(
        "Ready",
        event.model
      )
    }

    if (event.type === "tool_start") {
      this.startProgress(
        event.display.label,
        event.display.target,
        event.display.detail
      )
    }

    if (event.type === "tool_done") {
      this.stopProgress(
        `${event.display.label} done`,
        [
          event.display.target,
          formatDuration(event.durationMs),
        ].filter(Boolean).join(" - ")
      )
    }

    if (event.type === "tool_approval_required") {
      this.info(
        "Approval required",
        [
          event.display.label,
          event.display.target,
          event.reason,
        ].filter(Boolean).join("\n")
      )
    }

    if (event.type === "tool_rejected") {
      this.failProgress(
        "Tool rejected",
        event.display.target ??
          event.name
      )
    }

    if (event.type === "tool_blocked") {
      this.failProgress(
        "Tool blocked",
        [
          event.display.target ??
            event.name,
          event.reason,
        ].filter(Boolean).join("\n")
      )
    }

    if (event.type === "tool_error") {
      this.failProgress(
        "Tool error",
        [
          event.display.target ??
            event.name,
          event.error,
        ].filter(Boolean).join("\n")
      )
    }

    if (event.type === "tool_limit") {
      this.warn(
        "Tool limit",
        `Stopped after ${event.maxToolSteps} tool steps.`
      )
    }

    if (event.type === "plan_updated") {
      this.info(
        "Plan updated",
        `${event.items.length} item(s)`
      )
    }

    if (event.type === "plan_proposed") {
      this.info(
        "Plan proposed",
        event.proposal.goal
      )
    }

    if (event.type === "plan_cancelled") {
      this.warn(
        "Plan cancelled",
        ""
      )
    }

    if (event.type === "compacted") {
      this.info(
        "Compacted",
        `Kept ${event.keptMessages} recent messages.`
      )
    }
  }

  command(
    message: string
  ) {
    this.stopAnyProgress()
    console.log("")
    console.log(heading("System"))
    console.log(formatCommandMessage(message))
    console.log("")
  }

  answer(
    message: string
  ) {
    this.stopAnyProgress()
    console.log("")
    console.log(heading("Assistant"))
    console.log(message)
    console.log("")
  }

  error(
    message: string
  ) {
    this.stopAnyProgress()
    console.log("")
    console.log(chalk.red.bold("ERROR"))
    console.log(message)
    console.log("")
  }

  approval(
    title: string,
    details?: unknown
  ) {
    this.stopAnyProgress()
    console.log("")
    console.log(heading("Approval Required"))
    console.log(title)

    if (details !== undefined) {
      console.log("")
      console.log(formatApprovalDetails(details))
    }
  }

  private info(
    title: string,
    message: string
  ) {
    this.stopAnyProgress()
    console.log(
      `${chalk.cyan.bold(title)}${message ? `\n${message}` : ""}`
    )
  }

  private warn(
    title: string,
    message: string
  ) {
    this.stopAnyProgress()
    console.log(
      `${chalk.yellow.bold(title)}${message ? `\n${message}` : ""}`
    )
  }

  private startProgress(
    labelText: string,
    target?: string,
    detail?: string
  ) {
    this.stopAnyProgress()

    const text = [
      chalk.bold(labelText),
      target,
    ].filter(Boolean).join(": ")

    this.spinner = ora(text).start()

    if (detail) {
      console.log(
        chalk.dim(detail)
      )
    }
  }

  private stopProgress(
    title: string,
    message?: string
  ) {
    if (this.spinner) {
      this.spinner.succeed(
        [
          title,
          message,
        ].filter(Boolean).join(" - ")
      )
      this.spinner = undefined
      return
    }

    this.info(title, message ?? "")
  }

  private failProgress(
    title: string,
    message?: string
  ) {
    if (this.spinner) {
      this.spinner.fail(
        [
          title,
          message,
        ].filter(Boolean).join(" - ")
      )
      this.spinner = undefined
      return
    }

    this.warn(title, message ?? "")
  }

  private stopAnyProgress() {
    if (this.spinner) {
      this.spinner.stop()
      this.spinner = undefined
    }
  }
}

export function formatApprovalDetails(
  details: unknown
) {
  const preview =
    formatToolApprovalPreview(details)

  if (preview) {
    return preview
  }

  if (
    typeof details !== "object" ||
    details === null
  ) {
    return String(details)
  }

  const entries =
    Object.entries(details)

  return entries.map(([key, value]) => {
    if (
      typeof value === "object" &&
      value !== null
    ) {
      return [
        label(`${key}:`),
        JSON.stringify(
          value,
          null,
          2
        ),
      ].join("\n")
    }

    return `${label(`${key}:`)} ${String(value)}`
  }).join("\n")
}

function formatToolApprovalPreview(
  details: unknown
) {
  if (
    typeof details !== "object" ||
    details === null ||
    !("toolName" in details) ||
    typeof details.toolName !== "string"
  ) {
    return undefined
  }

  const reason =
    "reason" in details &&
    typeof details.reason === "string"
      ? details.reason
      : undefined

  const args =
    "args" in details
      ? details.args
      : undefined

  const lines: string[] = []

  if (reason) {
    lines.push(
      `${label("reason:")} ${reason}`
    )
  }

  if (
    typeof args !== "object" ||
    args === null
  ) {
    lines.push(
      `${label("args:")} ${String(args)}`
    )

    return lines.join("\n")
  }

  const toolName =
    details.toolName

  if (toolName === "write_file") {
    const path =
      getStringField(args, "path")
    const content =
      getStringField(args, "content")

    lines.push(
      `${label("action:")} write file`,
      `${label("path:")} ${path ?? "(missing)"}`
    )

    if (content !== undefined) {
      lines.push(
        "",
        heading("Preview"),
        formatCodePreview(content)
      )
    }

    return lines.join("\n")
  }

  if (toolName === "edit_file") {
    const path =
      getStringField(args, "path")
    const search =
      getStringField(args, "search")
    const replace =
      getStringField(args, "replace")

    lines.push(
      `${label("action:")} edit file`,
      `${label("path:")} ${path ?? "(missing)"}`
    )

    if (search !== undefined) {
      lines.push(
        "",
        heading("Find"),
        formatCodePreview(search, {
          maxLines: 10,
        })
      )
    }

    if (replace !== undefined) {
      lines.push(
        "",
        heading("Replace With"),
        formatCodePreview(replace, {
          maxLines: 10,
        })
      )
    }

    return lines.join("\n")
  }

  if (toolName === "apply_patch") {
    const path =
      getStringField(args, "path")
    const patches =
      "patches" in args &&
      Array.isArray(args.patches)
        ? args.patches
        : []

    lines.push(
      `${label("action:")} apply patch`,
      `${label("path:")} ${path ?? "(missing)"}`,
      `${label("patches:")} ${patches.length}`
    )

    const firstPatch =
      patches[0]

    if (
      typeof firstPatch === "object" &&
      firstPatch !== null
    ) {
      const search =
        getStringField(firstPatch, "search")
      const replace =
        getStringField(firstPatch, "replace")

      if (search !== undefined) {
        lines.push(
          "",
          heading("First Patch Find"),
          formatCodePreview(search, {
            maxLines: 8,
          })
        )
      }

      if (replace !== undefined) {
        lines.push(
          "",
          heading("First Patch Replace"),
          formatCodePreview(replace, {
            maxLines: 8,
          })
        )
      }
    }

    return lines.join("\n")
  }

  if (toolName === "shell") {
    const command =
      getStringField(args, "command")

    lines.push(
      `${label("action:")} run shell command`
    )

    if (command !== undefined) {
      lines.push(
        "",
        heading("Command"),
        formatCodePreview(command, {
          maxLines: 6,
        })
      )
    }

    return lines.join("\n")
  }

  lines.push(
    `${label("tool:")} ${toolName}`,
    formatCompactJson(args)
  )

  return lines.join("\n")
}

function getStringField(
  value: object,
  key: string
) {
  if (
    key in value &&
    typeof value[
      key as keyof typeof value
    ] === "string"
  ) {
    return value[
      key as keyof typeof value
    ]
  }

  return undefined
}

function formatCompactJson(
  value: unknown
) {
  const json =
    JSON.stringify(
      value,
      null,
      2
    )

  if (json.length <= 2000) {
    return json
  }

  return `${json.slice(0, 2000)}\n${label("... truncated ...")}`
}

function formatCodePreview(
  content: string,
  options: {
    maxChars?: number
    maxLines?: number
  } = {}
) {
  const maxLines =
    options.maxLines ?? 18
  const maxChars =
    options.maxChars ?? 4000

  const limitedContent =
    content.length > maxChars
      ? content.slice(0, maxChars)
      : content

  const lines =
    limitedContent.split(/\r?\n/)

  const shownLines =
    lines.slice(0, maxLines)

  const width =
    String(
      Math.min(
        lines.length,
        maxLines
      )
    ).length

  const preview = shownLines.map((line, index) => {
    const number =
      String(index + 1).padStart(
        width,
        " "
      )

    return `${label(`${number} |`)} ${line}`
  })

  if (
    lines.length > maxLines ||
    content.length > maxChars
  ) {
    preview.push(
      label(
        `... truncated ${Math.max(0, lines.length - maxLines)} more line(s) ...`
      )
    )
  }

  return preview.join("\n")
}
