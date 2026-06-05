import readline from "node:readline"
import type {
  Interface,
} from "node:readline/promises"
import {
  stdout,
} from "node:process"

import chalk from "chalk"

export type SelectOption<T extends string> = {
  description?: string
  detail?: string
  label: string
  value: T
}

export type SelectConfig<T extends string> = {
  hint?: string
  maxVisibleOptions?: number
  options: SelectOption<T>[]
  selectedValue?: T
  title: string
}

const DEFAULT_HINT =
  "Tab/Down: next  Shift+Tab/Up: previous  Enter: select  Esc: cancel"

export function renderSelect<T extends string>(
  config: SelectConfig<T>,
  selectedIndex: number
) {
  const maxVisibleOptions =
    config.maxVisibleOptions ??
    config.options.length

  const visibleOptions =
    getVisibleOptions(
      config.options,
      selectedIndex,
      maxVisibleOptions
    )

  const lines = [
    chalk.bold.cyan(config.title),
    chalk.dim(config.hint ?? DEFAULT_HINT),
    "",
    visibleOptions.startsAfterFirst
      ? chalk.dim("  ...")
      : undefined,
    ...visibleOptions.options.map((option, index) => {
      const optionIndex =
        visibleOptions.startIndex + index
      const selected =
        optionIndex === selectedIndex

      const prefix =
        selected ? chalk.green(">") : " "

      const label =
        selected
          ? chalk.green.bold(option.label)
          : chalk.bold(option.label)

      return [
        selected
          ? `${prefix} ${label}`
          : `${prefix} ${label}${option.detail ? chalk.dim(` - ${option.detail}`) : ""}`,
        selected && option.detail
          ? `  ${chalk.dim(option.detail)}`
          : undefined,
        selected && option.description
          ? `  ${chalk.dim(option.description)}`
          : undefined,
      ].filter(Boolean).join("\n")
    }),
    visibleOptions.endsBeforeLast
      ? chalk.dim("  ...")
      : undefined,
  ].filter((line) => {
    return line !== undefined
  })

  return lines.join("\n")
}

function getVisibleOptions<T extends string>(
  options: SelectOption<T>[],
  selectedIndex: number,
  maxVisibleOptions: number
) {
  const visibleCount = Math.max(
    1,
    Math.min(
      maxVisibleOptions,
      options.length
    )
  )

  const halfWindow =
    Math.floor(visibleCount / 2)

  const maxStart =
    Math.max(
      0,
      options.length - visibleCount
    )

  const startIndex =
    Math.min(
      Math.max(
        0,
        selectedIndex - halfWindow
      ),
      maxStart
    )

  const endIndex =
    startIndex + visibleCount

  return {
    endIndex,
    endsBeforeLast:
      endIndex < options.length,
    options:
      options.slice(
        startIndex,
        endIndex
      ),
    startIndex,
    startsAfterFirst:
      startIndex > 0,
  }
}

function getMaxVisibleOptions() {
  const rows =
    process.stdout.rows ?? 12

  return Math.max(
    3,
    Math.min(
      7,
      rows - 8
    )
  )
}

export async function selectFromList<T extends string>(
  rl: Interface,
  config: SelectConfig<T>
) {
  if (
    !process.stdin.isTTY ||
    !process.stdout.isTTY ||
    typeof process.stdin.setRawMode !== "function" ||
    config.options.length === 0
  ) {
    return undefined
  }

  let selectedIndex = Math.max(
    0,
    config.options.findIndex((option) => {
      return option.value === config.selectedValue
    })
  )

  readline.emitKeypressEvents(process.stdin)

  rl.pause()
  process.stdin.setRawMode(true)
  process.stdin.resume()

  const paint = () => {
    stdout.write("\x1b[u")
    readline.clearScreenDown(stdout)
    const output =
      renderSelect(
        {
          ...config,
          maxVisibleOptions:
            config.maxVisibleOptions ??
            getMaxVisibleOptions(),
        },
        selectedIndex
      )
    stdout.write(output)
  }

  stdout.write("\x1b[?25l\x1b[s")
  paint()

  return await new Promise<T | undefined>((resolve) => {
    const cleanup = () => {
      process.stdin.off(
        "keypress",
        onKeypress
      )
      process.stdin.setRawMode(false)
      stdout.write("\x1b[?25h")
      rl.resume()
    }

    const finish = (
      value?: T
    ) => {
      cleanup()
      stdout.write("\n")
      resolve(value)
    }

    const move = (
      direction: 1 | -1
    ) => {
      selectedIndex =
        (
          selectedIndex +
          direction +
          config.options.length
        ) % config.options.length
      paint()
    }

    const onKeypress = (
      _value: string,
      key: readline.Key
    ) => {
      if (
        key.name === "tab" ||
        key.name === "down"
      ) {
        move(key.shift ? -1 : 1)
        return
      }

      if (key.name === "up") {
        move(-1)
        return
      }

      if (
        key.name === "return" ||
        key.name === "enter"
      ) {
        finish(
          config.options[selectedIndex].value
        )
        return
      }

      if (
        key.name === "escape" ||
        (key.ctrl && key.name === "c")
      ) {
        finish(undefined)
      }
    }

    process.stdin.on(
      "keypress",
      onKeypress
    )
  })
}
