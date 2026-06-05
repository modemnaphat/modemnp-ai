export type ToolDisplay = {
  label: string
  target?: string
  detail?: string
}

function getStringField(
  args: unknown,
  field: string
) {
  if (
    typeof args === "object" &&
    args !== null &&
    field in args &&
    typeof args[field as keyof typeof args] === "string"
  ) {
    return args[field as keyof typeof args] as string
  }

  return undefined
}

function getStringArrayField(
  args: unknown,
  field: string
) {
  if (
    typeof args === "object" &&
    args !== null &&
    field in args &&
    Array.isArray(args[field as keyof typeof args])
  ) {
    return (
      args[field as keyof typeof args] as unknown[]
    ).filter((value): value is string => {
      return typeof value === "string"
    })
  }

  return undefined
}

export function getToolDisplay(
  name: string,
  args: unknown
): ToolDisplay {
  if (name === "get_repo_map") {
    return {
      label: "Mapping repository",
      target:
        getStringField(args, "path") ?? ".",
    }
  }

  if (name === "get_file_outline") {
    return {
      label: "Reading file outline",
      target: getStringField(args, "path"),
    }
  }

  if (name === "find_symbols") {
    return {
      label: "Finding symbols",
      target: getStringField(args, "query"),
      detail:
        getStringField(args, "path") ?? ".",
    }
  }

  if (name === "find_references") {
    return {
      label: "Finding references",
      target: getStringField(args, "query"),
      detail:
        getStringField(args, "path") ?? ".",
    }
  }

  if (name === "read_file") {
    return {
      label: "Reading file",
      target: getStringField(args, "path"),
    }
  }

  if (name === "read_many_files") {
    const paths =
      getStringArrayField(args, "paths") ?? []

    return {
      label: "Reading files",
      target:
        paths.length > 1
          ? `${paths.length} files`
          : paths[0],
      detail: paths.join("\n"),
    }
  }

  if (name === "read_file_range") {
    return {
      label: "Reading file range",
      target: getStringField(args, "path"),
    }
  }

  if (name === "list_files") {
    return {
      label: "Listing files",
      target:
        getStringField(args, "path") ?? ".",
    }
  }

  if (name === "grep_search") {
    return {
      label: "Searching",
      target:
        getStringField(args, "query"),
      detail:
        getStringField(args, "path") ?? ".",
    }
  }

  if (name === "write_file") {
    return {
      label: "Writing file",
      target: getStringField(args, "path"),
    }
  }

  if (name === "edit_file") {
    return {
      label: "Editing file",
      target: getStringField(args, "path"),
    }
  }

  if (name === "structured_edit") {
    return {
      label: "Editing file",
      target: getStringField(args, "path"),
    }
  }

  if (name === "apply_patch") {
    return {
      label: "Applying patch",
      target: getStringField(args, "path"),
    }
  }

  if (name === "shell") {
    return {
      label: "Running command",
      target: getStringField(args, "command"),
    }
  }

  if (name === "get_workspace_state") {
    return {
      label: "Reading workspace state",
    }
  }

  if (name === "get_workspace_diff") {
    return {
      label: "Reading workspace diff",
      target: getStringField(args, "path"),
    }
  }

  if (name === "update_plan") {
    return {
      label: "Updating plan",
    }
  }

  if (name === "get_validation_plan") {
    return {
      label: "Planning validation",
    }
  }

  if (name === "run_validation_plan") {
    return {
      label: "Running validation",
    }
  }

  if (name === "analyze_test_failure") {
    return {
      label: "Analyzing test failure",
      target: getStringField(args, "command"),
    }
  }

  if (name === "get_task_recipe") {
    return {
      label: "Choosing task recipe",
      target: getStringField(args, "task"),
    }
  }

  if (name === "final_self_check") {
    return {
      label: "Running final self-check",
    }
  }

  if (name === "get_change_set") {
    return {
      label: "Reading change set",
    }
  }

  if (name === "get_project_memory") {
    return {
      label: "Reading project memory",
    }
  }

  if (name === "refresh_project_memory") {
    return {
      label: "Refreshing project memory",
    }
  }

  return {
    label: `Using tool: ${name}`,
  }
}
