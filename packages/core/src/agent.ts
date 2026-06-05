import {
  getDefaultClient,
} from "./openrouter.js"
import { getModelOrder } from "./models.js"
import {
  buildSystemPrompt,
} from "./system-prompt.js"
import {
  withAccessMode,
} from "./access-mode.js"
import {
  createChangeSetState,
  formatChangeSet,
  formatChangeSetForPrompt,
  recordToolUse,
} from "./change-set.js"
import {
  loadRepoInstructions,
} from "./repo-instructions.js"
import {
  formatProjectMemoryForPrompt,
  readProjectMemory,
} from "./project-memory.js"
import {
  DEFAULT_ENABLED_SKILLS,
  formatEnabledSkillsForPrompt,
  getSkill,
} from "./skills.js"
import { tools } from "./tools/index.js"
import {
  getToolRisk,
  TOOL_DEFINITIONS,
} from "./tools/definitions.js"
import {
  truncateToolResult,
} from "./tools/tool-result.js"
import {
  getToolDisplay,
} from "./tools/display.js"

import type {
  ToolDisplay,
} from "./tools/display.js"
import type {
  AccessMode,
} from "./access-mode.js"
import type {
  ChangeSetState,
} from "./change-set.js"

export type ApprovalRequest = {
  toolName: string
  args: unknown
  reason: string
}

export type PlanItemStatus =
  | "pending"
  | "in_progress"
  | "completed"

export type PlanItem = {
  content: string
  status: PlanItemStatus
}

export type PlanProposal = {
  goal: string
  summary: string
  scopeQuestions: string[]
  assumptions: string[]
  items: PlanItem[]
}

export type AgentEvent =
  | {
      type: "model_start"
      model: string
    }
  | {
      type: "model_failed"
      model: string
      error: string
    }
  | {
      type: "model_fallback"
      fromModel: string
      toModel: string
    }
  | {
      type: "model_success"
      model: string
    }
  | {
      type: "tool_start"
      name: string
      args: unknown
      display: ToolDisplay
    }
  | {
      type: "tool_done"
      name: string
      args: unknown
      display: ToolDisplay
      durationMs: number
    }
  | {
      type: "tool_approval_required"
      name: string
      args: unknown
      display: ToolDisplay
      reason: string
    }
  | {
      type: "tool_rejected"
      name: string
      display: ToolDisplay
    }
  | {
      type: "tool_blocked"
      name: string
      reason: string
      display: ToolDisplay
    }
  | {
      type: "tool_error"
      name: string
      error: string
      display: ToolDisplay
    }
  | {
      type: "tool_limit"
      maxToolSteps: number
    }
  | {
      type: "plan_updated"
      items: PlanItem[]
    }
  | {
      type: "plan_proposed"
      proposal: PlanProposal
    }
  | {
      type: "plan_cancelled"
    }
  | {
      type: "compacted"
      summary: string
      keptMessages: number
    }

export type AgentRunResult = {
  content: string
  stopReason: "final" | "tool_limit"
}

export type CompactOptions = {
  keepLastMessages?: number
}

export type AgentSessionOptions = {
  accessMode?: AccessMode
  client?: any
  enabledSkills?: string[]
  maxToolSteps?: number
  maxToolResultChars?: number
  autoCompactMessageThreshold?: number
  compactKeepLastMessages?: number
  selectedModel?: string
  repoInstructions?: string
  loadRepoInstructions?: boolean
  approvalHandler?: (
    request: ApprovalRequest
  ) => Promise<boolean>
  onEvent?: (event: AgentEvent) => void
}

const DEFAULT_MAX_TOOL_STEPS = 20
const DEFAULT_AUTO_COMPACT_MESSAGE_THRESHOLD = 60
const DEFAULT_COMPACT_KEEP_LAST_MESSAGES = 12
const PARALLEL_READ_ONLY_TOOLS = new Set([
  "analyze_test_failure",
  "final_self_check",
  "find_references",
  "find_symbols",
  "get_change_set",
  "get_file_outline",
  "get_project_memory",
  "get_repo_map",
  "get_task_recipe",
  "get_validation_plan",
  "get_workspace_diff",
  "get_workspace_state",
  "grep_search",
  "list_files",
  "read_file",
  "read_file_range",
  "read_many_files",
])

export class AgentSession {
  private client?: any
  private messages: any[] = []
  private maxToolSteps: number
  private maxToolResultChars: number
  private autoCompactMessageThreshold: number
  private compactKeepLastMessages: number
  private accessMode: AccessMode
  private changeSet: ChangeSetState
  private enabledSkills: Set<string>
  private selectedModel?: string
  private conversationSummary?: string
  private planItems: PlanItem[] = []
  private pendingPlanProposal?: PlanProposal
  private activePlanGoal?: string
  private repoInstructions?: string
  private repoInstructionFiles: string[] = []
  private shouldLoadRepoInstructions: boolean
  private didLoadRepoInstructions = false
  private approvalHandler?: (
    request: ApprovalRequest
  ) => Promise<boolean>
  private onEvent?: (event: AgentEvent) => void

  constructor(
    options: AgentSessionOptions = {}
  ) {
    this.client =
      options.client

    this.maxToolSteps =
      options.maxToolSteps ??
      DEFAULT_MAX_TOOL_STEPS

    this.maxToolResultChars =
      options.maxToolResultChars ??
      20000

    this.autoCompactMessageThreshold =
      options.autoCompactMessageThreshold ??
      DEFAULT_AUTO_COMPACT_MESSAGE_THRESHOLD

    this.compactKeepLastMessages =
      options.compactKeepLastMessages ??
      DEFAULT_COMPACT_KEEP_LAST_MESSAGES

    this.accessMode =
      options.accessMode ?? "normal"

    this.changeSet =
      createChangeSetState()

    this.enabledSkills =
      new Set(
        options.enabledSkills ??
        DEFAULT_ENABLED_SKILLS
      )

    this.selectedModel =
      options.selectedModel

    this.repoInstructions =
      options.repoInstructions

    this.shouldLoadRepoInstructions =
      options.loadRepoInstructions ?? true

    this.approvalHandler =
      options.approvalHandler

    this.onEvent =
      options.onEvent
  }

  getSelectedModel() {
    return this.selectedModel
  }

  getMessageCount() {
    return this.messages.length
  }

  getMaxToolSteps() {
    return this.maxToolSteps
  }

  getMaxToolResultChars() {
    return this.maxToolResultChars
  }

  getAutoCompactMessageThreshold() {
    return this.autoCompactMessageThreshold
  }

  getCompactKeepLastMessages() {
    return this.compactKeepLastMessages
  }

  getAccessMode() {
    return this.accessMode
  }

  getChangeSet() {
    return formatChangeSet(this.changeSet)
  }

  getEnabledSkills() {
    return Array.from(
      this.enabledSkills
    )
  }

  getConversationSummary() {
    return this.conversationSummary
  }

  getPlanItems() {
    return this.planItems
  }

  getPendingPlanProposal() {
    return this.pendingPlanProposal
  }

  getRepoInstructionFiles() {
    return this.repoInstructionFiles
  }

  setSelectedModel(
    model?: string
  ) {
    this.selectedModel = model
  }

  setAccessMode(
    mode: AccessMode
  ) {
    this.accessMode = mode
  }

  enableSkill(
    name: string
  ) {
    if (!getSkill(name)) {
      return false
    }

    this.enabledSkills.add(name)
    return true
  }

  disableSkill(
    name: string
  ) {
    if (!getSkill(name)) {
      return false
    }

    this.enabledSkills.delete(name)
    return true
  }

  enableAllSkills() {
    for (const name of DEFAULT_ENABLED_SKILLS) {
      this.enabledSkills.add(name)
    }
  }

  disableAllSkills() {
    this.enabledSkills.clear()
  }

  setEventHandler(
    handler?: (event: AgentEvent) => void
  ) {
    this.onEvent = handler
  }

  async runInternalTool(
    name: keyof typeof tools,
    args: unknown
  ) {
    const result =
      await withAccessMode(
        this.accessMode,
        async () => {
          return await tools[name](args)
        }
      )

    const output =
      truncateToolResult(
        result,
        this.maxToolResultChars
      )

    recordToolUse(
      this.changeSet,
      name,
      args,
      output
    )

    return output
  }

  clear() {
    this.messages = []
    this.conversationSummary = undefined
    this.planItems = []
    this.pendingPlanProposal = undefined
    this.activePlanGoal = undefined
    this.changeSet = createChangeSetState()
  }

  async run(
    input: string
  ): Promise<AgentRunResult> {
    this.messages.push({
      role: "user",
      content: input,
    })

    const result =
      await this.runLoop()

    await this.maybeAutoCompact()

    return result
  }

  updatePlan(
    items: PlanItem[]
  ) {
    const inProgressCount = items.filter(
      (item) => item.status === "in_progress"
    ).length

    if (inProgressCount > 1) {
      throw new Error(
        "Only one plan item can be in_progress."
      )
    }

    this.planItems = items

    this.emit({
      type: "plan_updated",
      items,
    })
  }

  clearPlan() {
    this.updatePlan([])
  }

  async createPlanFromGoal(
    goal: string
  ) {
    const response =
      await this.createPlan(goal)

    this.updatePlan(response)

    return this.formatPlan()
  }

  async createPlanProposal(
    goal: string
  ) {
    const proposal =
      await this.createPlanProposalFromModel(
        goal
      )

    this.pendingPlanProposal = proposal

    this.updatePlan(proposal.items)

    this.emit({
      type: "plan_proposed",
      proposal,
    })

    return this.formatPlanProposal(proposal)
  }

  async refinePlanProposal(
    answer: string
  ) {
    if (!this.pendingPlanProposal) {
      throw new Error(
        "No pending plan proposal."
      )
    }

    const proposal =
      await this.createPlanProposalFromModel(
        this.pendingPlanProposal.goal,
        answer,
        this.pendingPlanProposal
      )

    this.pendingPlanProposal = proposal

    this.updatePlan(proposal.items)

    this.emit({
      type: "plan_proposed",
      proposal,
    })

    return this.formatPlanProposal(proposal)
  }

  cancelPlanProposal() {
    this.pendingPlanProposal = undefined
    this.activePlanGoal = undefined

    this.emit({
      type: "plan_cancelled",
    })

    return "Plan cancelled."
  }

  async acceptPlanProposal(
    mode: "auto" | "step"
  ) {
    if (!this.pendingPlanProposal) {
      throw new Error(
        "No pending plan proposal."
      )
    }

    const proposal =
      this.pendingPlanProposal

    const items = proposal.items.map(
      (item, index) => {
        return {
          content: item.content,
          status:
            index === 0
              ? "in_progress" as const
              : "pending" as const,
        }
      }
    )

    this.updatePlan(items)

    this.pendingPlanProposal = undefined
    this.activePlanGoal = proposal.goal

    if (mode === "step") {
      return await this.runNextPlanStep()
    }

    const instruction = [
      `Execute this accepted plan end to end: ${proposal.goal}`,
      "",
      this.formatPlanProposal(proposal),
      "",
      "Work through all steps. Ask for approval only when a tool requires it.",
    ].join("\n")

    return await this.run(instruction)
  }

  hasRunnablePlanStep() {
    return this.planItems.some((item) => {
      return (
        item.status === "pending" ||
        item.status === "in_progress"
      )
    })
  }

  async runNextPlanStep() {
    const stepIndex = this.planItems.findIndex(
      (item) => {
        return (
          item.status === "in_progress" ||
          item.status === "pending"
        )
      }
    )

    if (stepIndex === -1) {
      return {
        content:
          "No pending plan steps remain.",
        stopReason: "final" as const,
      }
    }

    const step =
      this.planItems[stepIndex]

    this.updatePlan(
      this.planItems.map((item, index) => {
        if (index < stepIndex) {
          return {
            ...item,
            status: "completed",
          }
        }

        if (index === stepIndex) {
          return {
            ...item,
            status: "in_progress",
          }
        }

        return {
          ...item,
          status:
            item.status === "completed"
              ? "completed"
              : "pending",
        }
      })
    )

    const result = await this.run(
      [
        `Execute only this approved plan step: ${step.content}`,
        this.activePlanGoal
          ? `Overall goal: ${this.activePlanGoal}`
          : "",
        "",
        `Current plan:\n${this.formatPlan()}`,
        "",
        "Stop after this step and summarize what remains. Do not start the next step.",
      ].filter(Boolean).join("\n")
    )

    this.updatePlan(
      this.planItems.map((item, index) => {
        if (index === stepIndex) {
          return {
            ...item,
            status: "completed",
          }
        }

        return item
      })
    )

    return result
  }

  formatPlanProposal(
    proposal = this.pendingPlanProposal
  ) {
    if (!proposal) {
      return "No pending plan proposal."
    }

    const questions =
      proposal.scopeQuestions.length
        ? proposal.scopeQuestions
            .map((question, index) => {
              return `${index + 1}. ${question}`
            })
            .join("\n")
        : "No scope questions."

    const assumptions =
      proposal.assumptions.length
        ? proposal.assumptions
            .map((assumption) => {
              return `- ${assumption}`
            })
            .join("\n")
        : "No assumptions."

    return [
      `Goal: ${proposal.goal}`,
      "",
      `Summary:\n${proposal.summary}`,
      "",
      `Scope questions:\n${questions}`,
      "",
      `Assumptions:\n${assumptions}`,
      "",
      `Plan:\n${this.formatPlanItems(proposal.items)}`,
      "",
      "Reply with:",
      "- accept: run the full plan automatically",
      "- step: run the first step only",
      "- cancel: cancel this plan",
      "- or answer the scope questions to refine the plan",
    ].join("\n")
  }

  formatPlan() {
    if (!this.planItems.length) {
      return "No active plan."
    }

    return this.formatPlanItems(
      this.planItems
    )
  }

  private formatPlanItems(
    items: PlanItem[]
  ) {
    return items
      .map((item, index) => {
        return `${index + 1}. [${item.status}] ${item.content}`
      })
      .join("\n")
  }

  async compact(
    options: CompactOptions = {}
  ) {
    if (!this.messages.length) {
      return "No conversation history to compact."
    }

    const keepLastMessages =
      options.keepLastMessages ??
      this.compactKeepLastMessages

    const messagesToSummarize =
      this.messages.slice(
        0,
        Math.max(
          0,
          this.messages.length - keepLastMessages
        )
      )

    if (!messagesToSummarize.length) {
      return "Conversation is already compact."
    }

    const recentMessages =
      this.messages.slice(-keepLastMessages)

    const transcript =
      this.formatTranscript(
        messagesToSummarize
      )

    const previousSummary =
      this.conversationSummary
        ? `Previous summary:\n${this.conversationSummary}\n\n`
        : ""

    const summary =
      await this.createSummary(
        `${previousSummary}Transcript to compact:\n\n${transcript}`
      )

    this.conversationSummary = summary
    this.messages = recentMessages

    this.emit({
      type: "compacted",
      summary,
      keptMessages: recentMessages.length,
    })

    return summary
  }

  private emit(
    event: AgentEvent
  ) {
    this.onEvent?.(event)
  }

  private getClient() {
    if (!this.client) {
      this.client = getDefaultClient()
    }

    return this.client
  }

  private async getSystemPrompt() {
    if (
      !this.didLoadRepoInstructions &&
      this.shouldLoadRepoInstructions &&
      this.repoInstructions === undefined
    ) {
      const instructions =
        await loadRepoInstructions()

      this.repoInstructions =
        instructions.content

      this.repoInstructionFiles =
        instructions.files

      this.didLoadRepoInstructions = true
    }

    const projectMemory =
      await readProjectMemory()

    const extraContext = [
      formatProjectMemoryForPrompt(
        projectMemory
      ),
      formatChangeSetForPrompt(
        this.changeSet
      ),
    ].filter(Boolean).join("\n\n")

    return buildSystemPrompt(
      this.repoInstructions,
      this.conversationSummary,
      this.formatPlan(),
      this.accessMode,
      formatEnabledSkillsForPrompt(
        this.getEnabledSkills()
      ),
      extraContext
    )
  }

  private formatTranscript(
    messages: any[]
  ) {
    const transcript = messages
      .map((message, index) => {
        const parts = [
          `Message ${index + 1}`,
          `role: ${message.role}`,
        ]

        if (message.content) {
          parts.push(
            `content:\n${message.content}`
          )
        }

        if (message.tool_calls?.length) {
          parts.push(
            `tool_calls:\n${JSON.stringify(
              message.tool_calls,
              null,
              2
            )}`
          )
        }

        if (message.name) {
          parts.push(`name: ${message.name}`)
        }

        return parts.join("\n")
      })
      .join("\n\n---\n\n")

    return truncateToolResult(
      transcript,
      60000
    )
  }

  private async createSummary(
    transcript: string
  ) {
    const models = getModelOrder(
      this.selectedModel
    )

    for (
      let index = 0;
      index < models.length;
      index++
    ) {
      const model = models[index]

      try {
        this.emit({
          type: "model_start",
          model,
        })

        const response =
          await this.getClient().chat.completions.create({
            model,

            stream: false,

            messages: [
              {
                role: "system",
                content:
                  "Summarize this coding-agent conversation for future continuation. Preserve user goals, decisions, changed files, validation results, open tasks, errors, and constraints. Be concise but specific.",
              },
              {
                role: "user",
                content: transcript,
              },
            ],
          })

        return response.choices[0].message.content ??
          ""
      } catch (error: any) {
        this.emit({
          type: "model_failed",
          model,
          error:
            error?.error?.message ||
            error.message,
        })
      }
    }

    throw new Error("All models failed")
  }

  private parsePlanResponse(
    content: string
  ) {
    const match = content.match(
      /\[[\s\S]*\]/
    )

    if (!match) {
      throw new Error(
        "Model did not return a JSON plan array."
      )
    }

    const parsed = JSON.parse(match[0])

    if (!Array.isArray(parsed)) {
      throw new Error(
        "Model plan response must be an array."
      )
    }

    return parsed.map((item: any): PlanItem => {
      if (
        !item ||
        typeof item.content !== "string" ||
        ![
          "pending",
          "in_progress",
          "completed",
        ].includes(item.status)
      ) {
        throw new Error(
          "Each generated plan item requires content and a valid status."
        )
      }

      return {
        content: item.content,
        status: item.status,
      }
    })
  }

  private parsePlanProposalResponse(
    goal: string,
    content: string
  ): PlanProposal {
    const match = content.match(
      /\{[\s\S]*\}/
    )

    if (!match) {
      throw new Error(
        "Model did not return a JSON plan proposal object."
      )
    }

    const parsed = JSON.parse(match[0])

    if (
      !parsed ||
      typeof parsed.summary !== "string" ||
      !Array.isArray(parsed.scopeQuestions) ||
      !Array.isArray(parsed.assumptions) ||
      !Array.isArray(parsed.items)
    ) {
      throw new Error(
        "Plan proposal must include summary, scopeQuestions, assumptions, and items."
      )
    }

    const items = parsed.items.map(
      (item: any): PlanItem => {
        if (
          !item ||
          typeof item.content !== "string"
        ) {
          throw new Error(
            "Each proposal item requires content."
          )
        }

        return {
          content: item.content,
          status: "pending",
        }
      }
    )

    return {
      goal,
      summary: parsed.summary,
      scopeQuestions:
        parsed.scopeQuestions.filter(
          (question: unknown) => {
            return typeof question === "string"
          }
        ),
      assumptions:
        parsed.assumptions.filter(
          (assumption: unknown) => {
            return typeof assumption === "string"
          }
        ),
      items,
    }
  }

  private async createPlanProposalFromModel(
    goal: string,
    scopeAnswer?: string,
    previousProposal?: PlanProposal
  ) {
    const prompt = [
      `Goal: ${goal}`,
      "",
      previousProposal
        ? `Previous proposal:\n${this.formatPlanProposal(previousProposal)}`
        : "",
      scopeAnswer
        ? `User scope answer / refinement:\n${scopeAnswer}`
        : "",
    ].filter(Boolean).join("\n\n")

    const models = getModelOrder(
      this.selectedModel
    )

    for (
      let index = 0;
      index < models.length;
      index++
    ) {
      const model = models[index]

      try {
        this.emit({
          type: "model_start",
          model,
        })

        const response =
          await this.getClient().chat.completions.create({
            model,

            stream: false,

            messages: [
              {
                role: "system",
                content:
                  "Create a Claude Code style execution plan proposal for a coding agent. Ask only the most important scope questions, state assumptions, and produce a practical step plan. Return only JSON object with fields: summary string, scopeQuestions string[], assumptions string[], items array. Each item has content string and status pending. Do not mark any item in_progress yet.",
              },
              {
                role: "user",
                content: prompt,
              },
            ],
          })

        const content =
          response.choices[0].message.content ??
          ""

        return this.parsePlanProposalResponse(
          goal,
          content
        )
      } catch (error: any) {
        this.emit({
          type: "model_failed",
          model,
          error:
            error?.error?.message ||
            error.message,
        })
      }
    }

    throw new Error("All models failed")
  }

  private async createPlan(
    goal: string
  ) {
    for (
      const model of getModelOrder(
        this.selectedModel
      )
    ) {
      try {
        this.emit({
          type: "model_start",
          model,
        })

        const response =
          await this.getClient().chat.completions.create({
            model,

            stream: false,

            messages: [
              {
                role: "system",
                content:
                  "Create a concise coding-agent task plan. Return only a JSON array. Each item must have content and status. Use statuses pending, in_progress, completed. Put exactly one item as in_progress and the rest pending.",
              },
              {
                role: "user",
                content: goal,
              },
            ],
          })

        const content =
          response.choices[0].message.content ??
          ""

        return this.parsePlanResponse(content)
      } catch (error: any) {
        this.emit({
          type: "model_failed",
          model,
          error:
            error?.error?.message ||
            error.message,
        })
      }
    }

    throw new Error("All models failed")
  }

  private async maybeAutoCompact() {
    if (
      this.messages.length <=
      this.autoCompactMessageThreshold
    ) {
      return
    }

    await this.compact({
      keepLastMessages:
        this.compactKeepLastMessages,
    })
  }

  private async createCompletion() {
    const systemPrompt =
      await this.getSystemPrompt()

    const models = getModelOrder(
      this.selectedModel
    )

    for (
      let index = 0;
      index < models.length;
      index++
    ) {
      const model = models[index]

      try {
        this.emit({
          type: "model_start",
          model,
        })

        const response =
          await this.getClient().chat.completions.create({
            model,

            stream: false,

            messages: [
              {
                role: "system",
                content: systemPrompt,
              },

              ...this.messages,
            ],

            tools: TOOL_DEFINITIONS,
          })

        this.emit({
          type: "model_success",
          model,
        })

        return response
      } catch (error: any) {
        this.emit({
          type: "model_failed",
          model,
          error:
            error?.error?.message ||
            error.message,
        })

        const nextModel =
          models[index + 1]

        if (nextModel) {
          this.emit({
            type: "model_fallback",
            fromModel: model,
            toModel: nextModel,
          })
        }
      }
    }

    throw new Error("All models failed")
  }

  private async runToolCall(
    toolCall: any
  ) {
    if (toolCall.type !== "function") {
      return null
    }

    const name =
      toolCall.function.name

    let args: unknown

    try {
      args = JSON.parse(
        toolCall.function.arguments || "{}"
      )
    } catch {
      return "Invalid tool arguments."
    }

    const display =
      getToolDisplay(name, args)
    let startedAt = 0

    const emitToolStart = () => {
      startedAt = Date.now()
      this.emit({
        type: "tool_start",
        name,
        args,
        display,
      })
    }

    const emitToolDone = () => {
      this.emit({
        type: "tool_done",
        name,
        args,
        display,
        durationMs:
          Date.now() - startedAt,
      })
    }

    if (name === "update_plan") {
      try {
        emitToolStart()

        if (
          typeof args !== "object" ||
          args === null ||
          !("items" in args) ||
          !Array.isArray(args.items)
        ) {
          throw new Error(
            "update_plan requires an items array."
          )
        }

        const items = args.items.map(
          (item: any): PlanItem => {
            if (
              !item ||
              typeof item.content !== "string" ||
              ![
                "pending",
                "in_progress",
                "completed",
              ].includes(item.status)
            ) {
              throw new Error(
                "Each plan item requires content and a valid status."
              )
            }

            return {
              content: item.content,
              status: item.status,
            }
          }
        )

        this.updatePlan(items)

        emitToolDone()

        return this.recordAndReturn(
          name,
          args,
          this.formatPlan()
        )
      } catch (error: any) {
        this.emit({
          type: "tool_error",
          name,
          error: error.message,
          display,
        })

        return this.recordAndReturn(
          name,
          args,
          `ERROR:\n${error.message}`
        )
      }
    }

    if (name === "get_change_set") {
      return this.recordAndReturn(
        name,
        args,
        formatChangeSet(this.changeSet)
      )
    }

    if (!(name in tools)) {
      return this.recordAndReturn(
        name,
        args,
        `Unknown tool: ${name}`
      )
    }

    const risk =
      await withAccessMode(
        this.accessMode,
        async () => {
          return getToolRisk(
            name,
            args
          )
        }
      )

    if (risk.level === "blocked") {
      this.emit({
        type: "tool_blocked",
        name,
        reason: risk.reason,
        display,
      })

      return this.recordAndReturn(
        name,
        args,
        `Tool blocked: ${risk.reason}`
      )
    }

    if (risk.level === "critical") {
      if (!this.approvalHandler) {
        return this.recordAndReturn(
          name,
          args,
          "Tool requires approval, but no approval handler is configured."
        )
      }

      this.emit({
        type: "tool_approval_required",
        name,
        args,
        display,
        reason: risk.reason,
      })

      const approved =
        await this.approvalHandler({
          toolName: name,
          args,
          reason: risk.reason,
        })

      if (!approved) {
        this.emit({
          type: "tool_rejected",
          name,
          display,
        })

        return this.recordAndReturn(
          name,
          args,
          "Tool rejected by user."
        )
      }
    }

    try {
      emitToolStart()

      const result =
        await withAccessMode(
          this.accessMode,
          async () => {
            return await tools[
              name as keyof typeof tools
            ](args)
          }
        )

      emitToolDone()

      return this.recordAndReturn(
        name,
        args,
        truncateToolResult(
          result,
          this.maxToolResultChars
        )
      )
    } catch (error: any) {
      this.emit({
        type: "tool_error",
        name,
        error: error.message,
        display,
      })

      return this.recordAndReturn(
        name,
        args,
        truncateToolResult(
          `ERROR:\n${error.message}`,
          this.maxToolResultChars
        )
      )
    }
  }

  private recordAndReturn(
    name: string,
    args: unknown,
    result: string
  ) {
    recordToolUse(
      this.changeSet,
      name,
      args,
      result
    )

    return result
  }

  private canRunToolCallInParallel(
    toolCall: any
  ) {
    return (
      toolCall.type === "function" &&
      PARALLEL_READ_ONLY_TOOLS.has(
        toolCall.function.name
      )
    )
  }

  private async runLoop():
    Promise<AgentRunResult> {
    for (
      let step = 0;
      step < this.maxToolSteps;
      step++
    ) {
      const response =
        await this.createCompletion()

      const message =
        response.choices[0].message

      this.messages.push(message)

      if (!message.tool_calls?.length) {
        return {
          content: message.content ?? "",
          stopReason: "final",
        }
      }

      const toolCalls =
        message.tool_calls

      const toolResults =
        toolCalls.every((toolCall: any) => {
          return this.canRunToolCallInParallel(
            toolCall
          )
        })
          ? await Promise.all(
              toolCalls.map((toolCall: any) => {
                return this.runToolCall(toolCall)
              })
            )
          : await this.runToolCallsSerially(
              toolCalls
            )

      for (
        let index = 0;
        index < toolCalls.length;
        index++
      ) {
        const result =
          toolResults[index]

        if (result === null) {
          continue
        }

        this.messages.push({
          role: "tool",

          tool_call_id: toolCalls[index].id,

          content: result,
        })
      }
    }

    this.emit({
      type: "tool_limit",
      maxToolSteps: this.maxToolSteps,
    })

    return {
      content:
        `Stopped after ${this.maxToolSteps} tool steps.`,
      stopReason: "tool_limit",
    }
  }

  private async runToolCallsSerially(
    toolCalls: any[]
  ) {
    const results = []

    for (const toolCall of toolCalls) {
      results.push(
        await this.runToolCall(toolCall)
      )
    }

    return results
  }
}
