import {
  MODELS,
  SKILL_CATALOG,
} from "@modemnp-ai/core"

const ROOT_COMMANDS = [
  "/clear",
  "/changes",
  "/compact",
  "/exit",
  "/help",
  "/memory",
  "/mode",
  "/model",
  "/models",
  "/plan",
  "/skills",
  "/status",
  "/tools",
]

const PLAIN_COMMANDS = [
  "accept",
  "cancel",
  "exit",
  "step",
]

const MODE_VALUES = [
  "full-access",
  "normal",
]

const PLAN_VALUES = [
  "clear",
]

const MEMORY_VALUES = [
  "refresh",
]

const SKILL_ACTIONS = [
  "off",
  "on",
  "show",
]

function getModelValues() {
  return [
    "auto",
    "custom",
    ...MODELS.flatMap((model, index) => {
      return [
        String(index + 1),
        model.id,
        model.label,
        ...(model.aliases ?? []),
      ]
    }),
  ]
}

function getSkillValues() {
  return [
    "all",
    ...SKILL_CATALOG.map((skill) => {
      return skill.name
    }),
  ]
}

function uniqueSorted(
  values: string[]
) {
  return Array.from(
    new Set(values)
  ).sort((left, right) => {
    return left.localeCompare(right)
  })
}

function matching(
  values: string[],
  fragment: string,
  options: {
    appendSpace?: boolean
  } = {}
) {
  const normalizedFragment =
    fragment.toLowerCase()

  return uniqueSorted(values)
    .filter((value) => {
      return value
        .toLowerCase()
        .startsWith(normalizedFragment)
    })
    .map((value) => {
      return options.appendSpace
        ? `${value} `
        : value
    })
}

function completeToken(
  line: string,
  values: string[],
  options: {
    appendSpace?: boolean
  } = {}
): [string[], string] {
  const fragment =
    line.match(/(\S*)$/)?.[1] ?? ""

  const matches =
    matching(
      values,
      fragment,
      options
    )

  return [
    matches,
    fragment,
  ]
}

function splitCommandLine(
  line: string
) {
  const hasTrailingSpace =
    /\s$/.test(line)

  const tokens =
    line.trimStart().split(/\s+/).filter(Boolean)

  if (
    hasTrailingSpace &&
    tokens.length
  ) {
    tokens.push("")
  }

  return tokens
}

export function completeInput(
  line: string
): [string[], string] {
  const trimmedStart =
    line.trimStart()

  if (!trimmedStart) {
    return [
      PLAIN_COMMANDS,
      line,
    ]
  }

  if (!trimmedStart.startsWith("/")) {
    return completeToken(
      line,
      PLAIN_COMMANDS,
      {
        appendSpace: true,
      }
    )
  }

  const tokens =
    splitCommandLine(trimmedStart)

  const command =
    tokens[0] ?? ""

  if (tokens.length <= 1) {
    return [
      matching(
        ROOT_COMMANDS,
        command,
        {
          appendSpace: true,
        }
      ),
      command,
    ]
  }

  if (
    command === "/mode"
  ) {
    return completeToken(
      trimmedStart,
      MODE_VALUES,
      {
        appendSpace: true,
      }
    )
  }

  if (
    command === "/plan"
  ) {
    return completeToken(
      trimmedStart,
      PLAN_VALUES,
      {
        appendSpace: true,
      }
    )
  }

  if (
    command === "/memory"
  ) {
    return completeToken(
      trimmedStart,
      MEMORY_VALUES,
      {
        appendSpace: true,
      }
    )
  }

  if (
    command === "/model" ||
    command === "/models"
  ) {
    if (
      tokens[1] === "custom" &&
      tokens.length >= 3
    ) {
      return [
        [],
        tokens[tokens.length - 1] ?? "",
      ]
    }

    return completeToken(
      trimmedStart,
      getModelValues(),
      {
        appendSpace: true,
      }
    )
  }

  if (command === "/skills") {
    if (tokens.length === 2) {
      return completeToken(
        trimmedStart,
        SKILL_ACTIONS,
        {
          appendSpace: true,
        }
      )
    }

    if (
      [
        "off",
        "on",
        "show",
      ].includes(tokens[1] ?? "")
    ) {
      return completeToken(
        trimmedStart,
        getSkillValues(),
        {
          appendSpace: true,
        }
      )
    }
  }

  return [
    [],
    line,
  ]
}
