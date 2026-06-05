import assert from "node:assert/strict"
import test from "node:test"

import {
  completeInput,
} from "../src/completion.ts"
import {
  formatCommandMessage,
} from "../src/formatters.ts"
import {
  formatApprovalDetails,
} from "../src/renderer.ts"
import {
  renderSelect,
} from "../src/select.ts"

test("formatCommandMessage formats model lists", () => {
  const output =
    formatCommandMessage(
      "Models:\n* 1. Owl Alpha (openrouter/owl-alpha) aliases: owl, alpha - Default\n  2. Claude (anthropic/claude-sonnet-4) aliases: claude, sonnet"
    )

  assert.match(output, /Models/)
  assert.match(output, /id:/)
  assert.match(output, /openrouter\/owl-alpha/)
  assert.match(output, /aliases:/)
})

test("completeInput suggests sorted slash commands", () => {
  const [
    matches,
    fragment,
  ] = completeInput("/m")

  assert.equal(fragment, "/m")
  assert.deepEqual(
    matches,
    [
      "/memory ",
      "/mode ",
      "/model ",
      "/models ",
    ]
  )
})

test("completeInput suggests memory commands", () => {
  assert.deepEqual(
    completeInput("/memory r"),
    [
      [
        "refresh ",
      ],
      "r",
    ]
  )
})

test("completeInput suggests skill actions and names", () => {
  assert.deepEqual(
    completeInput("/skills s"),
    [
      [
        "show ",
      ],
      "s",
    ]
  )

  const [
    matches,
    fragment,
  ] = completeInput(
    "/skills show d"
  )

  assert.equal(fragment, "d")
  assert.deepEqual(
    matches,
    [
      "debug-mantra ",
    ]
  )
})

test("completeInput suggests modes and models", () => {
  assert.deepEqual(
    completeInput("/mode f"),
    [
      [
        "full-access ",
      ],
      "f",
    ]
  )

  const [
    modelMatches,
    modelFragment,
  ] = completeInput("/model ow")

  assert.equal(modelFragment, "ow")
  assert.deepEqual(
    modelMatches,
    [
      "owl ",
      "Owl Alpha ",
    ]
  )
})

test("formatCommandMessage formats status and tools", () => {
  const status =
    formatCommandMessage(
      "Status:\nmodel: auto\nmessages: 3"
    )

  assert.match(status, /Session/)
  assert.match(status, /model:/)

  const tools =
    formatCommandMessage(
      "Tools:\nread_file - safe\nshell - policy\napply_patch - critical"
    )

  assert.match(tools, /Tools/)
  assert.match(tools, /read_file/)
  assert.match(tools, /critical/)
})

test("formatCommandMessage formats access mode", () => {
  const output =
    formatCommandMessage(
      "Mode:\ncurrent: full-access\nnormal: blocks sensitive files such as .env"
    )

  assert.match(output, /Access Mode/)
  assert.match(output, /current:/)
  assert.match(output, /full-access/)
})

test("formatCommandMessage formats skills", () => {
  const output =
    formatCommandMessage(
      "Skills:\n* debug-mantra - Debug carefully\n  scrutinize - Review carefully"
    )

  assert.match(output, /Skills/)
  assert.match(output, /debug-mantra/)
  assert.match(output, /thananon\/9arm-skills/)
  assert.match(output, /Review carefully/)
})

test("renderSelect marks the selected option", () => {
  const output =
    renderSelect(
      {
        options: [
          {
            label: "Yes",
            value: "yes",
          },
          {
            label: "Yes All",
            value: "yes_all",
            description:
              "Allow all further critical tool calls in this CLI session.",
          },
          {
            label: "No",
            value: "no",
          },
        ],
        title: "Approve Tool",
      },
      1
    )

  assert.match(output, /Approve Tool/)
  assert.match(output, /> Yes All/)
  assert.match(output, /Allow all further critical tool calls/)
})

test("renderSelect limits visible options around selection", () => {
  const output =
    renderSelect(
      {
        maxVisibleOptions: 3,
        options: [
          {
            label: "One",
            value: "one",
          },
          {
            label: "Two",
            value: "two",
          },
          {
            label: "Three",
            value: "three",
          },
          {
            label: "Four",
            value: "four",
          },
          {
            label: "Five",
            value: "five",
          },
        ],
        title: "Select Model",
      },
      3
    )

  assert.doesNotMatch(output, /One/)
  assert.doesNotMatch(output, /Two/)
  assert.match(output, /Three/)
  assert.match(output, /> Four/)
  assert.match(output, /Five/)
  assert.match(output, /\.\.\./)
})

test("formatApprovalDetails previews write file content", () => {
  const output =
    formatApprovalDetails({
      toolName: "write_file",
      reason:
        "Tool can modify files or execute critical actions.",
      args: {
        path: "index.html",
        content:
          "<!DOCTYPE html>\n<html>\n<body>\n  <p>hello world</p>\n</body>\n</html>\n",
      },
    })

  assert.match(output, /action:.*write file/)
  assert.match(output, /path:.*index\.html/)
  assert.match(output, /Preview/)
  assert.match(output, /1 \| <!DOCTYPE html>/)
  assert.match(output, /hello world/)
  assert.doesNotMatch(output, /"content"/)
})

test("formatApprovalDetails previews edit and patch changes", () => {
  const editOutput =
    formatApprovalDetails({
      toolName: "edit_file",
      reason: "Tool can modify files.",
      args: {
        path: "src/index.ts",
        search: "oldValue",
        replace: "newValue",
      },
    })

  assert.match(editOutput, /Find/)
  assert.match(editOutput, /Replace With/)
  assert.match(editOutput, /oldValue/)
  assert.match(editOutput, /newValue/)

  const patchOutput =
    formatApprovalDetails({
      toolName: "apply_patch",
      reason: "Tool can modify files.",
      args: {
        path: "src/index.ts",
        patches: [
          {
            search: "before",
            replace: "after",
          },
        ],
      },
    })

  assert.match(patchOutput, /patches:.*1/)
  assert.match(patchOutput, /First Patch Find/)
  assert.match(patchOutput, /First Patch Replace/)
})
