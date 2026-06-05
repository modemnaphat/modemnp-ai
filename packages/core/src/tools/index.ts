import { readFileTool } from "./read-file.js"
import { writeFileTool } from "./write-file.js"

import { listFilesTool } from "./list-files.js"
import { grepSearchTool } from "./grep-search.js"
import { editFileTool } from "./edit-file.js"
import { shellTool } from "./shell.js"
import { readManyFilesTool } from "./read-many-files.js"
import { readFileRangeTool } from "./read-file-range.js"
import { applyPatchTool } from "./apply-patch.js"
import { workspaceStateTool } from "./workspace-state.js"
import { workspaceDiffTool } from "./workspace-diff.js"
import { repoMapTool } from "./repo-map.js"
import {
  fileOutlineTool,
  findReferencesTool,
  findSymbolsTool,
} from "./code-intelligence.js"
import {
  getValidationPlan,
  runValidationPlan,
} from "./validation-plan.js"
import {
  getTaskRecipe,
} from "./task-recipes.js"
import {
  finalSelfCheckTool,
} from "./final-self-check.js"
import {
  getProjectMemoryTool,
  refreshProjectMemoryTool,
} from "./project-memory.js"
import {
  structuredEditTool,
} from "./structured-edit.js"
import {
  analyzeTestFailureTool,
} from "./test-failure-analyzer.js"

export const tools = {
  get_repo_map: repoMapTool,

  get_file_outline: fileOutlineTool,

  find_symbols: findSymbolsTool,

  find_references: findReferencesTool,

  read_file: readFileTool,

  read_many_files: readManyFilesTool,

  read_file_range: readFileRangeTool,

  write_file: writeFileTool,

  list_files: listFilesTool,

  grep_search: grepSearchTool,

  edit_file: editFileTool,
  structured_edit: structuredEditTool,
  apply_patch: applyPatchTool,
  shell: shellTool,
  get_workspace_state: workspaceStateTool,
  get_workspace_diff: workspaceDiffTool,
  get_validation_plan: getValidationPlan,
  run_validation_plan: runValidationPlan,
  analyze_test_failure: analyzeTestFailureTool,
  get_task_recipe: getTaskRecipe,
  final_self_check: finalSelfCheckTool,
  get_project_memory: getProjectMemoryTool,
  refresh_project_memory: refreshProjectMemoryTool,
}
