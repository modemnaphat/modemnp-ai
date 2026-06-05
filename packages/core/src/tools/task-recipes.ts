import { z } from "zod"

export const taskRecipeSchema = z.object({
  task: z.string(),
})

const RECIPES = [
  {
    match: /\b(api|endpoint|route|handler)\b/i,
    name: "Add API endpoint",
    steps: [
      "Use get_repo_map to find app/package structure and scripts.",
      "Use find_symbols or find_references to locate existing route/API patterns.",
      "Read the closest existing handler and validation files.",
      "Add the endpoint using existing conventions.",
      "Add or update focused tests when a test pattern exists.",
      "Run get_validation_plan and run_validation_plan.",
      "Run final_self_check before summarizing.",
    ],
  },
  {
    match: /\b(bug|fix|error|failing|broken)\b/i,
    name: "Fix bug",
    steps: [
      "Reproduce or inspect the error path first.",
      "Use grep_search/find_references to locate the failing code path.",
      "Read the smallest relevant file ranges.",
      "Patch the smallest safe change.",
      "Run validation and iterate on failures.",
      "Run final_self_check before summarizing.",
    ],
  },
  {
    match: /\b(refactor|cleanup|restructure)\b/i,
    name: "Refactor module",
    steps: [
      "Use get_repo_map and find_symbols to understand ownership boundaries.",
      "List call sites with find_references.",
      "Make small patches that preserve behavior.",
      "Run typecheck/tests after each risky move.",
      "Run final_self_check before summarizing.",
    ],
  },
  {
    match: /\b(test|spec|coverage)\b/i,
    name: "Add tests",
    steps: [
      "Use get_repo_map to identify test runner and test locations.",
      "Find similar tests with grep_search.",
      "Add focused tests for changed behavior.",
      "Run get_validation_plan and run_validation_plan.",
      "Run final_self_check before summarizing.",
    ],
  },
]

export async function getTaskRecipe(
  input: unknown
) {
  const { task } =
    taskRecipeSchema.parse(input)

  const recipe =
    RECIPES.find((candidate) => {
      return candidate.match.test(task)
    }) ?? {
      name: "General coding task",
      steps: [
        "Use get_repo_map to understand the project structure.",
        "Use grep_search/find_symbols/find_references to locate relevant code.",
        "Read focused file ranges before editing.",
        "Patch the smallest safe change.",
        "Run get_validation_plan and run_validation_plan.",
        "Run final_self_check before summarizing.",
      ],
    }

  return JSON.stringify(
    {
      task,
      recipe: {
        name: recipe.name,
        steps: recipe.steps,
      },
    },
    null,
    2
  )
}
