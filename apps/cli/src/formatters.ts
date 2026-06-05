import chalk from "chalk"

export function formatDuration(
  durationMs: number
) {
  if (durationMs < 1000) {
    return `${durationMs}ms`
  }

  return `${(durationMs / 1000).toFixed(1)}s`
}

export function formatCommandMessage(
  message: string
) {
  if (message.startsWith("Models:\n")) {
    return formatModels(message)
  }

  if (message.startsWith("Status:\n")) {
    return formatKeyValueSection(
      "Session",
      message.slice("Status:\n".length)
    )
  }

  if (message.startsWith("Mode:\n")) {
    return formatKeyValueSection(
      "Access Mode",
      message.slice("Mode:\n".length)
    )
  }

  if (message.startsWith("Tools:\n")) {
    return formatTools(message)
  }

  if (message.startsWith("Changes:\n")) {
    return `${heading("Changes")}\n${message.slice("Changes:\n".length)}`
  }

  if (message.startsWith("Memory:\n")) {
    return `${heading("Memory")}\n${message.slice("Memory:\n".length)}`
  }

  if (message.startsWith("Skills:\n")) {
    return formatSkills(message)
  }

  if (message.startsWith("Skill: ")) {
    return `${heading("Skill")}\n${message}`
  }

  if (message.startsWith("Plan:\n")) {
    return `${heading("Plan")}\n${message.slice("Plan:\n".length)}`
  }

  if (message.startsWith("Goal: ")) {
    return `${heading("Plan Proposal")}\n${message}`
  }

  if (
    message.startsWith(
      "Compacted conversation summary:\n"
    )
  ) {
    return `${heading("Compacted")}\n${message.slice(
      "Compacted conversation summary:\n".length
    )}`
  }

  return message
}

export function heading(
  value: string
) {
  return chalk.bold.cyan(value)
}

export function label(
  value: string
) {
  return chalk.dim(value)
}

function formatModels(
  message: string
) {
  const lines = message
    .slice("Models:\n".length)
    .split(/\r?\n/)
    .filter(Boolean)

  const formatted = lines.map((line) => {
    const match = line.match(
      /^([* ])\s+(\d+)\.\s+(.+)\s+\(([^)]+)\)(?: aliases: ([^-]+?))?(?: - (.+))?$/
    )

    if (!match) {
      return line
    }

    const [
      ,
      marker,
      index,
      name,
      id,
      aliases,
      description,
    ] = match

    const active =
      marker === "*"
        ? chalk.green("*")
        : " "

    return [
      `${active} ${chalk.bold(`${index}. ${name}`)}`,
      `   ${label("id:")} ${id}`,
      aliases
        ? `   ${label("aliases:")} ${aliases.trim()}`
        : undefined,
      description
        ? `   ${label("notes:")} ${description.trim()}`
        : undefined,
    ].filter(Boolean).join("\n")
  })

  return `${heading("Models")}\n\n${formatted.join("\n\n")}`
}

function formatTools(
  message: string
) {
  const lines = message
    .slice("Tools:\n".length)
    .split(/\r?\n/)
    .filter(Boolean)

  const formatted = lines.map((line) => {
    const [
      name,
      risk,
    ] = line.split(" - ")

    const riskColor =
      risk === "critical"
        ? chalk.yellow
        : risk === "policy"
          ? chalk.magenta
          : chalk.green

    return `${chalk.bold(name.padEnd(22))} ${riskColor(risk)}`
  })

  return `${heading("Tools")}\n\n${formatted.join("\n")}`
}

function formatSkills(
  message: string
) {
  const lines = message
    .slice("Skills:\n".length)
    .split(/\r?\n/)
    .filter(Boolean)

  const formatted = lines.map((line) => {
    const match = line.match(
      /^([* ])\s+([^-]+?)\s+-\s+(.+)$/
    )

    if (!match) {
      return line
    }

    const [
      ,
      marker,
      name,
      description,
    ] = match

    const active =
      marker === "*"
        ? chalk.green("*")
        : " "

    return [
      `${active} ${chalk.bold(name.trim())}`,
      `   ${label("source:")} thananon/9arm-skills`,
      `   ${label("notes:")} ${description.trim()}`,
    ].join("\n")
  })

  return `${heading("Skills")}\n\n${formatted.join("\n\n")}`
}

function formatKeyValueSection(
  title: string,
  body: string
) {
  const lines = body
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const index = line.indexOf(":")

      if (index === -1) {
        return line
      }

      const key = line.slice(0, index)
      const value = line.slice(index + 1).trim()

      return `${label(`${key}:`)} ${value}`
    })

  return `${heading(title)}\n${lines.join("\n")}`
}
