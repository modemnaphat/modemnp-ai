import type { Interface } from "node:readline/promises"
import {
  formatApprovalDetails,
} from "./renderer.js"
import {
  heading,
} from "./formatters.js"
import {
  selectFromList,
} from "./select.js"

export type ApprovalChoice =
  | "yes"
  | "yes_all"
  | "no"

export async function askApproval(
  rl: Interface,
  action: string,
  details?: unknown
): Promise<ApprovalChoice> {
  console.log("")
  console.log(heading("Agent Needs Approval"))
  console.log(action)

  if (details !== undefined) {
    console.log("")
    console.log(formatApprovalDetails(details))
  }

  console.log("")

  const choice = await selectFromList(
    rl,
    {
      options: [
        {
          label: "Yes",
          value: "yes",
          description:
            "Allow this tool call once.",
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
          description:
            "Reject this tool call.",
        },
      ],
      selectedValue: "yes",
      title: "Approve Tool",
    }
  )

  return choice ?? "no"
}
