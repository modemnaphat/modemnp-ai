const DEFAULT_MAX_TOOL_RESULT_CHARS = 20000

export function truncateToolResult(
  value: unknown,
  maxChars = DEFAULT_MAX_TOOL_RESULT_CHARS
) {
  const content =
    typeof value === "string"
      ? value
      : JSON.stringify(
          value,
          null,
          2
        )

  if (content.length <= maxChars) {
    return content
  }

  return [
    content.slice(0, maxChars),
    "",
    `[truncated: ${content.length - maxChars} characters omitted]`,
  ].join("\n")
}
