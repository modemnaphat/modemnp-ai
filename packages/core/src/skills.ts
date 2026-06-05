export type Skill = {
  description: string
  instructions: string
  name: string
  source: string
}

const SOURCE =
  "thananon/9arm-skills"

export const SKILL_CATALOG: Skill[] = [
  {
    name: "debug-mantra",
    source: SOURCE,
    description:
      "Disciplined debugging workflow: reproduce, trace the fail path, falsify hypotheses, and keep a breadcrumb ledger.",
    instructions: [
      "Trigger when the user reports a bug, failing behavior, stack trace, regression, or asks to debug.",
      "At the start of a debugging session, recite the four-step mantra exactly once.",
      "Do not propose a fix until there is a reliable repro or a clear user-provided repro artifact.",
      "Trace the actual fail path before editing. Prefer debugger, then source trace and knob enumeration, then temporary instrumentation.",
      "Generate multiple hypotheses and run a disproof before committing to one.",
      "Keep a short experiment ledger and make the final root cause consistent with every breadcrumb.",
    ].join("\n"),
  },
  {
    name: "scrutinize",
    source: SOURCE,
    description:
      "Outsider-perspective review of plans, PRs, diffs, and code changes with intent, trace, verification, and concise findings.",
    instructions: [
      "Trigger when the user asks for review, audit, sanity check, second opinion, PR review, plan review, or code review.",
      "First state the intent and ask whether a smaller or simpler approach would achieve the same goal.",
      "Trace the real code path end to end, including unchanged code around the diff.",
      "Verify each claim against actual code behavior and tests.",
      "Report findings first, ordered by severity. Each finding needs consequence, evidence, and a concrete suggested change.",
      "If no issues are found, state what paths were traced and what residual risk remains.",
    ].join("\n"),
  },
  {
    name: "post-mortem",
    source: SOURCE,
    description:
      "Engineering post-mortem writer for fixed and validated bugs: summary, root cause, mechanism, fix, validation, and follow-ups.",
    instructions: [
      "Trigger after a debug session lands a fix, or when the user asks for post-mortem, RCA, root cause writeup, or bug documentation.",
      "Refuse to draft until these are known: reliable repro, root cause, fix, and validation.",
      "Use code identifiers and concrete mechanism details for engineering readers.",
      "Separate symptom, root cause, why it produced the symptom, fix, how it was found, why it slipped through, validation, and action items.",
      "Never invent owners, validation runs, root cause, or action items.",
      "Offer a management-talk version only after the engineering record exists.",
    ].join("\n"),
  },
  {
    name: "management-talk",
    source: SOURCE,
    description:
      "Rewrite engineering content for leadership, PMs, release managers, Slack, JIRA comments, standups, email, or meeting talking points.",
    instructions: [
      "Trigger when the user asks for management, exec, PM, release, leadership, status update, Slack, standup, email, or less-jargony wording.",
      "Keep product names, JIRA keys, PR numbers, customer or workload identifiers, and owner names.",
      "Strip low-level code identifiers unless the audience explicitly needs them.",
      "Translate mechanism into plain engineering-org language without lying or inventing facts.",
      "Shape output for the requested channel: JIRA, Slack, standup, email, or talking points.",
      "If the channel is unclear, ask one short question.",
    ].join("\n"),
  },
]

export const DEFAULT_ENABLED_SKILLS =
  SKILL_CATALOG.map((skill) => {
    return skill.name
  })

export function getSkill(
  name: string
) {
  return SKILL_CATALOG.find((skill) => {
    return skill.name === name
  })
}

export function resolveSkillName(
  value: string
) {
  const normalized =
    value.trim().toLowerCase()

  return SKILL_CATALOG.find((skill) => {
    return skill.name === normalized
  })?.name
}

export function formatSkillList(
  enabledSkillNames: string[]
) {
  const enabled =
    new Set(enabledSkillNames)

  return SKILL_CATALOG.map((skill) => {
    const marker =
      enabled.has(skill.name)
        ? "*"
        : " "

    return `${marker} ${skill.name} - ${skill.description}`
  }).join("\n")
}

export function formatSkillDetails(
  skill: Skill,
  enabled: boolean
) {
  return [
    `Skill: ${skill.name}`,
    `source: ${skill.source}`,
    `enabled: ${enabled ? "yes" : "no"}`,
    `description: ${skill.description}`,
    "",
    "Instructions:",
    skill.instructions,
  ].join("\n")
}

export function formatEnabledSkillsForPrompt(
  enabledSkillNames: string[]
) {
  const enabled =
    new Set(enabledSkillNames)

  const skills = SKILL_CATALOG.filter((skill) => {
    return enabled.has(skill.name)
  })

  if (!skills.length) {
    return ""
  }

  return [
    "Enabled skills from thananon/9arm-skills:",
    "",
    ...skills.map((skill) => {
      return [
        `## ${skill.name}`,
        skill.description,
        skill.instructions,
      ].join("\n")
    }),
  ].join("\n\n")
}
