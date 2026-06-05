import type {
  Interface,
} from "node:readline/promises"

import {
  getDefaultModelId,
  MODELS,
} from "@modemnp-ai/core"

import {
  selectFromList,
} from "./select.js"

export async function selectModel(
  rl: Interface,
  selectedModel?: string
) {
  return await selectFromList(
    rl,
    {
      options: [
        {
          label: "Auto",
          value: "auto",
          detail: "auto fallback",
          description:
            `Use fallback order starting with ${getDefaultModelId()}`,
        },
        ...MODELS.map((model) => {
          return {
            label: model.label,
            value: model.id,
            detail: model.id,
            description:
              model.description ??
              model.aliases?.join(", ") ??
              "",
          }
        }),
      ],
      selectedValue:
        selectedModel ?? "auto",
      title: "Select Model",
    }
  )
}
