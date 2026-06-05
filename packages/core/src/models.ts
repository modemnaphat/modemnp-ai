export type ModelConfig = {
  id: string
  label: string
  aliases?: string[]
  description?: string
}

export const MODEL_CONFIG = {
  defaultModelId: "openrouter/owl-alpha",

  models: [
    {
      id: "openrouter/owl-alpha",
      label: "Owl Alpha",
      aliases: [
        "owl",
        "alpha",
      ],
      description:
        "OpenRouter default coding model",
    },
    {
      id: "meta-llama/llama-3.3-8b-instruct:free",
      label: "Llama 3.3 8B Free",
      aliases: [
        "llama",
        "llama-free",
      ],
      description:
        "Free fallback model",
    },
    {
      id: "anthropic/claude-sonnet-4",
      label: "Claude Sonnet 4",
      aliases: [
        "claude",
        "sonnet",
      ],
      description:
        "Claude family model through OpenRouter",
    },
    {
      id: "openai/gpt-4.1",
      label: "GPT-4.1",
      aliases: [
        "gpt",
        "gpt-4.1",
      ],
      description:
        "OpenAI model through OpenRouter",
    },
    {
      id: "google/gemini-2.5-pro",
      label: "Gemini 2.5 Pro",
      aliases: [
        "gemini",
        "gemini-pro",
      ],
      description:
        "Google model through OpenRouter",
    },
    {
      id: "qwen/qwen3-coder",
      label: "Qwen3 Coder",
      aliases: [
        "qwen",
        "coder",
      ],
      description:
        "Coder-focused model through OpenRouter",
    },
  ] satisfies ModelConfig[],
}

export const MODELS =
  MODEL_CONFIG.models

export function getDefaultModelId() {
  return MODEL_CONFIG.defaultModelId
}

export function getModelIds() {
  return MODELS.map((model) => model.id)
}

export function getModelOrder(
  selectedModel?: string
) {
  const modelIds = getModelIds()
  const defaultModelId =
    getDefaultModelId()

  const fallbackOrder = [
    defaultModelId,
    ...modelIds.filter((modelId) => {
      return modelId !== defaultModelId
    }),
  ]

  if (!selectedModel) {
    return fallbackOrder
  }

  return [
    selectedModel,
    ...fallbackOrder.filter(
      (modelId) => modelId !== selectedModel
    ),
  ]
}

export function resolveModel(
  input: string
) {
  const value = input.trim()
  const index = Number(value)

  if (
    Number.isInteger(index) &&
    index >= 1 &&
    index <= MODELS.length
  ) {
    return MODELS[index - 1]
  }

  const normalized =
    value.toLowerCase()

  return MODELS.find((model) => {
    return (
      model.id === value ||
      model.label.toLowerCase() === normalized ||
      model.aliases?.some((alias) => {
        return alias.toLowerCase() === normalized
      })
    )
  })
}

export function createCustomModel(
  id: string
): ModelConfig {
  return {
    id,
    label: id,
    description:
      "Custom OpenRouter model id",
  }
}

export function formatModelList(
  selectedModel?: string
) {
  const activeModel =
    selectedModel ?? getDefaultModelId()

  return MODELS.map((model, index) => {
    const marker =
      model.id === activeModel ? "*" : " "

    const aliases = model.aliases?.length
      ? ` aliases: ${model.aliases.join(", ")}`
      : ""

    const description =
      model.description
        ? ` - ${model.description}`
        : ""

    return `${marker} ${index + 1}. ${model.label} (${model.id})${aliases}${description}`
  }).join("\n")
}
