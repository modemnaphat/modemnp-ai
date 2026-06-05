import type { AgentSession } from "./agent.js"
import {
  formatAccessMode,
  parseAccessMode,
} from "./access-mode.js"
import {
  createCustomModel,
  formatModelList,
  getDefaultModelId,
  resolveModel,
} from "./models.js"
import {
  readProjectMemory,
} from "./project-memory.js"
import {
  formatSkillDetails,
  formatSkillList,
  getSkill,
  resolveSkillName,
} from "./skills.js"
import {
  formatToolList,
} from "./tools/definitions.js"

export type CommandResult = {
  handled: boolean
  exit?: boolean
  message?: string
}

const HELP_TEXT = `
Commands:
/help            Show available commands
/model           Show available models
/model auto      Use the default fallback order
/model <n|id>    Select a model by number, alias, or id
/model custom <id> Select any OpenRouter model id
/models          Show available models
/status          Show session status
/mode            Show current access mode
/mode normal     Block sensitive files such as .env
/mode full-access Allow read-only access to sensitive files such as .env
/skills          Show available 9arm skills
/skills show <name> Show one skill's instructions
/skills on <name|all> Enable a skill
/skills off <name|all> Disable a skill
/tools           Show available tools and risk levels
/changes         Show tracked session change set
/memory          Show persistent repo memory status
/memory refresh  Refresh persistent repo memory/index
/compact         Summarize older conversation context
/plan            Show the current task plan
/plan <goal>     Propose a scoped execution plan
/plan clear      Clear the current task plan
accept           Accept a pending plan and run it
step             Accept a pending plan one step at a time
cancel           Cancel a pending plan
/clear           Clear conversation history
/exit            Exit the CLI
`

export function isCommand(
  input: string
) {
  return (
    input.trim().startsWith("/") ||
    input.trim() === "exit"
  )
}

export async function handleCommand(
  input: string,
  session: AgentSession
): Promise<CommandResult> {
  const trimmed = input.trim()

  if (trimmed === "exit") {
    return {
      handled: true,
      exit: true,
    }
  }

  if (!trimmed.startsWith("/")) {
    return {
      handled: false,
    }
  }

  const [
    command,
    ...args
  ] = trimmed.split(/\s+/)

  const value = args.join(" ")

  if (
    command === "/exit" ||
    command === "/quit"
  ) {
    return {
      handled: true,
      exit: true,
    }
  }

  if (command === "/help") {
    return {
      handled: true,
      message: HELP_TEXT.trim(),
    }
  }

  if (command === "/clear") {
    session.clear()

    return {
      handled: true,
      message: "Conversation history cleared.",
    }
  }

  if (command === "/status") {
    return {
      handled: true,
      message: [
        "Status:",
        `model: ${session.getSelectedModel() ?? `auto (${getDefaultModelId()})`}`,
        `access mode: ${formatAccessMode(session.getAccessMode())}`,
        `messages: ${session.getMessageCount()}`,
        `max tool steps: ${session.getMaxToolSteps()}`,
        `max tool result chars: ${session.getMaxToolResultChars()}`,
        `auto compact threshold: ${session.getAutoCompactMessageThreshold()}`,
        `compact keep last messages: ${session.getCompactKeepLastMessages()}`,
        `summary: ${session.getConversationSummary() ? "loaded" : "empty"}`,
        `pending plan proposal: ${session.getPendingPlanProposal() ? "yes" : "no"}`,
        `remaining plan steps: ${session.getPlanItems().filter((item) => item.status !== "completed").length}`,
        `skills: ${session.getEnabledSkills().join(", ") || "none"}`,
        `changed files: ${JSON.parse(session.getChangeSet()).filesModified.length}`,
        `instructions: ${session.getRepoInstructionFiles().join(", ") || "not loaded yet"}`,
      ].join("\n"),
    }
  }

  if (command === "/mode") {
    if (!value) {
      return {
        handled: true,
        message: [
          "Mode:",
          `current: ${formatAccessMode(session.getAccessMode())}`,
          "normal: blocks sensitive files such as .env",
          "full-access: allows read-only tools and read-only shell commands to inspect sensitive files such as .env",
        ].join("\n"),
      }
    }

    const mode =
      parseAccessMode(value)

    if (!mode) {
      return {
        handled: true,
        message:
          "Unknown mode. Use /mode normal or /mode full-access.",
      }
    }

    session.setAccessMode(mode)

    return {
      handled: true,
      message:
        `Access mode set to ${formatAccessMode(mode)}.`,
    }
  }

  if (command === "/skills") {
    if (!value) {
      return {
        handled: true,
        message:
          "Skills:\n" +
          formatSkillList(
            session.getEnabledSkills()
          ),
      }
    }

    const [
      action,
      ...skillArgs
    ] = value.split(/\s+/)

    const skillValue =
      skillArgs.join(" ")

    if (action === "show") {
      const skillName =
        resolveSkillName(skillValue)

      if (!skillName) {
        return {
          handled: true,
          message:
            "Unknown skill. Use /skills to see available skills.",
        }
      }

      const skill =
        getSkill(skillName)

      if (!skill) {
        return {
          handled: true,
          message:
            "Unknown skill. Use /skills to see available skills.",
        }
      }

      return {
        handled: true,
        message:
          formatSkillDetails(
            skill,
            session.getEnabledSkills().includes(
              skill.name
            )
          ),
      }
    }

    if (
      action === "on" ||
      action === "enable"
    ) {
      if (skillValue === "all") {
        session.enableAllSkills()

        return {
          handled: true,
          message:
            "All skills enabled.",
        }
      }

      const skillName =
        resolveSkillName(skillValue)

      if (
        !skillName ||
        !session.enableSkill(skillName)
      ) {
        return {
          handled: true,
          message:
            "Unknown skill. Use /skills to see available skills.",
        }
      }

      return {
        handled: true,
        message:
          `Skill enabled: ${skillName}`,
      }
    }

    if (
      action === "off" ||
      action === "disable"
    ) {
      if (skillValue === "all") {
        session.disableAllSkills()

        return {
          handled: true,
          message:
            "All skills disabled.",
        }
      }

      const skillName =
        resolveSkillName(skillValue)

      if (
        !skillName ||
        !session.disableSkill(skillName)
      ) {
        return {
          handled: true,
          message:
            "Unknown skill. Use /skills to see available skills.",
        }
      }

      return {
        handled: true,
        message:
          `Skill disabled: ${skillName}`,
      }
    }

    return {
      handled: true,
      message:
        "Usage: /skills, /skills show <name>, /skills on <name|all>, or /skills off <name|all>.",
    }
  }

  if (command === "/compact") {
    const summary =
      await session.compact()

    return {
      handled: true,
      message:
        "Compacted conversation summary:\n" +
        summary,
    }
  }

  if (command === "/plan") {
    if (value === "clear") {
      session.clearPlan()

      return {
        handled: true,
        message: "Plan cleared.",
      }
    }

    if (value) {
      const plan =
        await session.createPlanProposal(value)

      return {
        handled: true,
        message: plan,
      }
    }

    return {
      handled: true,
      message:
        "Plan:\n" +
        session.formatPlan(),
    }
  }

  if (command === "/tools") {
    return {
      handled: true,
      message:
        "Tools:\n" + formatToolList(),
    }
  }

  if (command === "/changes") {
    return {
      handled: true,
      message:
        "Changes:\n" +
        session.getChangeSet(),
    }
  }

  if (command === "/memory") {
    if (value === "refresh") {
      const result =
        await session.runInternalTool(
          "refresh_project_memory",
          {}
        )

      return {
        handled: true,
        message:
          "Memory:\n" + result,
      }
    }

    const memory =
      await readProjectMemory()

    return {
      handled: true,
      message:
        "Memory:\n" +
        JSON.stringify(
          {
            generatedAt:
              memory?.generatedAt ?? null,
            ok: Boolean(memory),
            path: ".modemnp-ai/repo-memory.json",
            packages:
              memory?.packages.length ?? 0,
            sourceRoots:
              memory?.sourceRoots ?? [],
            testFiles:
              memory?.testFiles.length ?? 0,
          },
          null,
          2
        ),
    }
  }

  if (
    command === "/model" ||
    command === "/models"
  ) {
    if (!value) {
      return {
        handled: true,
        message:
          "Models:\n" +
          formatModelList(
            session.getSelectedModel()
          ),
      }
    }

    if (value === "auto") {
      session.setSelectedModel(undefined)

      return {
        handled: true,
        message:
          "Model selection reset to auto fallback order.",
      }
    }

    if (value.startsWith("custom ")) {
      const customModelId =
        value.slice("custom ".length).trim()

      if (!customModelId) {
        return {
          handled: true,
          message:
            "Usage: /model custom <openrouter-model-id>",
        }
      }

      const model =
        createCustomModel(customModelId)

      session.setSelectedModel(model.id)

      return {
        handled: true,
        message:
          `Selected custom model: ${model.id}`,
      }
    }

    const model = resolveModel(value)

    if (!model) {
      if (value.includes("/")) {
        const customModel =
          createCustomModel(value)

        session.setSelectedModel(
          customModel.id
        )

        return {
          handled: true,
          message:
            `Selected custom model: ${customModel.id}`,
        }
      }

      return {
        handled: true,
        message:
          "Unknown model. Use /model to see available models, or /model custom <openrouter-model-id>.",
      }
    }

    session.setSelectedModel(model.id)

    return {
      handled: true,
      message:
        `Selected model: ${model.label} (${model.id})`,
    }
  }

  return {
    handled: true,
    message:
      `Unknown command: ${command}\nUse /help to see available commands.`,
  }
}

export async function handlePlanProposalInput(
  input: string,
  session: AgentSession
): Promise<CommandResult> {
  const trimmed =
    input.trim()

  const command =
    trimmed.toLowerCase()

  if (
    !session.getPendingPlanProposal() &&
    command !== "step" &&
    command !== "s" &&
    command !== "cancel" &&
    command !== "c"
  ) {
    return {
      handled: false,
    }
  }

  if (
    command === "cancel" ||
    command === "c"
  ) {
    if (
      !session.getPendingPlanProposal() &&
      !session.hasRunnablePlanStep()
    ) {
      return {
        handled: false,
      }
    }

    return {
      handled: true,
      message:
        session.cancelPlanProposal(),
    }
  }

  if (
    command === "accept" ||
    command === "a"
  ) {
    const result =
      await session.acceptPlanProposal(
        "auto"
      )

    return {
      handled: true,
      message: result.content,
    }
  }

  if (
    command === "step" ||
    command === "s"
  ) {
    if (!session.getPendingPlanProposal()) {
      if (!session.hasRunnablePlanStep()) {
        return {
          handled: true,
          message:
            "No pending plan steps remain.",
        }
      }

      const result =
        await session.runNextPlanStep()

      return {
        handled: true,
        message: result.content,
      }
    }

    const result =
      await session.acceptPlanProposal(
        "step"
      )

    return {
      handled: true,
      message: result.content,
    }
  }

  const refined =
    await session.refinePlanProposal(
      input
    )

  return {
    handled: true,
    message: refined,
  }
}
