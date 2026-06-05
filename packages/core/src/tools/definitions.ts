import {
  classifyShellCommand,
} from "./shell-policy.js"

export const TOOL_RISK = {
  get_repo_map: "safe",
  get_file_outline: "safe",
  find_symbols: "safe",
  find_references: "safe",
  read_file: "safe",
  read_many_files: "safe",
  read_file_range: "safe",
  list_files: "safe",
  grep_search: "safe",
  get_workspace_state: "safe",
  get_workspace_diff: "safe",
  update_plan: "safe",
  get_validation_plan: "safe",
  run_validation_plan: "safe",
  analyze_test_failure: "safe",
  get_task_recipe: "safe",
  final_self_check: "safe",
  get_project_memory: "safe",
  refresh_project_memory: "critical",
  get_change_set: "safe",
  write_file: "critical",
  edit_file: "critical",
  structured_edit: "critical",
  apply_patch: "critical",
  shell: "policy",
} as const

export const CRITICAL_TOOLS = new Set(
  Object.entries(TOOL_RISK)
    .filter(([, risk]) => {
      return risk === "critical"
    })
    .map(([name]) => name)
)

export function getToolRisk(
  name: string,
  args: unknown
) {
  if (name === "shell") {
    const command =
      typeof args === "object" &&
      args !== null &&
      "command" in args &&
      typeof args.command === "string"
        ? args.command
        : ""

    return classifyShellCommand(command)
  }

  if (CRITICAL_TOOLS.has(name)) {
    return {
      level: "critical" as const,
      reason:
        "Tool can modify files or execute critical actions.",
    }
  }

  return {
    level: "safe" as const,
    reason:
      "Tool is read-only.",
  }
}

export function formatToolList() {
  return Object.entries(TOOL_RISK)
    .map(([name, risk]) => {
      return `${name} - ${risk}`
    })
    .join("\n")
}

export const TOOL_DEFINITIONS: any = [
  {
    type: "function",

    function: {
      name: "get_task_recipe",

      description:
        "Choose a deterministic workflow recipe for a coding task before planning or editing.",

      parameters: {
        type: "object",

        properties: {
          task: {
            type: "string",
          },
        },

        required: ["task"],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "get_repo_map",

      description:
        "Build a deterministic repository map: packages, scripts, important files, source roots, tests, and file list.",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },

          maxFiles: {
            type: "number",
          },
        },
      },
    },
  },
  {
    type: "function",

    function: {
      name: "get_file_outline",

      description:
        "Parse a TypeScript/JavaScript file and return imports, exports, functions, classes, types, interfaces, variables, and line numbers.",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },
        },

        required: ["path"],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "find_symbols",

      description:
        "Search TypeScript/JavaScript symbols by name across the repository using parser-based outlines.",

      parameters: {
        type: "object",

        properties: {
          query: {
            type: "string",
          },

          path: {
            type: "string",
          },

          maxResults: {
            type: "number",
          },
        },
      },
    },
  },
  {
    type: "function",

    function: {
      name: "find_references",

      description:
        "Find textual references to a symbol or identifier across TypeScript/JavaScript files with line snippets.",

      parameters: {
        type: "object",

        properties: {
          query: {
            type: "string",
          },

          path: {
            type: "string",
          },

          maxResults: {
            type: "number",
          },
        },

        required: ["query"],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "read_file",

      description:
        "Read a file from the filesystem",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",

            description: "Path to file",
          },
        },

        required: ["path"],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "update_plan",

      description:
        "Update the current task plan. Use this for multi-step work and keep exactly one item in_progress.",

      parameters: {
        type: "object",

        properties: {
          items: {
            type: "array",

            items: {
              type: "object",

              properties: {
                content: {
                  type: "string",
                },

                status: {
                  type: "string",
                  enum: [
                    "pending",
                    "in_progress",
                    "completed",
                  ],
                },
              },

              required: [
                "content",
                "status",
              ],
            },
          },
        },

        required: ["items"],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "write_file",

      description:
        "Write content to a file",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },

          content: {
            type: "string",
          },
        },

        required: [
          "path",
          "content",
        ],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "read_many_files",

      description:
        "Read multiple files from the repository in one tool call",

      parameters: {
        type: "object",

        properties: {
          paths: {
            type: "array",

            items: {
              type: "string",
            },
          },
        },

        required: ["paths"],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "read_file_range",

      description:
        "Read a range of lines from a repository file with line numbers",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },

          startLine: {
            type: "number",
          },

          endLine: {
            type: "number",
          },

          maxLines: {
            type: "number",
          },
        },

        required: ["path"],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "list_files",

      description:
        "List files in a directory",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },
        },
      },
    },
  },

  {
    type: "function",

    function: {
      name: "grep_search",

      description:
        "Search text across files",

      parameters: {
        type: "object",

        properties: {
          query: {
            type: "string",
          },

          path: {
            type: "string",
          },

          maxResults: {
            type: "number",
          },
        },

        required: ["query"],
      },
    },
  },

  {
    type: "function",

    function: {
      name: "edit_file",

      description:
        "Edit text in a file",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },

          search: {
            type: "string",
          },

          replace: {
            type: "string",
          },
        },

        required: [
          "path",
          "search",
          "replace",
        ],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "structured_edit",

      description:
        "Apply line-based edits to one file. Prefer this over edit_file when line numbers are known because it validates ranges and prevents overlapping replacements.",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },

          edits: {
            type: "array",

            items: {
              type: "object",

              properties: {
                operation: {
                  type: "string",
                  enum: [
                    "replace_range",
                    "insert_before",
                    "insert_after",
                  ],
                },

                startLine: {
                  type: "number",
                },

                endLine: {
                  type: "number",
                },

                line: {
                  type: "number",
                },

                content: {
                  type: "string",
                },
              },

              required: [
                "operation",
                "content",
              ],
            },
          },
        },

        required: [
          "path",
          "edits",
        ],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "get_workspace_state",

      description:
        "Get repository workspace state, including git branch and changed files when git is available",

      parameters: {
        type: "object",

        properties: {},
      },
    },
  },
  {
    type: "function",

    function: {
      name: "get_workspace_diff",

      description:
        "Get git diff for the workspace or one safe repository path",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },

          staged: {
            type: "boolean",
          },
        },
      },
    },
  },
  {
    type: "function",

    function: {
      name: "apply_patch",

      description:
        "Apply exact string patches to one file. Each search string must match exactly once before any write happens.",

      parameters: {
        type: "object",

        properties: {
          path: {
            type: "string",
          },

          patches: {
            type: "array",

            items: {
              type: "object",

              properties: {
                search: {
                  type: "string",
                },

                replace: {
                  type: "string",
                },
              },

              required: [
                "search",
                "replace",
              ],
            },
          },
        },

        required: [
          "path",
          "patches",
        ],
      },
    },
  },
  {
    type: "function",

    function: {
      name: "get_validation_plan",

      description:
        "Create deterministic validation commands and recommendations from repository scripts and changed paths.",

      parameters: {
        type: "object",

        properties: {
          changedPaths: {
            type: "array",

            items: {
              type: "string",
            },
          },
        },
      },
    },
  },
  {
    type: "function",

    function: {
      name: "run_validation_plan",

      description:
        "Run safe validation commands. Critical or blocked commands are skipped.",

      parameters: {
        type: "object",

        properties: {
          commands: {
            type: "array",

            items: {
              type: "string",
            },
          },
        },
      },
    },
  },
  {
    type: "function",

    function: {
      name: "analyze_test_failure",

      description:
        "Parse failing test/typecheck output into structured failures. Optionally run one safe validation command and analyze its output.",

      parameters: {
        type: "object",

        properties: {
          command: {
            type: "string",
          },

          stdout: {
            type: "string",
          },

          stderr: {
            type: "string",
          },

          text: {
            type: "string",
          },
        },
      },
    },
  },
  {
    type: "function",

    function: {
      name: "get_change_set",

      description:
        "Return the current session change set: files read, files modified, tools run, and validation records.",

      parameters: {
        type: "object",

        properties: {},
      },
    },
  },
  {
    type: "function",

    function: {
      name: "get_project_memory",

      description:
        "Read the persistent repository memory/index if it has been generated.",

      parameters: {
        type: "object",

        properties: {},
      },
    },
  },
  {
    type: "function",

    function: {
      name: "refresh_project_memory",

      description:
        "Build and persist a repository memory/index with packages, scripts, source roots, tests, and important files.",

      parameters: {
        type: "object",

        properties: {
          maxFiles: {
            type: "number",
          },
        },
      },
    },
  },
  {
    type: "function",

    function: {
      name: "final_self_check",

      description:
        "Run deterministic final checks before responding: changed files, diff summary, validation status, and notes.",

      parameters: {
        type: "object",

        properties: {
          validationOk: {
            type: "boolean",
          },

          notes: {
            type: "array",

            items: {
              type: "string",
            },
          },
        },
      },
    },
  },
  {
    type: "function",

    function: {
      name: "shell",

      description:
        "Run terminal commands",

      parameters: {
        type: "object",

        properties: {
          command: {
            type: "string",
          },
        },

        required: ["command"],
      },
    },
  },
]
